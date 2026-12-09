-- Captación de clientes: de dónde llegó cada prospecto, qué tan listo está para comprar, en qué etapa va
-- y cuándo toca volver a contactarlo. Valeria lo califica en la conversación y cada mañana avisa a ventas
-- a quién llamar ese día.

alter table public.prospectos
  add column if not exists origen text,              -- web, formulario, registro, tienda, messenger, instagram, whatsapp, comentario-facebook, comentario-instagram
  add column if not exists canal_usuario text,       -- id del usuario en Messenger o Instagram (para escribirle por mensaje si no dejó teléfono)
  add column if not exists publicacion_red text,     -- id de la publicación de Facebook o Instagram que lo trajo (comentarios)
  add column if not exists campana text,             -- palabra de la campaña «Comenta …» que lo trajo
  add column if not exists temperatura text,         -- caliente, tibio, frio
  add column if not exists proximo_contacto timestamptz,
  add column if not exists motivo text,              -- por qué se perdió
  add column if not exists actualizado timestamptz not null default now();

alter table public.prospectos drop constraint if exists prospectos_estado_check;
alter table public.prospectos add constraint prospectos_estado_check
  check (estado = any (array['nuevo','contactado','demo','propuesta','cliente','descartado']));
alter table public.prospectos drop constraint if exists prospectos_temperatura_check;
alter table public.prospectos add constraint prospectos_temperatura_check
  check (temperatura is null or temperatura = any (array['caliente','tibio','frio']));

-- Lo que ya había: el origen sale de la página donde habló con Valeria.
update public.prospectos set origen = case
    when pagina ilike '%instagram%' then 'instagram'
    when pagina ilike '%messenger%' then 'messenger'
    when pagina ilike '%whatsapp%' then 'whatsapp'
    else 'web' end
  where origen is null;

create index if not exists prospectos_seguimiento on public.prospectos (proximo_contacto)
  where estado in ('nuevo','contactado','demo','propuesta');
create unique index if not exists prospectos_canal_usuario on public.prospectos (origen, canal_usuario)
  where canal_usuario is not null and tipo = 'venta';

create or replace function public.agente_prospecto(p_secreto text, p_id uuid, p_datos jsonb)
returns uuid language plpgsql security definer set search_path to '' as $function$
declare v uuid := p_id;
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  -- En redes, la misma persona es el mismo prospecto aunque la conversación sea nueva.
  if (v is null or not exists (select 1 from public.prospectos where id = v)) and nullif(p_datos->>'canal_usuario','') is not null then
    select id into v from public.prospectos
     where origen = p_datos->>'origen' and canal_usuario = p_datos->>'canal_usuario' and tipo = 'venta' limit 1;
  end if;
  if v is not null and exists (select 1 from public.prospectos where id = v) then
    update public.prospectos set
      nombre = coalesce(nullif(p_datos->>'nombre',''), nombre),
      negocio = coalesce(nullif(p_datos->>'negocio',''), negocio),
      telefono = coalesce(nullif(p_datos->>'telefono',''), telefono),
      correo = coalesce(nullif(p_datos->>'correo',''), correo),
      producto = coalesce(nullif(p_datos->>'producto',''), producto),
      interes = coalesce(nullif(p_datos->>'interes',''), interes),
      demo_fecha = coalesce((p_datos->>'demo_fecha')::timestamptz, demo_fecha),
      pagina = coalesce(nullif(p_datos->>'pagina',''), pagina),
      sistema = coalesce(nullif(p_datos->>'sistema',''), sistema),
      conversacion = coalesce(p_datos->'conversacion', conversacion),
      -- El origen y lo que lo trajo se quedan como la primera vez.
      origen = coalesce(origen, nullif(p_datos->>'origen','')),
      canal_usuario = coalesce(canal_usuario, nullif(p_datos->>'canal_usuario','')),
      publicacion_red = coalesce(publicacion_red, nullif(p_datos->>'publicacion_red','')),
      campana = coalesce(campana, nullif(p_datos->>'campana','')),
      temperatura = coalesce(nullif(p_datos->>'temperatura',''), temperatura),
      proximo_contacto = coalesce((p_datos->>'proximo_contacto')::timestamptz, proximo_contacto),
      -- Una demo agendada adelanta la etapa (nunca la atrasa).
      estado = case when p_datos ? 'demo_fecha' and estado in ('nuevo','contactado') then 'demo' else estado end,
      actualizado = now()
    where id = v;
  else
    insert into public.prospectos (nombre, negocio, telefono, correo, producto, interes, demo_fecha, pagina, conversacion, tipo, sistema,
                                   origen, canal_usuario, publicacion_red, campana, temperatura, proximo_contacto, estado)
    values (coalesce(p_datos->>'nombre',''), p_datos->>'negocio', p_datos->>'telefono', p_datos->>'correo', p_datos->>'producto', p_datos->>'interes',
            (p_datos->>'demo_fecha')::timestamptz, p_datos->>'pagina', coalesce(p_datos->'conversacion','[]'::jsonb),
            case when p_datos->>'tipo' = 'soporte' then 'soporte' else 'venta' end, p_datos->>'sistema',
            coalesce(nullif(p_datos->>'origen',''), 'web'), nullif(p_datos->>'canal_usuario',''), nullif(p_datos->>'publicacion_red',''),
            nullif(p_datos->>'campana',''), nullif(p_datos->>'temperatura',''), (p_datos->>'proximo_contacto')::timestamptz,
            case when p_datos ? 'demo_fecha' then 'demo' else 'nuevo' end)
    returning id into v;
  end if;
  return v;
end $function$;
revoke execute on function public.agente_prospecto(text, uuid, jsonb) from public;
grant execute on function public.agente_prospecto(text, uuid, jsonb) to anon, authenticated, service_role;

-- Para el resumen de la mañana: los abiertos cuyo próximo contacto ya llegó (o vence hoy), y las demos de hoy.
-- Devuelve filas solo la primera vez de cada día (huella en mk_enviados), para no repetir el correo.
create or replace function public.mk_prospectos_hoy(p_secreto text)
returns table (id uuid, nombre text, negocio text, telefono text, producto text, interes text, origen text, temperatura text,
               estado text, proximo_contacto timestamptz, demo_fecha timestamptz, creado timestamptz)
language plpgsql security definer set search_path to '' as $function$
declare hoy text := to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD');
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  insert into public.mk_enviados (huella) values ('prospectos:' || hoy) on conflict do nothing;
  if not found then return; end if;
  return query
    select p.id, p.nombre, p.negocio, p.telefono, p.producto, p.interes, p.origen, p.temperatura, p.estado, p.proximo_contacto, p.demo_fecha, p.creado
      from public.prospectos p
     where p.tipo = 'venta' and p.estado in ('nuevo','contactado','demo','propuesta')
       and (p.proximo_contacto < (hoy::date + 1)::timestamp at time zone 'America/Santo_Domingo'
            or (p.demo_fecha at time zone 'America/Santo_Domingo')::date = hoy::date
            or (p.proximo_contacto is null and p.estado = 'nuevo'))
     order by case p.temperatura when 'caliente' then 0 when 'tibio' then 1 else 2 end, p.proximo_contacto nulls last;
end $function$;
revoke execute on function public.mk_prospectos_hoy(text) from public;
grant execute on function public.mk_prospectos_hoy(text) to anon, authenticated, service_role;

-- Cada mañana a las 8:05 (hora de RD), si hay a quién darle seguimiento.
select cron.schedule('marketing-prospectos', '5 12 * * *', $cron$
  select net.http_post(url := 'https://www.onetechrd.com/api/marketing/prospectos', body := '{}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 55000)
  where exists (select 1 from public.prospectos where tipo = 'venta' and estado in ('nuevo','contactado','demo','propuesta')
                  and (proximo_contacto < now() + interval '1 day' or demo_fecha::date = current_date or (proximo_contacto is null and estado = 'nuevo')));
$cron$);

-- Un aviso por día como máximo (por ejemplo, «prospecto caliente»): true la primera vez que se pide la huella ese día.
create or replace function public.mk_una_vez(p_secreto text, p_huella text)
returns boolean language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  insert into public.mk_enviados (huella) values (left(p_huella, 200) || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD'))
  on conflict do nothing;
  return found;
end $function$;
revoke execute on function public.mk_una_vez(text, text) from public;
grant execute on function public.mk_una_vez(text, text) to anon, authenticated, service_role;

-- Para el reporte semanal y lo que aprende el planificador: prospectos de las últimas 4 semanas por origen,
-- por campaña y por publicación que los trajo (solo conteos, sin datos personales).
create or replace function public.mk_prospectos_resumen(p_secreto text)
returns jsonb language plpgsql security definer set search_path to '' as $function$
declare r jsonb;
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  with p as (select * from public.prospectos where tipo = 'venta' and creado > now() - interval '28 days')
  select jsonb_build_object(
    'total', (select count(*) from p),
    'semana', (select count(*) from p where creado > now() - interval '7 days'),
    'calientes', (select count(*) from p where temperatura = 'caliente'),
    'demos', (select count(*) from p where estado in ('demo','propuesta','cliente') or demo_fecha is not null),
    'clientes', (select count(*) from p where estado = 'cliente'),
    'por_origen', coalesce((select jsonb_object_agg(o, n) from (select coalesce(origen,'web') o, count(*) n from p group by 1) x), '{}'),
    'por_producto', coalesce((select jsonb_object_agg(o, n) from (select coalesce(nullif(producto,''),'sin definir') o, count(*) n from p group by 1) x), '{}'),
    'por_campana', coalesce((select jsonb_object_agg(o, n) from (select campana o, count(*) n from p where campana is not null group by 1) x), '{}'),
    'por_publicacion', coalesce((select jsonb_agg(jsonb_build_object('tema', x.tema, 'prospectos', x.n) order by x.n desc) from (
        select m.tema, count(*) n from p join public.mk_publicaciones m
          on p.publicacion_red is not null and (m.resultado->>'facebook' = p.publicacion_red or m.resultado->>'instagram' = p.publicacion_red
               or p.publicacion_red like '%' || (m.resultado->>'facebook'))
        group by m.tema order by n desc limit 5) x), '[]'),
    'motivos_perdida', coalesce((select jsonb_agg(motivo) from (select motivo from p where estado = 'descartado' and motivo is not null limit 10) x), '[]')
  ) into r;
  return r;
end $function$;
revoke execute on function public.mk_prospectos_resumen(text) from public;
grant execute on function public.mk_prospectos_resumen(text) to anon, authenticated, service_role;
