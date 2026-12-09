-- Publicaciones promocionadas con anuncios de Meta desde la app de Valeria: cuánto, cuándo, a quién y cómo van.
create table if not exists public.mk_promociones (
  id uuid primary key default gen_random_uuid(),
  negocio_id uuid not null references public.mk_negocios(id) on delete cascade,
  publicacion_id uuid references public.mk_publicaciones(id) on delete set null,
  tema text not null default '',
  objetivo text not null check (objetivo in ('alcance','interaccion')),
  zona text not null default 'rd',
  presupuesto_diario numeric not null check (presupuesto_diario > 0),
  moneda text not null default 'DOP',
  dias int not null check (dias between 1 and 30),
  inicio timestamptz not null default now(),
  fin timestamptz not null,
  estado text not null default 'activa' check (estado in ('activa','pausada','terminada','error')),
  campaign_id text, adset_id text, creative_id text, ad_id text,
  gasto numeric not null default 0,
  alcance int not null default 0,
  impresiones int not null default 0,
  interacciones int not null default 0,
  clics int not null default 0,
  error text,
  medido timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists mk_promociones_negocio on public.mk_promociones (negocio_id, creado desc);
alter table public.mk_promociones enable row level security;
drop policy if exists "dueño maneja promociones" on public.mk_promociones;
create policy "dueño maneja promociones" on public.mk_promociones for all using ((select public.es_admin_total())) with check ((select public.es_admin_total()));
