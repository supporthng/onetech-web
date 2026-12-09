-- Lanzamiento escalonado por marca: cada marca nueva tiene su fecha (marca → AAAA-MM-DD) y pasa por
-- presentación → problema y solución → demostración → conversión desde ese día. Las que no están son conocidas.
alter table public.mk_negocios add column if not exists lanzamientos jsonb not null default '{}'::jsonb;

update public.mk_negocios
   set lanzamientos = '{"Onetech":"2026-12-10","FactPOS":"2026-12-10","FactHome":"2026-12-10","FumiPOS":"2026-12-10","Prezcio":"2026-12-10"}'::jsonb
 where id = '4aff8b8d-0e19-4376-91d5-31207bf670d2' and lanzamientos = '{}'::jsonb;
