-- Revisión diaria de la conexión con Meta: devuelve cada página conectada (con su llave) una sola vez al día,
-- para que el cron compruebe que la conexión sigue viva y avise antes de que falle una publicación.
create or replace function public.mk_conexion_revisar(p_secreto text)
returns table(negocio_id uuid, nombre text, page_id text, ig_id text, page_token text)
language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
  with nuevas as (
    insert into public.mk_enviados (huella)
    select 'conexion:' || c.negocio_id || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD')
    from public.mk_conexiones c where c.page_id is not null
    on conflict do nothing returning huella)
  select c.negocio_id, n.nombre, c.page_id, c.ig_id, k.page_token
  from public.mk_conexiones c join public.mk_negocios n on n.id = c.negocio_id
  left join privado.mk_llaves k on k.negocio_id = c.negocio_id
  where 'conexion:' || c.negocio_id || ':' || to_char(now() at time zone 'America/Santo_Domingo', 'YYYY-MM-DD') in (select huella from nuevas);
end $function$;
revoke execute on function public.mk_conexion_revisar(text) from public;
grant execute on function public.mk_conexion_revisar(text) to anon, authenticated, service_role;
