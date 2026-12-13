"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { sb } from "@/lib/sesion";

type Q = { numero: number; cliente: { nombre?: string; negocio?: string; telefono?: string }; items: { nombre: string; precio: number; cantidad: number; detalle?: string }[]; total: number; itbis?: boolean; vence: string; nota: string | null; creado: string };
const fecha = (s: string) => new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("es-DO", { day: "numeric", month: "short", year: "numeric" });
const n2 = (v: number) => Number(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Cotización en el modelo B (claro), tamaño carta, lista para imprimir o guardar como PDF. */
export default function CotizacionImprimir() {
  const q = useSearchParams();
  const id = q.get("id") ?? "", clave = q.get("clave") ?? "";
  const [c, setC] = useState<Q | null | undefined>(undefined);

  useEffect(() => {
    sb().rpc("tienda_ver_cotizacion", { p_id: id, p_clave: clave }).then(({ data }) => setC((data as Q) ?? null));
  }, [id, clave]);
  useEffect(() => { if (c && q.has("auto")) setTimeout(() => window.print(), 600); }, [c, q]);

  if (c === undefined) return <p style={{ padding: 40 }}>Cargando la cotización…</p>;
  if (!c) return <p style={{ padding: 40 }}>No encontramos esa cotización.</p>;
  const cliente = c.cliente.negocio || c.cliente.nombre || "Cliente";
  const atencion = c.cliente.negocio ? c.cliente.nombre : "";

  return (
    <div className="cot-fondo">
      <div className="cot-barra no-imprimir">
        <button type="button" className="btn btn-azul" onClick={() => window.print()}>Imprimir o guardar PDF</button>
        <span>En «Destino», elige «Guardar como PDF». Papel: Carta.</span>
      </div>
      <article className="hoja">
        <header className="cot-cab">
          <div>
            <div className="cot-logo">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo.svg" alt="Onetech" />
            </div>
            <p className="cot-dir">Av. Abraham Lincoln 1069, Santo Domingo<br />809-723-0340 · ventas@onetechrd.com</p>
          </div>
          <div className="cot-num"><span>Cotización</span><h1>No. {c.numero}</h1></div>
        </header>

        <div className="cot-meta">
          <div><span>Cliente</span><b>{cliente}</b></div>
          <div><span>Atención</span><b>{atencion || "—"}</b></div>
          <div><span>Fecha</span><b>{fecha(c.creado)}</b></div>
          <div><span>Válida hasta</span><b>{fecha(c.vence)}</b></div>
        </div>

        <table className="cot-tabla">
          <thead><tr><th>Descripción</th><th>Cant.</th><th>Precio RD$</th><th>Total RD$</th></tr></thead>
          <tbody>
            {c.items.map((i, k) => (
              <tr key={k}><td>{i.nombre}{i.detalle && <div className="cot-detalle">{i.detalle}</div>}</td><td>{i.cantidad}</td><td>{n2(i.precio)}</td><td><b>{n2(i.precio * i.cantidad)}</b></td></tr>
            ))}
          </tbody>
        </table>

        {c.itbis && (() => { const sub = c.items.reduce((s, i) => s + i.precio * i.cantidad, 0); return (
          <div className="cot-sub"><div><span>Subtotal</span><span>{n2(sub)}</span></div><div><span>ITBIS 18%</span><span>{n2(c.total - sub)}</span></div></div>); })()}
        <div className="cot-total"><div><span>Total RD$</span><b>{n2(c.total)}</b></div></div>

        <div className="cot-pie">
          {c.nota ? <div className="cot-cond"><b>Condiciones</b><ul>{c.nota.split(/\n+/).map((x) => x.trim()).filter(Boolean).map((x, k) => <li key={k}>{x}</li>)}</ul></div> : <div />}
          <div className="cot-firmas"><div>Onetech · Onessis De Leon</div><div>Aceptado por el cliente · Fecha</div></div>
        </div>
        <footer className="cot-final"><span>Onessis Technology Group · onetechrd.com</span><span>Ingeniería para negocios que crecen</span></footer>
      </article>
    </div>
  );
}
