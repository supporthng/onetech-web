-- Campañas oficiales de WhatsApp (plantillas de marketing aprobadas por Meta), con varios números.
-- · mk_wa_numeros: cada número conectado a la API (se puede tener varios y elegir uno por campaña).
-- · mk_wa_contactos: a quién se puede escribir. Solo con permiso; «No recibir más» los da de baja para siempre.
-- · mk_wa_campanas y mk_wa_envios: cada envío con su estado (enviado, entregado, leído, fallido) y si respondió.
-- · wa_mensajes_mes: freno de gasto, máximo de mensajes de marketing por mes.

alter table public.mk_negocios add column if not exists wa_mensajes_mes integer not null default 300 check (wa_mensajes_mes between 0 and 100000);

create table if not exists public.mk_wa_numeros (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.mk_negocios(id) on delete cascade,
  nombre text not null,
  telefono text not null,
  phone_number_id text not null unique,
  waba_id text not null,
  predeterminado boolean not null default false,
  activo boolean not null default true,
  creado timestamptz not null default now());

create table if not exists public.mk_wa_contactos (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.mk_negocios(id) on delete cascade,
  telefono text not null check (telefono ~ '^[0-9]{10,15}$'),
  nombre text,
  etiqueta text,
  origen text not null default 'manual',
  permiso_desde timestamptz not null default now(),
  baja_en timestamptz,
  creado timestamptz not null default now(),
  unique (negocio_id, telefono));

create table if not exists public.mk_wa_campanas (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.mk_negocios(id) on delete cascade,
  numero_id uuid not null references public.mk_wa_numeros(id),
  nombre text not null,
  plantilla text not null,
  idioma text not null default 'es',
  imagen text,
  etiqueta text,
  estado text not null default 'enviando' check (estado in ('enviando','terminada','detenida')),
  creado timestamptz not null default now());

create table if not exists public.mk_wa_envios (
  id uuid primary key default gen_random_uuid(),
  campana_id uuid not null references public.mk_wa_campanas(id) on delete cascade,
  contacto_id uuid not null references public.mk_wa_contactos(id) on delete cascade,
  wamid text unique,
  estado text not null default 'pendiente' check (estado in ('pendiente','enviado','entregado','leido','fallido')),
  error text,
  respondio boolean not null default false,
  actualizado timestamptz not null default now(),
  unique (campana_id, contacto_id));
create index if not exists mk_wa_envios_actualizado on public.mk_wa_envios (actualizado);

do $$ declare t text; begin
  foreach t in array array['mk_wa_numeros','mk_wa_contactos','mk_wa_campanas','mk_wa_envios'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admins manejan %s" on public.%I', t, t);
    execute format('create policy "admins manejan %s" on public.%I for all to authenticated using ((select public.es_admin_total())) with check ((select public.es_admin_total()))', t, t);
  end loop;
end $$;

-- Lo llama el webhook de Meta (con la clave compartida): estado de cada mensaje enviado.
create or replace function public.mk_wa_estado(p_secreto text, p_wamid text, p_estado text, p_error text default null)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  -- Los estados solo avanzan (un «entregado» tardío no pisa un «leído»).
  update public.mk_wa_envios set estado = p_estado, error = coalesce(p_error, error), actualizado = now()
  where wamid = p_wamid and (
    array_position(array['pendiente','enviado','entregado','leido'], estado) < array_position(array['pendiente','enviado','entregado','leido'], p_estado)
    or p_estado = 'fallido');
end $function$;

-- Lo llama el webhook cuando un contacto escribe: marca que respondió y, si pidió no recibir más, lo da de baja.
create or replace function public.mk_wa_mensaje(p_secreto text, p_telefono text, p_baja boolean)
returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not privado.mk_secreto_ok(p_secreto) then raise exception 'No autorizado' using errcode = '42501'; end if;
  update public.mk_wa_envios e set respondio = true, actualizado = now()
  from public.mk_wa_contactos c
  where c.id = e.contacto_id and c.telefono = p_telefono and e.estado <> 'fallido'
    and e.actualizado > now() - interval '14 days';
  if p_baja then update public.mk_wa_contactos set baja_en = now() where telefono = p_telefono and baja_en is null; end if;
end $function$;

revoke execute on function public.mk_wa_estado(text, text, text, text) from public;
revoke execute on function public.mk_wa_mensaje(text, text, boolean) from public;
grant execute on function public.mk_wa_estado(text, text, text, text) to anon, authenticated, service_role;
grant execute on function public.mk_wa_mensaje(text, text, boolean) to anon, authenticated, service_role;
