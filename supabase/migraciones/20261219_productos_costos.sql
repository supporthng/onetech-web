-- Costo de compra de cada producto de la tienda. Va aparte de «productos» porque esa tabla la lee
-- cualquier visitante (catálogo) y el costo solo lo debe ver el administrador.
create table if not exists public.productos_costos (
  producto_id uuid primary key references public.productos(id) on delete cascade,
  costo numeric(12,2) not null check (costo >= 0),
  proveedor text,
  referencia text,
  actualizado timestamptz not null default now()
);
alter table public.productos_costos enable row level security;
drop policy if exists "admins ven y editan costos" on public.productos_costos;
create policy "admins ven y editan costos" on public.productos_costos
  for all to authenticated using ((select public.es_admin_total())) with check ((select public.es_admin_total()));
revoke all on public.productos_costos from anon;
grant select, insert, update, delete on public.productos_costos to authenticated;
