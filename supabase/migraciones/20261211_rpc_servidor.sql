-- El cliente del servidor usa la llave pública (sin service role): lo que lee o escribe sin sesión va por funciones
-- con el secreto del marketing. Arregla: número de WhatsApp para contestar desde la app y para anuncios, y las
-- promociones programadas al publicarse.

create or replace function public.mk_wa_principal(p_secreto text, p_negocio uuid)
returns table(phone_number_id text, telefono text)
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select w.phone_number_id, w.telefono from public.mk_wa_numeros w
    where w.negocio_id = p_negocio and w.activo order by w.predeterminado desc, w.creado limit 1;
end $$;
revoke execute on function public.mk_wa_principal(text, uuid) from public;
grant execute on function public.mk_wa_principal(text, uuid) to anon, authenticated, service_role;

create or replace function public.mk_promo_pendientes(p_secreto text)
returns table(id uuid, negocio_id uuid, tema text, texto text, imagen text, estado text, resultado jsonb, promocion_auto jsonb, ig_id text)
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select p.id, p.negocio_id, p.tema, p.texto, p.imagen, p.estado, p.resultado, p.promocion_auto, c.ig_id
    from public.mk_publicaciones p left join public.mk_conexiones c on c.negocio_id = p.negocio_id
    where p.estado = 'publicada' and p.promocion_auto is not null
      and not (p.promocion_auto ? 'hecha') and not (p.promocion_auto ? 'error')
      and p.fecha > now() - interval '3 days'
    order by p.fecha limit 10;
end $$;
revoke execute on function public.mk_promo_pendientes(text) from public;
grant execute on function public.mk_promo_pendientes(text) to anon, authenticated, service_role;

create or replace function public.mk_promo_marcar(p_secreto text, p_id uuid, p_valor jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  update public.mk_publicaciones set promocion_auto = p_valor where id = p_id;
end $$;
revoke execute on function public.mk_promo_marcar(text, uuid, jsonb) from public;
grant execute on function public.mk_promo_marcar(text, uuid, jsonb) to anon, authenticated, service_role;

create or replace function public.mk_promo_guardar(p_secreto text, p jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  insert into public.mk_promociones (negocio_id, publicacion_id, tema, objetivo, zona, presupuesto_diario, moneda, dias, inicio, fin, campaign_id, adset_id, creative_id, ad_id)
  values ((p->>'negocio_id')::uuid, (p->>'publicacion_id')::uuid, p->>'tema', p->>'objetivo', p->>'zona', (p->>'presupuesto_diario')::numeric, p->>'moneda', (p->>'dias')::int,
          (p->>'inicio')::timestamptz, (p->>'fin')::timestamptz, p->>'campaign_id', p->>'adset_id', p->>'creative_id', p->>'ad_id')
  returning id into v;
  return v;
end $$;
revoke execute on function public.mk_promo_guardar(text, jsonb) from public;
grant execute on function public.mk_promo_guardar(text, jsonb) to anon, authenticated, service_role;
