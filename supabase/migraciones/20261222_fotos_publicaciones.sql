-- (mk_fotos ya existe: es la cola de fotos de marketing; por eso esta se llama mk_fotos_pub.)
-- Foto con IA de cada publicación que arma el agente: se genera una sola vez y se guarda aquí, para que la imagen que
-- se ve en la app sea la misma que se publica. Solo se accede con el secreto del servidor (sin políticas para usuarios).
create table if not exists public.mk_fotos_pub (
  publicacion_id uuid primary key references public.mk_publicaciones(id) on delete cascade,
  datos text not null,          -- imagen en base64
  tipo text not null default 'image/jpeg',
  creado timestamptz not null default now()
);
alter table public.mk_fotos_pub enable row level security;
revoke all on public.mk_fotos_pub from anon, authenticated;

create or replace function public.mk_foto_leer(p_secreto text, p_id uuid)
returns table(datos text, tipo text) language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select f.datos, f.tipo from public.mk_fotos_pub f where f.publicacion_id = p_id;
end $$;

create or replace function public.mk_foto_guardar(p_secreto text, p_id uuid, p_datos text, p_tipo text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  if length(p_datos) > 4000000 then raise exception 'Foto muy grande'; end if;
  insert into public.mk_fotos_pub (publicacion_id, datos, tipo) values (p_id, p_datos, coalesce(p_tipo, 'image/jpeg'))
  on conflict (publicacion_id) do nothing;
  -- Las fotos de publicaciones viejas ya no hacen falta.
  delete from public.mk_fotos_pub where creado < now() - interval '60 days';
end $$;

revoke all on function public.mk_foto_leer(text, uuid) from public;
revoke all on function public.mk_foto_guardar(text, uuid, text, text) from public;
grant execute on function public.mk_foto_leer(text, uuid) to anon, authenticated;
grant execute on function public.mk_foto_guardar(text, uuid, text, text) to anon, authenticated;

-- Precalienta las imágenes de lo que sale en las próximas 3 horas: así la foto ya está hecha y guardada cuando
-- Meta la pide al publicar (si tarda, Meta no espera).
select cron.unschedule('marketing-precalentar') where exists (select 1 from cron.job where jobname = 'marketing-precalentar');
select cron.schedule('marketing-precalentar', '*/30 * * * *', $$
  select net.http_get(url := p.imagen, timeout_milliseconds := 120000)
  from public.mk_publicaciones p
  where p.estado = 'aprobada' and p.fecha between now() and now() + interval '3 hours'
    and p.formato in ('feed', 'historia') and p.imagen like '%/api/marketing/img/%'
$$);
