-- Tienda: los productos sin existencia se venden «por pedido» (Onetech los pide al proveedor cuando el cliente compra).
-- Se descuenta solo lo que hay; cada línea del pedido guarda de_existencia y por_pedido, y al cancelar se devuelve solo lo que salió del almacén.
create or replace function public.tienda_crear_pedido(p_cliente jsonb, p_items jsonb, p_metodo text, p_nota text default null)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  it jsonb; p record; z record; v_items jsonb := '[]'::jsonb; v_total numeric := 0; v_cant int; v_stock int; v_id uuid; v_num bigint; v_clave text;
  v_uid uuid := auth.uid();
  v_fiscal boolean := coalesce((p_cliente->>'comprobante')::boolean, false);
  c jsonb := jsonb_build_object(
    'nombre', left(btrim(coalesce(p_cliente->>'nombre', '')), 120), 'negocio', left(btrim(coalesce(p_cliente->>'negocio', '')), 120),
    'correo', lower(coalesce(auth.jwt()->>'email', '')), 'telefono', left(btrim(coalesce(p_cliente->>'telefono', '')), 30),
    'rnc', left(regexp_replace(coalesce(p_cliente->>'rnc', ''), '\D', '', 'g'), 11),
    'razon_social', left(btrim(coalesce(p_cliente->>'razon_social', '')), 160),
    'comprobante', coalesce((p_cliente->>'comprobante')::boolean, false),
    'direccion', left(btrim(coalesce(p_cliente->>'direccion', '')), 240), 'ciudad', left(btrim(coalesce(p_cliente->>'ciudad', '')), 80));
begin
  if v_uid is null then raise exception 'Inicia sesión para comprar' using errcode = '28000'; end if;
  if not coalesce((select abierta from public.tienda_ajustes where id = 1), true) then raise exception 'La tienda está cerrada en este momento. Escríbenos por WhatsApp.' using errcode = '22023'; end if;
  if p_metodo not in ('paypal', 'transferencia', 'contra_entrega') then raise exception 'Forma de pago no válida' using errcode = '22023'; end if;
  if length(c->>'nombre') < 2 or length(regexp_replace(c->>'telefono', '\D', '', 'g')) < 10 or length(c->>'direccion') < 5 then
    raise exception 'Revisa tu nombre, teléfono y dirección' using errcode = '22023'; end if;
  if v_fiscal and (length(c->>'rnc') not in (9, 11) or length(c->>'razon_social') < 2) then
    raise exception 'Para la factura con comprobante fiscal escribe el RNC o cédula y la razón social' using errcode = '22023'; end if;
  if exists (select 1 from public.zonas_envio where activo) then
    select id, nombre, costo into z from public.zonas_envio where activo and id = nullif(p_cliente->>'zona_id', '')::uuid;
    if z.id is null then raise exception 'Elige la zona de entrega' using errcode = '22023'; end if;
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 30 then
    raise exception 'El carrito está vacío' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_cant := greatest(1, least(99, coalesce((it->>'cantidad')::int, 1)));
    select id, slug, nombre, precio, existencia into p from public.productos where id = (it->>'id')::uuid and activo for update;
    if p.id is null then raise exception 'Un producto del carrito ya no está disponible' using errcode = '22023'; end if;
    -- Lo que no hay en existencia se vende «por pedido»: se descuenta solo lo que hay y se anota lo que falta.
    v_stock := least(greatest(p.existencia, 0), v_cant);
    update public.productos set existencia = existencia - v_stock where id = p.id;
    v_items := v_items || jsonb_build_object('producto_id', p.id, 'slug', p.slug, 'nombre', p.nombre, 'precio', p.precio, 'cantidad', v_cant,
      'de_existencia', v_stock, 'por_pedido', v_cant - v_stock);
    v_total := v_total + p.precio * v_cant;
  end loop;
  insert into public.clientes (id, nombre, negocio, telefono, direccion, ciudad, rnc, razon_social)
  values (v_uid, c->>'nombre', nullif(c->>'negocio', ''), c->>'telefono', c->>'direccion', nullif(c->>'ciudad', ''), nullif(c->>'rnc', ''), nullif(c->>'razon_social', ''))
  on conflict (id) do update set nombre = excluded.nombre, negocio = excluded.negocio, telefono = excluded.telefono, direccion = excluded.direccion,
    ciudad = excluded.ciudad, rnc = coalesce(excluded.rnc, public.clientes.rnc), razon_social = coalesce(excluded.razon_social, public.clientes.razon_social), actualizado = now();
  insert into public.pedidos (cliente, cliente_id, items, total, envio, zona, metodo, nota_cliente)
  values (c, v_uid, v_items, v_total + coalesce(z.costo, 0), coalesce(z.costo, 0), z.nombre, p_metodo, left(nullif(btrim(coalesce(p_nota, '')), ''), 500))
  returning id, numero, clave into v_id, v_num, v_clave;
  return jsonb_build_object('id', v_id, 'numero', v_num, 'clave', v_clave, 'total', v_total + coalesce(z.costo, 0));
end $fn$;

create or replace function public.tienda_cambiar_estado(p_id uuid, p_estado text, p_nota text default null)
returns void language plpgsql security definer set search_path = '' as $fn$
declare v_antes text; it jsonb;
begin
  if not public.es_admin() then raise exception 'Solo administradores' using errcode = '42501'; end if;
  if p_estado not in ('nuevo', 'pagado', 'preparando', 'enviado', 'entregado', 'cancelado') then raise exception 'Estado no válido' using errcode = '22023'; end if;
  select estado into v_antes from public.pedidos where id = p_id for update;
  if v_antes is null then raise exception 'Pedido no encontrado' using errcode = '22023'; end if;
  if v_antes = 'cancelado' and p_estado <> 'cancelado' then raise exception 'Este pedido está cancelado; haz uno nuevo' using errcode = '22023'; end if;
  if p_estado = 'cancelado' and v_antes <> 'cancelado' then
    for it in select * from jsonb_array_elements((select items from public.pedidos where id = p_id)) loop
      if it ? 'producto_id' and it->>'producto_id' is not null then
        update public.productos set existencia = existencia + coalesce((it->>'de_existencia')::int, (it->>'cantidad')::int) where id = (it->>'producto_id')::uuid;
      end if;
    end loop;
  end if;
  update public.pedidos set estado = p_estado, nota_interna = coalesce(p_nota, nota_interna), actualizado = now() where id = p_id;
end $fn$;

create or replace function public.tienda_aceptar_cotizacion(p_id uuid, p_clave text, p_cliente jsonb, p_metodo text)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  q record; it jsonb; v_items jsonb := '[]'::jsonb; v_cant int; v_ex int; v_id uuid; v_num bigint; v_clave text; v_uid uuid := auth.uid();
  v_fiscal boolean := coalesce((p_cliente->>'comprobante')::boolean, false);
  c jsonb := jsonb_build_object(
    'nombre', left(btrim(coalesce(p_cliente->>'nombre', '')), 120), 'negocio', left(btrim(coalesce(p_cliente->>'negocio', '')), 120),
    'correo', lower(coalesce(auth.jwt()->>'email', '')), 'telefono', left(btrim(coalesce(p_cliente->>'telefono', '')), 30),
    'rnc', left(regexp_replace(coalesce(p_cliente->>'rnc', ''), '\D', '', 'g'), 11),
    'razon_social', left(btrim(coalesce(p_cliente->>'razon_social', '')), 160), 'comprobante', v_fiscal,
    'direccion', left(btrim(coalesce(p_cliente->>'direccion', '')), 240), 'ciudad', left(btrim(coalesce(p_cliente->>'ciudad', '')), 80));
begin
  if v_uid is null then raise exception 'Inicia sesión para aceptar la cotización' using errcode = '28000'; end if;
  if p_metodo not in ('paypal', 'transferencia', 'contra_entrega') then raise exception 'Forma de pago no válida' using errcode = '22023'; end if;
  select * into q from public.cotizaciones where id = p_id and clave = p_clave for update;
  if q.id is null then raise exception 'Cotización no encontrada' using errcode = '22023'; end if;
  if q.estado <> 'abierta' then raise exception 'Esta cotización ya no está disponible' using errcode = '22023'; end if;
  if q.vence < current_date then raise exception 'Esta cotización venció. Escríbenos para renovarla.' using errcode = '22023'; end if;
  if length(c->>'nombre') < 2 or length(regexp_replace(c->>'telefono', '\D', '', 'g')) < 10 or length(c->>'direccion') < 5 then
    raise exception 'Revisa tu nombre, teléfono y dirección' using errcode = '22023'; end if;
  if v_fiscal and (length(c->>'rnc') not in (9, 11) or length(c->>'razon_social') < 2) then
    raise exception 'Para la factura con comprobante fiscal escribe el RNC o cédula y la razón social' using errcode = '22023'; end if;
  for it in select * from jsonb_array_elements(q.items) loop
    if it->>'producto_id' is not null then
      v_cant := (it->>'cantidad')::int;
      select existencia into v_ex from public.productos where id = (it->>'producto_id')::uuid for update;
      -- Lo que no hay en existencia queda «por pedido» (no se rechaza la cotización).
      v_ex := least(greatest(coalesce(v_ex, 0), 0), v_cant);
      update public.productos set existencia = existencia - v_ex where id = (it->>'producto_id')::uuid;
      v_items := v_items || (it || jsonb_build_object('de_existencia', v_ex, 'por_pedido', v_cant - v_ex));
    else
      v_items := v_items || it;
    end if;
  end loop;
  insert into public.clientes (id, nombre, negocio, telefono, direccion, ciudad, rnc, razon_social)
  values (v_uid, c->>'nombre', nullif(c->>'negocio', ''), c->>'telefono', c->>'direccion', nullif(c->>'ciudad', ''), nullif(c->>'rnc', ''), nullif(c->>'razon_social', ''))
  on conflict (id) do update set nombre = excluded.nombre, negocio = excluded.negocio, telefono = excluded.telefono, direccion = excluded.direccion,
    ciudad = excluded.ciudad, rnc = coalesce(excluded.rnc, public.clientes.rnc), razon_social = coalesce(excluded.razon_social, public.clientes.razon_social), actualizado = now();
  insert into public.pedidos (cliente, cliente_id, items, total, metodo, nota_cliente)
  values (c, v_uid, v_items, q.total, p_metodo, 'Cotización #' || q.numero)
  returning id, numero, clave into v_id, v_num, v_clave;
  update public.cotizaciones set estado = 'aceptada', pedido_id = v_id, actualizado = now() where id = q.id;
  return jsonb_build_object('id', v_id, 'numero', v_num, 'clave', v_clave, 'total', q.total);
end $fn$;
