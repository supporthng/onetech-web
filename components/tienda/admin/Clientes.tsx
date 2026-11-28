"use client";

import { useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import { fecha, wa } from "./comun";
import Pedidos from "./Pedidos";

type Cliente = { id: string; correo: string; nombre: string; negocio: string | null; telefono: string; ciudad: string | null; rnc: string | null; razon_social: string | null; creado: string; pedidos: number; comprado: number; ultimo: string | null };

export default function Clientes() {
  const [lista, setLista] = useState<Cliente[] | null>(null);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Cliente | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { sb().rpc("tienda_clientes").then(({ data, error }) => { if (error) setError(error.message); setLista((data ?? []) as Cliente[]); }); }, []);
  if (!lista) return <p className="suave">Cargando…</p>;

  if (sel) {
    const enlace = wa(sel.telefono, `Hola ${sel.nombre}, le escribimos de Onetech.`);
    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <button className="btn btn-borde" style={{ alignSelf: "flex-start" }} onClick={() => setSel(null)}>← Clientes</button>
        <div className="tarjeta" style={{ padding: 24, gap: 8 }}>
          <b style={{ fontSize: 20 }}>{sel.nombre || sel.correo}</b>
          <span className="suave">{[sel.negocio, sel.correo, sel.telefono, sel.ciudad].filter(Boolean).join(" · ")}</span>
          {sel.rnc && <span className="suave">RNC/cédula {sel.rnc}{sel.razon_social ? ` · ${sel.razon_social}` : ""}</span>}
          <span>Cliente desde {fecha(sel.creado)} · <b>{sel.pedidos}</b> pedido(s) · <b>{rd(Number(sel.comprado))}</b> comprado</span>
          {enlace && <a className="btn btn-borde" style={{ alignSelf: "flex-start" }} target="_blank" rel="noopener" href={enlace}>WhatsApp</a>}
        </div>
        <b>Historial de pedidos</b>
        <Pedidos clienteId={sel.id} />
      </div>
    );
  }

  const t = q.trim().toLowerCase();
  const ver = lista.filter((c) => !t || [c.nombre, c.negocio, c.correo, c.telefono, c.rnc].some((x) => (x ?? "").toLowerCase().includes(t)));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <input className="buscar" placeholder="Buscar nombre, correo, teléfono o RNC" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="suave">{lista.length} cuenta(s)</span>
      </div>
      {error && <p role="alert" style={{ color: "#FF8A80" }}>{error}</p>}
      {ver.length === 0 && <p className="suave">Todavía no hay clientes con cuenta.</p>}
      <div className="tabla-admin">
        {ver.map((c) => (
          <button key={c.id} type="button" className="fila-admin" onClick={() => setSel(c)}>
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b>{c.nombre || c.correo}</b>
              <small className="suave" style={{ display: "block" }}>{[c.negocio, c.telefono, c.correo].filter(Boolean).join(" · ")}</small></span>
            <span style={{ textAlign: "right" }}><b>{rd(Number(c.comprado))}</b>
              <small className="suave" style={{ display: "block" }}>{c.pedidos} pedido(s){c.ultimo ? ` · último ${fecha(c.ultimo)}` : ""}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}
