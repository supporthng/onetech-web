-- Reintentos de publicación sin duplicar.
-- · intentos: cuántas veces falló la publicación.
-- · mk_tomar: además de las aprobadas cuya hora llegó, vuelve a tomar las que fallaron (hasta 3 intentos en total,
--   esperando 15 min × intentos, y solo dentro de las 24 h siguientes a su hora). Devuelve también lo ya publicado
--   (resultado) para que el código salte las redes donde ya salió.
-- · mk_resultado: junta el resultado nuevo con el anterior (no borra lo que ya salió) y cuenta el intento fallido.
-- Compatible con el código anterior: solo agrega columnas al resultado de mk_tomar.

alter table public.mk_publicaciones add column if not exists intentos integer not null default 0;

drop function if exists public.mk_tomar(text, uuid);
create function public.mk_tomar(p_secreto text, p_id uuid default null)
returns table(id uuid, negocio_id uuid, redes text[], texto text, imagen text, formato text, page_id text, ig_id text, page_token text,
              resultado jsonb, intentos integer)
language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query
  with t as (
    update public.mk_publicaciones p set estado = 'publicando', actualizado = now()
    where p.id in (
      select x.id from public.mk_publicaciones x
      where (p_id is null and (
               (x.estado = 'aprobada' and x.fecha <= now())
            or (x.estado = 'error' and x.intentos between 1 and 2 and x.fecha > now() - interval '24 hours'
                and x.actualizado < now() - x.intentos * interval '15 minutes')))
         or (p_id is not null and x.id = p_id and (x.estado in ('borrador','aprobada','error') or (x.estado = 'publicando' and x.actualizado < now() - interval '5 minutes')))
      order by x.fecha limit 10 for update skip locked)
    returning p.id, p.negocio_id, p.redes, p.texto, p.imagen, p.formato, p.resultado, p.intentos)
  select t.id, t.negocio_id, t.redes, t.texto, t.imagen, t.formato, c.page_id, c.ig_id, k.page_token, t.resultado, t.intentos
  from t left join public.mk_conexiones c on c.negocio_id = t.negocio_id left join privado.mk_llaves k on k.negocio_id = t.negocio_id;
end $function$;
grant execute on function public.mk_tomar(text, uuid) to anon, authenticated, service_role;
revoke execute on function public.mk_tomar(text, uuid) from public;  -- como estaba antes: solo los roles de Supabase

create or replace function public.mk_resultado(p_secreto text, p_id uuid, p_ok boolean, p_resultado jsonb, p_error text)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  update public.mk_publicaciones set estado = case when p_ok then 'publicada' else 'error' end,
    resultado = coalesce(resultado, '{}'::jsonb) || coalesce(p_resultado, '{}'::jsonb), error = p_error,
    intentos = case when p_ok then intentos else intentos + 1 end, actualizado = now()
  where id = p_id;
end $function$;
