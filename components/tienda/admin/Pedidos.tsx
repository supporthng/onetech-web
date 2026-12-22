"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import { ESTADOS, METODO, NOMBRE_ESTADO, porFacturar, wa, type FiltroPedidos, type Pedido } from "./comun";

const FILTROS: [FiltroPedidos, string][] = [
  ["abiertos", "Por atender"], ["transferencias", "Transferencias por confirmar"], ["por_facturar", "Por facturar"], ["todos", "Todos"],
  ...ESTADOS.map((e) => [e, NOMBRE_ESTADO[e]] as [FiltroPedidos, string]),
];

export default function Pedidos({ filtroInicial = "abiertos", clienteId, recarga = 0 }: { filtroInicial?: FiltroPedidos; clienteId?: string; recarga?: number }) {
  const [lista, setLista] = useState<Pedido[]>([]);
  const [filtro, setFiltro] = useState<FiltroPedidos>(clienteId ? "todos" : filtroInicial);
  const [q, setQ] = useState("");
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(async () => {
    let c = sb().from("pedidos").select("*").order("creado", { ascending: false }).limit(300);
    if (clienteId) c = c.eq("cliente_id", clienteId);
    const { data } = await c;
    setLista((data ?? []) as Pedido[]);
  }, [clienteId]);
  useEffect(() => { cargar(); }, [cargar, recarga]);
  useEffect(() => { setFiltro(clienteId ? "todos" : filtroInicial); }, [filtroInicial, clienteId]);

  const t = q.trim().toLowerCase();
  const ver = lista.filter((p) => {
    const f = filtro === "todos" ? true : filtro === "abiertos" ? ["nuevo", "pagado", "preparando"].includes(p.estado)
      : filtro === "por_facturar" ? porFacturar(p) : filtro === "transferencias" ? p.metodo === "transferencia" && p.estado === "nuevo" : p.estado === filtro;
    return f && (!t || String(p.numero).includes(t) || (p.cliente.nombre ?? "").toLowerCase().includes(t) || (p.cliente.telefono ?? "").replace(/\D/g, "").includes(t.replace(/\D/g, "") || "~") || (p.cliente.correo ?? "").includes(t));
  });

  async function estado(p: Pedido, e: string) {
    if (e === "cancelado" && !confirm(`¿Cancelar el pedido #${p.numero}? Las existencias vuelven al inventario y no se puede reabrir.`)) return;
    const { error } = await sb().rpc("tienda_cambiar_estado", { p_id: p.id, p_estado: e });
    setAviso(error ? error.message : `Pedido #${p.numero}: ${NOMBRE_ESTADO[e]}.`); cargar();
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as FiltroPedidos)} className="select-admin" aria-label="Filtrar">
          {FILTROS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
        </select>
        {!clienteId && <input className="buscar" placeholder="Buscar # pedido, nombre o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />}
        <button className="btn btn-borde" onClick={cargar}>Actualizar</button>
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>
      {ver.length === 0 && <p className="suave">No hay pedidos aquí.</p>}
      {ver.map((p) => <Tarjeta key={p.id} p={p} estado={estado} recargar={cargar} />)}
    </div>
  );
}

function Tarjeta({ p, estado, recargar }: { p: Pedido; estado: (p: Pedido, e: string) => void; recargar: () => void }) {
  const [ncf, setNcf] = useState(p.ncf ?? "");
  const [msg, setMsg] = useState("");
  const enlace = wa(p.cliente.telefono, `Hola ${p.cliente.nombre}, le escribimos de Onetech por su pedido #${p.numero}.`);
  const subtotal = p.items.reduce((s, i) => s + i.precio * i.cantidad, 0);

  function copiarParaFactPOS() {
    const lineas = p.items.map((i) => `${i.cantidad} x ${i.nombre} @ ${i.precio}${Number((i as { por_pedido?: number }).por_pedido) > 0 ? ` (${(i as { por_pedido?: number }).por_pedido} por pedido)` : ""}`).join("\n");
    const txt = [
      `Pedido #${p.numero} — Tienda Onetech`,
      p.cliente.comprobante ? `Comprobante: Crédito fiscal (B01 / E31)` : `Comprobante: Consumo`,
      p.cliente.comprobante ? `RNC/Cédula: ${p.cliente.rnc}\nRazón social: ${p.cliente.razon_social}` : `Cliente: ${p.cliente.nombre}`,
      `Correo: ${p.cliente.correo}`, `Teléfono: ${p.cliente.telefono}`, "", lineas,
      p.envio ? `1 x Envío (${p.zona}) @ ${p.envio}` : "", `Total con ITBIS: ${p.total}`,
    ].filter((x) => x !== "").join("\n");
    navigator.clipboard?.writeText(txt).then(() => setMsg("Datos copiados. Pégalos en FactPOS."), () => setMsg("No se pudo copiar."));
  }

  return (
    <article className="tarjeta pedido-admin">
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
        <div><b>#{p.numero} · {rd(p.total)}</b> <span className={`estado e-${p.estado}`}>{NOMBRE_ESTADO[p.estado]}</span>
          {p.cliente.comprobante && <span className={`estado ${p.ncf ? "e-entregado" : "e-preparando"}`}>{p.ncf ? `Facturado ${p.ncf}` : "Factura con comprobante pendiente"}</span>}
          <span className="suave" style={{ display: "block", fontSize: 13 }}>{new Date(p.creado).toLocaleString("es-DO")} · {METODO[p.metodo]}{p.pagado_usd ? ` · US$ ${p.pagado_usd}` : ""}</span></div>
        <select value={p.estado} onChange={(e) => estado(p, e.target.value)} className="select-admin" aria-label="Estado" disabled={p.estado === "cancelado"}>
          {ESTADOS.map((e) => <option key={e} value={e}>{NOMBRE_ESTADO[e]}</option>)}
        </select>
      </div>
      <div className="pedido-cols">
        <div style={{ fontSize: 14 }}>
          {p.items.map((i, k) => <div key={k}>{i.cantidad} × {i.nombre} <span className="suave">({rd(i.precio)})</span>{Number((i as { por_pedido?: number }).por_pedido) > 0 && <b style={{ color: "#E9A23B", marginLeft: 6 }}>· {(i as { por_pedido?: number }).por_pedido} por pedido (pedir al proveedor)</b>}</div>)}
          {p.envio > 0 || p.zona ? <div className="suave" style={{ marginTop: 6 }}>Subtotal {rd(subtotal)} · Envío {p.zona ? `(${p.zona}) ` : ""}{Number(p.envio) ? rd(p.envio) : "gratis"}</div> : null}
          {p.nota_cliente && <div style={{ marginTop: 6 }}><i>«{p.nota_cliente}»</i></div>}
        </div>
        <div style={{ fontSize: 14 }}>
          <b>{p.cliente.nombre}</b>{p.cliente.negocio ? ` · ${p.cliente.negocio}` : ""}<br />
          {p.cliente.telefono} · {p.cliente.correo}<br />
          {p.cliente.direccion}{p.cliente.ciudad ? `, ${p.cliente.ciudad}` : ""}
          {p.cliente.comprobante && <><br />RNC/cédula {p.cliente.rnc} · {p.cliente.razon_social}</>}
        </div>
      </div>
      <div className="factura-fila">
        <label className="campo-form" style={{ flex: "1 1 200px" }}>{p.cliente.comprobante ? "e-NCF / NCF de crédito fiscal" : "NCF de la factura (opcional)"}
          <input value={ncf} onChange={(e) => setNcf(e.target.value.toUpperCase())} placeholder="E310000000001" /></label>
        <button className="btn btn-borde" onClick={async () => {
          const { error } = await sb().rpc("tienda_facturar", { p_id: p.id, p_ncf: ncf });
          setMsg(error ? error.message : ncf ? "Factura registrada. El cliente la ve en su pedido." : "Factura quitada."); recargar();
        }}>Guardar factura</button>
        <button className="btn btn-borde" onClick={copiarParaFactPOS}>Copiar datos para FactPOS</button>
        {enlace && <a className="btn btn-borde" target="_blank" rel="noopener" href={enlace}>WhatsApp al cliente</a>}
      </div>
      {msg && <span className="suave" role="status" style={{ fontSize: 14 }}>{msg}</span>}
    </article>
  );
}
