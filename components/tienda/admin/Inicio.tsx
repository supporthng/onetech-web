"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import { porFacturar, VENDIDO, type FiltroPedidos, type Pedido, type Vista } from "./comun";

type Prod = { id: string; nombre: string; existencia: number; activo: boolean };
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default function Inicio({ ir, recarga }: { ir: (v: Vista, f?: FiltroPedidos) => void; recarga: number }) {
  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [prods, setProds] = useState<Prod[]>([]);
  const [cot, setCot] = useState(0);
  useEffect(() => {
    const desde = new Date(); desde.setMonth(desde.getMonth() - 5, 1); desde.setHours(0, 0, 0, 0);
    Promise.all([
      sb().from("pedidos").select("id,numero,total,estado,metodo,creado,cliente,ncf,items").gte("creado", desde.toISOString()).limit(2000),
      sb().from("productos").select("id,nombre,existencia,activo").eq("activo", true).order("existencia").limit(200),
      sb().from("cotizaciones").select("id", { count: "exact", head: true }).eq("estado", "abierta").gte("vence", new Date().toISOString().slice(0, 10)),
    ]).then(([p, pr, c]) => { setPedidos((p.data ?? []) as Pedido[]); setProds((pr.data ?? []) as Prod[]); setCot(c.count ?? 0); });
  }, [recarga]);
  if (!pedidos) return <p className="suave">Cargando…</p>;

  const hoy = new Date();
  const esteMes = (s: string) => { const d = new Date(s); return d.getMonth() === hoy.getMonth() && d.getFullYear() === hoy.getFullYear(); };
  const vendidos = pedidos.filter((p) => VENDIDO.includes(p.estado));
  const ventasMes = vendidos.filter((p) => esteMes(p.creado)).reduce((s, p) => s + Number(p.total), 0);
  const pedidosMes = pedidos.filter((p) => esteMes(p.creado) && p.estado !== "cancelado").length;
  const atender = pedidos.filter((p) => ["nuevo", "pagado", "preparando"].includes(p.estado)).length;
  const transf = pedidos.filter((p) => p.metodo === "transferencia" && p.estado === "nuevo").length;
  const facturar = pedidos.filter(porFacturar).length;
  const agotados = prods.filter((p) => p.existencia <= 0);
  const pocos = prods.filter((p) => p.existencia > 0 && p.existencia <= 2);

  const meses = Array.from({ length: 6 }, (_, i) => { const d = new Date(hoy.getFullYear(), hoy.getMonth() - 5 + i, 1); return { m: d.getMonth(), y: d.getFullYear() }; });
  const serie = meses.map(({ m, y }) => ({ nombre: MESES[m], total: vendidos.filter((p) => { const d = new Date(p.creado); return d.getMonth() === m && d.getFullYear() === y; }).reduce((s, p) => s + Number(p.total), 0) }));
  const max = Math.max(1, ...serie.map((s) => s.total));

  const tile = (titulo: string, valor: string, nota: string, alerta: boolean, onClick?: () => void) => (
    <button type="button" className={`kpi${alerta ? " alerta" : ""}`} onClick={onClick} disabled={!onClick}>
      <span className="suave">{titulo}</span><b>{valor}</b><small className="suave">{nota}</small>
    </button>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="kpis">
        {tile("Ventas del mes", rd(ventasMes), `${pedidosMes} pedido(s) este mes`, false)}
        {tile("Por atender", String(atender), "Nuevos, pagados y preparando", atender > 0, () => ir("pedidos", "abiertos"))}
        {tile("Transferencias por confirmar", String(transf), "Revisa tu banco y márcalas pagadas", transf > 0, () => ir("pedidos", "transferencias"))}
        {tile("Facturas con comprobante", String(facturar), "Pendientes de emitir", facturar > 0, () => ir("pedidos", "por_facturar"))}
        {tile("Cotizaciones abiertas", String(cot), "Esperando respuesta del cliente", false, () => ir("cotizaciones"))}
        {tile("Agotados", String(agotados.length), pocos.length ? `${pocos.length} con 1 o 2 unidades` : "Productos visibles sin existencia", agotados.length > 0, () => ir("productos"))}
      </div>
      <div className="cuenta-grid">
        <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
          <b>Ventas de los últimos 6 meses</b>
          <div className="barras" role="img" aria-label={serie.map((s) => `${s.nombre}: ${rd(s.total)}`).join(", ")}>
            {serie.map((s) => (
              <div key={s.nombre} title={rd(s.total)}>
                <small className="suave">{s.total ? rd(s.total).replace("RD$ ", "") : ""}</small>
                <span style={{ height: `${Math.max(2, (s.total / max) * 100)}%` }} />
                <small>{s.nombre}</small>
              </div>
            ))}
          </div>
          <small className="suave">Cuenta los pedidos pagados, en preparación, enviados y entregados.</small>
        </div>
        <div className="tarjeta" style={{ padding: 24, gap: 10 }}>
          <b>Inventario por reponer</b>
          {agotados.length + pocos.length === 0 && <p className="suave" style={{ margin: 0 }}>Todo con existencia.</p>}
          {[...agotados, ...pocos].slice(0, 10).map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 14 }}>
              <span>{p.nombre}</span><b style={{ color: p.existencia <= 0 ? "#FF8A80" : "#FFD76A", whiteSpace: "nowrap" }}>{p.existencia <= 0 ? "Agotado" : `Quedan ${p.existencia}`}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
