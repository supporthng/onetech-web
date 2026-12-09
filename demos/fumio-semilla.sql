-- Datos de demostración INVENTADOS para capturas de marketing (nunca datos de clientes reales).
-- Se corre en la base temporal del flujo, después de crear los usuarios con la API de Supabase.
\set ON_ERROR_STOP 1
select set_config('request.jwt.claim.sub', (select id::text from auth.users where email='admin@demo.local'), false);
set role authenticated;

update empresa set nombre = 'Fumigadora Demo' where true;

insert into servicios (nombre, precio_base, garantia_meses) values
 ('Fumigación general', 2500, null),
 ('Control de roedores', 3200, null),
 ('Termitas: perforación', 15000, 60),
 ('Desinfección de áreas', 2800, null);

insert into zonas (region_id, nombre)
select r.id, z from regiones r, unnest(array['Naco','Piantini','Bella Vista','Los Prados','Gazcue']) z where r.nombre = 'Santo Domingo';

insert into clientes (nombre, telefono) values
 ('Farmacia La Esperanza', '809-555-0101'), ('Colmado El Buen Precio', '809-555-0102'),
 ('Restaurante Sabor Criollo', '809-555-0103'), ('Hotel Brisas del Mar', '809-555-0104'),
 ('Panadería San José', '809-555-0105'), ('Clínica Vida Plena', '809-555-0106'),
 ('Supermercado La Económica', '809-555-0107'), ('Colegio Nuevo Horizonte', '809-555-0108');

with t as (select array_agg(id order by nombre) ids from perfiles where rol = 'tecnico'),
     s as (select array_agg(id order by nombre) ids from servicios),
     z as (select array_agg(id order by nombre) ids from zonas),
     c as (select id, nombre, row_number() over (order by nombre) n from clientes)
insert into sucursales (cliente_id, nombre, zona_id, servicio_id, frecuencia_unidad, frecuencia_cada, dia_mes, fecha_inicio, tecnico_id)
select c.id, 'Principal', z.ids[1 + (c.n % 5)], s.ids[1 + (c.n % 4)], 'meses', 1, 1 + ((c.n * 3) % 27),
       date_trunc('month', current_date)::date - 60, t.ids[1 + (c.n % greatest(array_length(t.ids,1),1))]
from c, t, s, z;

select generar_visitas((date_trunc('month', current_date) + interval '2 month - 1 day')::date);

-- Algunas visitas pasadas ya realizadas, para que las pantallas tengan historial.
select marcar_realizada(v.id, 'Servicio completo') from visitas v where v.fecha < current_date and v.estado = 'programada' and random() < 0.8;
reset role;
-- Ruta de hoy para cada técnico (para la oficina y la app del técnico).
update visitas set fecha = current_date
where id in (select id from visitas where estado = 'programada' and fecha > current_date order by fecha limit 8);
