-- Datos de demostración INVENTADOS para capturas de marketing (nunca datos de negocios clientes).
-- Requiere los usuarios plataforma@demo.local y dueno@demo.local (creados antes con la API de Supabase).
\set ON_ERROR_STOP 1
select set_config('demo.plataforma', (select id::text from auth.users where email = 'plataforma@demo.local'), false),
       set_config('demo.dueno', (select id::text from auth.users where email = 'dueno@demo.local'), false) \g /dev/null
insert into public.plataforma_admins (user_id) values (current_setting('demo.plataforma')::uuid) on conflict do nothing;

-- Como la plataforma (sesión con verificación en dos pasos): alta del negocio y su dueño.
select set_config('request.jwt.claim.sub', current_setting('demo.plataforma'), false),
       set_config('request.jwt.claims', json_build_object('sub', current_setting('demo.plataforma'), 'email', 'plataforma@demo.local', 'aal', 'aal2')::text, false) \g /dev/null
set role authenticated;
select set_config('demo.negocio', (public.plataforma_crear_negocio('Supermercado La Económica', 'la-economica', 'RD$', 'prueba')::json->>'id'), false) \g /dev/null
select public.plataforma_poner_dueno(current_setting('demo.negocio')::uuid, current_setting('demo.dueno')::uuid) \g /dev/null
reset role;

-- Como el dueño: sucursal, inventario con productos y algunas consultas.
select set_config('request.jwt.claim.sub', current_setting('demo.dueno'), false),
       set_config('request.jwt.claims', json_build_object('sub', current_setting('demo.dueno'), 'email', 'dueno@demo.local', 'aal', 'aal1')::text, false) \g /dev/null
set role authenticated;
with s as (insert into public.sucursales (negocio_id, codigo, nombre) values (current_setting('demo.negocio')::uuid, 'naco', 'Naco') returning id)
select set_config('demo.naco', id::text, false) from s \g /dev/null
with i as (insert into public.inventarios (negocio_id, nombre) values (current_setting('demo.negocio')::uuid, 'General') returning id)
select set_config('demo.inventario', id::text, false) from i \g /dev/null
select public.reemplazar_productos(current_setting('demo.inventario')::uuid, '[{"codigo": "7460001000017", "nombre": "Arroz Selecto 5 lb", "precio": 265}, {"codigo": "7460002000016", "nombre": "Aceite de soya 1 L", "precio": 215}, {"codigo": "7460003000015", "nombre": "Leche entera 1 L", "precio": 78}, {"codigo": "7460004000014", "nombre": "Café molido 1 lb", "precio": 310}, {"codigo": "7460005000013", "nombre": "Habichuelas rojas 15 oz", "precio": 62}, {"codigo": "7460006000012", "nombre": "Pasta espagueti 1 lb", "precio": 55}, {"codigo": "7460007000011", "nombre": "Azúcar crema 5 lb", "precio": 230}, {"codigo": "7460008000010", "nombre": "Salami 1 lb", "precio": 185}, {"codigo": "7460009000019", "nombre": "Queso de freír 1 lb", "precio": 240}, {"codigo": "7460010000015", "nombre": "Huevos (30 unidades)", "precio": 390}, {"codigo": "7460011000014", "nombre": "Pan sobao", "precio": 95}, {"codigo": "7460012000013", "nombre": "Refresco cola 2 L", "precio": 125}, {"codigo": "7460013000012", "nombre": "Agua 1 galón", "precio": 60}, {"codigo": "7460014000011", "nombre": "Detergente en polvo 1 kg", "precio": 175}, {"codigo": "7460015000010", "nombre": "Jabón de cuaba", "precio": 45}, {"codigo": "7460016000019", "nombre": "Papel higiénico (4 rollos)", "precio": 145}, {"codigo": "7460017000018", "nombre": "Galletas de soda", "precio": 70}, {"codigo": "7460018000017", "nombre": "Sardinas en salsa", "precio": 68}, {"codigo": "7460019000016", "nombre": "Avena 1 lb", "precio": 98}, {"codigo": "7460020000012", "nombre": "Mantequilla 1 lb", "precio": 210}]'::jsonb) \g /dev/null
-- Cada sucursal toma sus precios del inventario General.
update public.sucursales set fuente = jsonb_build_object('tipo', 'inventario', 'inventario_id', current_setting('demo.inventario'))
where negocio_id = current_setting('demo.negocio')::uuid;
-- Consultas de ejemplo en el verificador (llenan reportes y estadísticas).
select public.consultar_precio(s.id, array[c]) from public.sucursales s,
  unnest(array['7460001000017','7460003000015','7460004000014','7460012000013','7460010000015','7460001000017','7460009000019','0000000000000','7460014000011','7460003000015']) c
  where s.negocio_id = current_setting('demo.negocio')::uuid \g /dev/null
reset role;
select 'negocio demo: ' || current_setting('demo.negocio');
