-- WhatsApp atendido por el equipo: interruptor para que Valeria conteste o no, y notificaciones push en la app.

-- 1) Valeria contesta WhatsApp (se puede apagar para que conteste el equipo).
alter table public.mk_negocios add column if not exists responder_whatsapp boolean not null default true;

create or replace function public.mk_wa_config(p_secreto text)
returns table(negocio_id uuid, nombre text, responder boolean, responder_whatsapp boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select n.id, n.nombre, n.responder, n.responder_whatsapp from public.mk_negocios n order by n.creado limit 1;
end $$;
revoke execute on function public.mk_wa_config(text) from public;
grant execute on function public.mk_wa_config(text) to anon, authenticated, service_role;

-- 2) Suscripciones push de cada persona del equipo (un teléfono o navegador por fila).
create table if not exists public.mk_push (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  creado timestamptz not null default now()
);
alter table public.mk_push enable row level security;
drop policy if exists "cada quien sus avisos" on public.mk_push;
create policy "cada quien sus avisos" on public.mk_push for all to authenticated
  using (user_id = (select auth.uid()) and (select public.es_admin()))
  with check (user_id = (select auth.uid()) and (select public.es_admin()));

-- 3) Llaves VAPID del servidor: se generan solas la primera vez y no salen del servidor.
create table if not exists privado.mk_vapid (
  id int primary key default 1 check (id = 1),
  publica text not null,
  privada text not null,
  creado timestamptz not null default now()
);

create or replace function public.mk_vapid(p_secreto text, p_publica text default null, p_privada text default null)
returns table(publica text, privada text)
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  if p_publica is not null and p_privada is not null then
    insert into privado.mk_vapid (id, publica, privada) values (1, p_publica, p_privada) on conflict (id) do nothing;
  end if;
  return query select v.publica, v.privada from privado.mk_vapid v where v.id = 1;
end $$;
revoke execute on function public.mk_vapid(text, text, text) from public;
grant execute on function public.mk_vapid(text, text, text) to anon, authenticated, service_role;

create or replace function public.mk_push_destinos(p_secreto text)
returns table(endpoint text, p256dh text, auth text)
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  return query select p.endpoint, p.p256dh, p.auth from public.mk_push p;
end $$;
revoke execute on function public.mk_push_destinos(text) from public;
grant execute on function public.mk_push_destinos(text) to anon, authenticated, service_role;

create or replace function public.mk_push_borrar(p_secreto text, p_endpoint text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  delete from public.mk_push where endpoint = p_endpoint;
end $$;
revoke execute on function public.mk_push_borrar(text, text) from public;
grant execute on function public.mk_push_borrar(text, text) to anon, authenticated, service_role;
