-- Freno general de Valeria.
-- · publicar_pausado: nada sale solo (planificado ni reintentos); «Publicar ahora» a mano sí funciona.
-- · tope_diario: máximo de publicaciones automáticas por día (hora dominicana), para frenar cualquier desborde.
-- · fotos_ia_mes: máximo de fotos con IA por mes (las genera un administrador desde el portal).
-- · Lo aprobado con más de 2 días de atraso ya no sale solo: no se publican cosas viejas de golpe al quitar la pausa.
-- · mk_retenidas: lo que está detenido por la pausa o el tope, una vez al día por negocio, para avisar por correo.

alter table public.mk_negocios
  add column if not exists publicar_pausado boolean not null default false,
  add column if not exists tope_diario integer not null default 6 check (tope_diario between 1 and 20),
  add column if not exists fotos_ia_mes integer not null default 60 check (fotos_ia_mes between 0 and 1000);

create table if not exists public.mk_gasto_ia (
  id bigint generated always as identity primary key,
  negocio_id uuid references public.mk_negocios(id) on delete cascade,
  tipo text not null,
  creado timestamptz not null default now());
create index if not exists mk_gasto_ia_negocio_creado on public.mk_gasto_ia (negocio_id, creado);
alter table public.mk_gasto_ia enable row level security;
drop policy if exists "admins manejan gasto ia" on public.mk_gasto_ia;
create policy "admins manejan gasto ia" on public.mk_gasto_ia for all to authenticated
  using ((select public.es_admin_total())) with check ((select public.es_admin_total()));

create or replace function privado.mk_hoy() returns timestamptz language sql stable set search_path to '' as $$
  select (date_trunc('day', now() at time zone 'America/Santo_Domingo')) at time zone 'America/Santo_Domingo'
$$;

create or replace function public.mk_tomar(p_secreto text, p_id uuid default null)
returns table(id uuid, negocio_id uuid, redes text[], texto text, imagen text, formato text, page_id text, ig_id text, page_token text,
              resultado jsonb, intentos integer)
language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
  with t as (
    update public.mk_publicaciones p set estado = 'publicando', actualizado = now()
    where p.id in (
      select y.id from public.mk_publicaciones y
      where y.id in (
        -- Automático: lo que toca y no está frenado por la pausa ni por el tope del día.
        select c.id from (
          select x.id, g.publicar_pausado, g.tope_diario,
                 row_number() over (partition by x.negocio_id order by x.fecha) as orden,
                 (select count(*) from public.mk_publicaciones h
                   where h.negocio_id = x.negocio_id and h.estado = 'publicada' and h.actualizado >= privado.mk_hoy()) as hechas_hoy
          from public.mk_publicaciones x join public.mk_negocios g on g.id = x.negocio_id
          where p_id is null and (
                 (x.estado = 'aprobada' and x.fecha <= now() and x.fecha > now() - interval '2 days')
              or (x.estado = 'error' and x.intentos between 1 and 2 and x.fecha > now() - interval '24 hours'
                  and x.actualizado < now() - x.intentos * interval '15 minutes'))) c
        where not c.publicar_pausado and c.hechas_hoy + c.orden <= c.tope_diario
        union all
        -- «Publicar ahora» desde el portal: decisión de una persona, no la frena nada.
        select x.id from public.mk_publicaciones x
        where p_id is not null and x.id = p_id and (x.estado in ('borrador','aprobada','error') or (x.estado = 'publicando' and x.actualizado < now() - interval '5 minutes')))
      order by y.fecha limit 10 for update skip locked)
    returning p.id, p.negocio_id, p.redes, p.texto, p.imagen, p.formato, p.resultado, p.intentos)
  select t.id, t.negocio_id, t.redes, t.texto, t.imagen, t.formato, c.page_id, c.ig_id, k.page_token, t.resultado, t.intentos
  from t left join public.mk_conexiones c on c.negocio_id = t.negocio_id left join privado.mk_llaves k on k.negocio_id = t.negocio_id;
end $function$;

create or replace function public.mk_retenidas(p_secreto text)
returns table(negocio text, motivo text, cuantas bigint)
language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
  with r as (
    select g.id, g.nombre, case when g.publicar_pausado then 'pausa' else 'tope' end as motivo, count(*) as cuantas
    from public.mk_publicaciones x join public.mk_negocios g on g.id = x.negocio_id
    where x.estado = 'aprobada' and x.fecha <= now() and x.fecha > now() - interval '2 days'
      and (g.publicar_pausado or (select count(*) from public.mk_publicaciones h
             where h.negocio_id = g.id and h.estado = 'publicada' and h.actualizado >= privado.mk_hoy()) >= g.tope_diario)
    group by g.id, g.nombre, g.publicar_pausado),
  nuevas as (
    insert into public.mk_enviados (huella)
    select 'retenidas:' || r.id || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD') from r
    on conflict do nothing returning huella)
  select r.nombre, r.motivo, r.cuantas from r
  where 'retenidas:' || r.id || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD') in (select huella from nuevas);
end $function$;
revoke execute on function public.mk_retenidas(text) from public;
grant execute on function public.mk_retenidas(text) to anon, authenticated, service_role;
