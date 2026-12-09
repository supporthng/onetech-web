-- Reels de 4 escenas (gancho → problema → solución con la pantalla del producto → llamado): el guion de cada escena.
alter table public.mk_publicaciones add column if not exists guion jsonb;

-- La imagen y el video de una publicación se arman en el servidor público a partir de estos datos (ahora con el guion).
drop function if exists public.mk_pub_imagen(uuid);
create function public.mk_pub_imagen(p_id uuid)
returns table (tema text, texto text, formato text, festivo text, fecha timestamptz, prompt_imagen text, guion jsonb)
language sql stable security definer set search_path to '' as $function$
  select tema, texto, formato, festivo, fecha, prompt_imagen, guion from public.mk_publicaciones where id = p_id;
$function$;
revoke execute on function public.mk_pub_imagen(uuid) from public;
grant execute on function public.mk_pub_imagen(uuid) to anon, authenticated, service_role;

-- El agente guarda el guion de los reels que planifica.
create or replace function public.mk_piloto_guardar(p_secreto text, p_negocio uuid, p_semana date, p_filas jsonb)
returns integer language plpgsql security definer set search_path to '' as $function$
declare n int;
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  insert into public.mk_publicaciones (id, negocio_id, fecha, redes, formato, tema, texto, prompt_imagen, estado, imagen, imagenes, festivo, gancho, testimonio_id, guion)
  select r.id, p_negocio, r.fecha, r.redes, r.formato, r.tema, r.texto, coalesce(r.prompt_imagen, ''), r.estado, r.imagen, array[r.imagen], r.festivo, r.gancho, r.testimonio_id, r.guion
  from jsonb_to_recordset(p_filas) as r(id uuid, fecha timestamptz, redes text[], formato text, tema text, texto text, prompt_imagen text, estado text, imagen text, festivo text, gancho text, testimonio_id uuid, guion jsonb)
  where r.estado in ('borrador', 'aprobada') and r.formato in ('feed', 'historia', 'reel');
  get diagnostics n = row_count;
  update public.mk_testimonios t set publicado_en = r.id
    from jsonb_to_recordset(p_filas) as r(id uuid, testimonio_id uuid, estado text)
    where t.id = r.testimonio_id and r.estado in ('borrador', 'aprobada');
  update public.mk_negocios set piloto_ultimo = p_semana where id = p_negocio;
  return n;
end $function$;
