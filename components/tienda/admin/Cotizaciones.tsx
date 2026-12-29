"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import { fecha, wa, type Item } from "./comun";
import { PERIODOS, PRODUCTOS, tarifa, type Periodo } from "@/lib/datos";
import { desglose } from "@/lib/desglose";

type Cot = { id: string; numero: number; clave: string; cliente: { nombre?: string; negocio?: string; telefono?: string; correo?: string }; items: Item[]; total: number; itbis?: boolean; vence: string; estado: string; nota: string | null; pedido_id: string | null; creado: string };
type Prod = { id: string; nombre: string; precio: number; existencia: number };
const en15 = () => { const d = new Date(); d.setDate(d.getDate() + 15); return d.toISOString().slice(0, 10); };
const enlaceDe = (c: Cot) => `${location.origin}/tienda/cotizacion?id=${c.id}&clave=${c.clave}`;

export default function Cotizaciones() {
  const [lista, setLista] = useState<Cot[]>([]);
  const [edit, setEdit] = useState<Partial<Cot> | null>(null);
  const cargar = useCallback(async () => {
    const { data } = await sb().from("cotizaciones").select("*").order("creado", { ascending: false }).limit(200);
    setLista((data ?? []) as Cot[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  if (edit) return <Editor c={edit} cerrar={() => { setEdit(null); cargar(); }} />;
  const hoy = new Date().toISOString().slice(0, 10);
  const estado = (c: Cot) => (c.estado === "abierta" && c.vence < hoy ? "vencida" : c.estado);
  const NOMBRE: Record<string, string> = { abierta: "Abierta", aceptada: "Aceptada", anulada: "Anulada", vencida: "Vencida" };
  const CLASE: Record<string, string> = { abierta: "e-nuevo", aceptada: "e-pagado", anulada: "e-cancelado", vencida: "e-preparando" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button className="btn btn-azul" onClick={() => setEdit({ cliente: {}, items: [], vence: en15(), nota: "" })}>+ Nueva cotización</button>
        <span className="suave" style={{ fontSize: 14 }}>El cliente recibe un enlace, la acepta y paga con los precios cotizados.</span>
      </div>
      {lista.length === 0 && <p className="suave">Todavía no hay cotizaciones.</p>}
      <div className="tabla-admin">
        {lista.map((c) => (
          <button key={c.id} type="button" className="fila-admin" onClick={() => setEdit(c)}>
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b>#{c.numero} · {c.cliente.nombre || "Sin nombre"}</b>
              <small className="suave" style={{ display: "block" }}>{fecha(c.creado)} · vence {fecha(c.vence + "T12:00:00")} · {c.items.length} línea(s)</small></span>
            <span style={{ textAlign: "right" }}><b>{rd(c.total)}</b><small className={`estado ${CLASE[estado(c)]}`} style={{ display: "block", margin: "4px 0 0" }}>{NOMBRE[estado(c)]}</small></span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Editor({ c, cerrar }: { c: Partial<Cot>; cerrar: () => void }) {
  const [f, setF] = useState<Partial<Cot>>(c);
  const [prods, setProds] = useState<Prod[]>([]);
  const [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => { sb().from("productos").select("id,nombre,precio,existencia").order("nombre").then(({ data }) => setProds((data ?? []) as Prod[])); }, []);
  const soloLectura = !!f.id && f.estado !== "abierta";
  const items = f.items ?? [];
  const setItems = (x: Item[]) => setF({ ...f, items: x });
  const cli = (k: keyof NonNullable<Cot["cliente"]>, v: string) => setF({ ...f, cliente: { ...f.cliente, [k]: v } });
  const subtotal = items.reduce((s, i) => s + (Number(i.precio) || 0) * (Number(i.cantidad) || 0), 0);
  // ITBIS opcional: por defecto no se menciona; si se marca, se suma el 18% aparte (igual que calcula la base)
  const itbis = f.itbis ? Math.round(subtotal * 1.18) - subtotal : 0;
  const total = subtotal + itbis;

  async function guardar(): Promise<Cot | null> {
    if (!f.cliente?.nombre?.trim()) { setAviso("Escribe el nombre del cliente."); return null; }
    const lineas = items.filter((i) => i.nombre.trim() && i.cantidad > 0).map((i) => ({ ...i, nombre: i.nombre.trim(), detalle: i.detalle?.trim() || undefined, precio: Number(i.precio) || 0, cantidad: Math.max(1, Math.floor(Number(i.cantidad))) }));
    if (!lineas.length) { setAviso("Agrega al menos una línea."); return null; }
    setOcupado(true);
    const datos = { cliente: f.cliente, items: lineas, vence: f.vence, nota: f.nota?.trim() || null, itbis: !!f.itbis };
    const r = f.id ? await sb().from("cotizaciones").update(datos).eq("id", f.id).select().single() : await sb().from("cotizaciones").insert(datos).select().single();
    setOcupado(false);
    if (r.error) { setAviso(r.error.message); return null; }
    setF(r.data as Cot); setAviso("Cotización guardada.");
    return r.data as Cot;
  }

  async function enviar(medio: "wa" | "copiar") {
    const q = soloLectura ? (f as Cot) : await guardar(); if (!q) return;
    const texto = `Hola ${q.cliente.nombre}, le comparto la cotización #${q.numero} de Onetech por ${rd(q.total)}. Puede verla, aceptarla y pagarla aquí: ${enlaceDe(q)}`;
    if (medio === "copiar") navigator.clipboard?.writeText(enlaceDe(q)).then(() => setAviso("Enlace copiado."));
    else { const w = wa(q.cliente.telefono, texto) ?? `https://wa.me/?text=${encodeURIComponent(texto)}`; window.open(w, "_blank", "noopener"); }
  }

  return (
    <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <h2 className="h3" style={{ margin: 0 }}>{f.id ? `Cotización #${f.numero}` : "Nueva cotización"}{soloLectura ? ` · ${f.estado}` : ""}</h2>
        <button className="btn btn-borde" onClick={cerrar}>← Volver</button>
      </div>
      <fieldset disabled={soloLectura} style={{ border: 0, padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="datos-compra">
          <label className="campo-form">Cliente<input value={f.cliente?.nombre ?? ""} onChange={(e) => cli("nombre", e.target.value)} placeholder="Nombre o contacto" /></label>
          <label className="campo-form">Empresa<input value={f.cliente?.negocio ?? ""} onChange={(e) => cli("negocio", e.target.value)} /></label>
          <label className="campo-form">Teléfono o WhatsApp<input type="tel" value={f.cliente?.telefono ?? ""} onChange={(e) => cli("telefono", e.target.value)} placeholder="809 000 0000" /></label>
          <label className="campo-form">Correo<input type="email" value={f.cliente?.correo ?? ""} onChange={(e) => cli("correo", e.target.value)} /></label>
          <label className="campo-form">Válida hasta<input type="date" value={f.vence ?? ""} onChange={(e) => setF({ ...f, vence: e.target.value })} /></label>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b>Líneas</b>
          {items.map((i, k) => (
            <div key={k} className="linea-cot">
              <input aria-label="Descripción" value={i.nombre} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, nombre: e.target.value } : x)))} />
              <input aria-label="Cantidad" type="number" min={1} value={i.cantidad} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, cantidad: Number(e.target.value) } : x)))} />
              <input aria-label="Precio RD$" type="number" min={0} value={i.precio} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, precio: Number(e.target.value) } : x)))} />
              <b>{rd((Number(i.precio) || 0) * (Number(i.cantidad) || 0))}</b>
              <button type="button" className="btn btn-borde" aria-label="Quitar línea" onClick={() => setItems(items.filter((_, j) => j !== k))}>✕</button>
              <textarea aria-label="Detalle o características (opcional)" rows={2} style={{ gridColumn: "1 / -1" }} placeholder="Detalle o características de esta línea (opcional): sale en letra pequeña debajo de la descripción" value={i.detalle ?? ""} onChange={(e) => setItems(items.map((x, j) => (j === k ? { ...x, detalle: e.target.value } : x)))} />
            </div>
          ))}
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <select className="select-admin" value="" onChange={(e) => { const p = prods.find((x) => x.id === e.target.value); if (p) setItems([...items, { producto_id: p.id, nombre: p.nombre, precio: Number(p.precio), cantidad: 1 }]); }}>
              <option value="">+ Agregar producto de la tienda…</option>
              {prods.map((p) => <option key={p.id} value={p.id}>{p.nombre} · {rd(p.precio)} · {p.existencia} disp.</option>)}
            </select>
            <button type="button" className="btn btn-borde" onClick={() => setItems([...items, { producto_id: null, nombre: "", precio: 0, cantidad: 1 }])}>+ Línea libre (servicio, instalación…)</button>
            <button type="button" className="btn btn-borde" onClick={() => setItems([...items, { producto_id: null, nombre: "Mano de obra: instalación y configuración", detalle: "Instalación del sistema, configuración inicial (empresa, usuarios, productos, impresoras y comprobantes) y capacitación básica del personal.", precio: 0, cantidad: 1 }])}>+ Labor de instalación y configuración</button>
            <SelectorSistema agregar={(x) => setItems([...items, ...x])} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
              <input type="checkbox" checked={!!f.itbis} onChange={(e) => setF({ ...f, itbis: e.target.checked })} /> Agregar ITBIS (18%) aparte
            </label>
            {f.itbis && <span className="suave" style={{ fontSize: 14 }}>Subtotal {rd(subtotal)} · ITBIS 18% {rd(itbis)}</span>}
            <div style={{ display: "flex", gap: 10, fontSize: 18 }}>Total <b style={{ fontFamily: "var(--sora)" }}>{rd(total)}</b></div>
          </div>
        </div>
        <label className="campo-form">Condiciones (opcional, una por línea)<textarea rows={4} value={f.nota ?? ""} onChange={(e) => setF({ ...f, nota: e.target.value })} placeholder={"Garantía de los equipos\nTiempo de instalación\nForma de pago…"} /></label>
      </fieldset>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {!soloLectura && <button className="btn btn-azul" disabled={ocupado} onClick={guardar}>{ocupado ? "Guardando…" : "Guardar"}</button>}
        {f.estado !== "anulada" && <button className="btn btn-borde" onClick={() => enviar("wa")}>Enviar por WhatsApp</button>}
        {f.estado !== "anulada" && <button className="btn btn-borde" onClick={() => enviar("copiar")}>Copiar enlace</button>}
        {f.id && f.clave && <a className="btn btn-borde" target="_blank" rel="noreferrer" href={`/tienda/cotizacion/imprimir?id=${f.id}&clave=${f.clave}&auto=1`}>Imprimir / PDF</a>}
        {f.id && f.estado === "abierta" && <button className="btn btn-borde" style={{ color: "#FF8A80" }} onClick={async () => {
          if (!confirm("¿Anular esta cotización? El enlace dejará de funcionar.")) return;
          const { error } = await sb().from("cotizaciones").update({ estado: "anulada" }).eq("id", f.id!);
          if (error) setAviso(error.message); else cerrar();
        }}>Anular</button>}
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>
      {f.estado === "aceptada" && <p className="suave" style={{ margin: 0 }}>El cliente aceptó esta cotización y se creó su pedido. Búscalo en Pedidos.</p>}
    </div>
  );
}

/** Agrega un sistema (FactPOS, FactHome, FactServi, Prezcio) a la cotización con los precios del catálogo y su desglose. */
function SelectorSistema({ agregar }: { agregar: (x: Item[]) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [slug, setSlug] = useState(PRODUCTOS[0].slug);
  const p = PRODUCTOS.find((x) => x.slug === slug)!;
  const [edicion, setEdicion] = useState<string>("");
  const [nivel, setNivel] = useState<string>("");
  const [periodo, setPeriodo] = useState<Periodo>("anual");
  const [sucursales, setSucursales] = useState(1), [licencias, setLicencias] = useState(1);
  const ed = p.ediciones?.find((e) => e.id === edicion) ? edicion : (p.ediciones?.[0]?.id ?? "");
  const t = tarifa(p, ed, nivel);
  const niv = t.nivel?.id ?? "";
  const periodos = PERIODOS.filter((x) => t.precios[x.id] != null);
  const per = periodos.some((x) => x.id === periodo) ? periodo : (periodos[0]?.id ?? "anual");
  const d = desglose(slug, ed || null, niv || null, per, sucursales, {}, licencias, false);
  if (!abierto) return <button type="button" className="btn btn-borde" onClick={() => setAbierto(true)}>+ Agregar sistema (FactPOS, FactHome…)</button>;
  return (
    <div className="tarjeta" style={{ padding: 14, gap: 10, flexBasis: "100%" }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label className="campo-form">Sistema<select className="select-admin" value={slug} onChange={(e) => { setSlug(e.target.value as typeof slug); setEdicion(""); setNivel(""); }}>
          {PRODUCTOS.map((x) => <option key={x.slug} value={x.slug}>{x.nombre}</option>)}</select></label>
        {p.ediciones && <label className="campo-form">Edición<select className="select-admin" value={ed} onChange={(e) => { setEdicion(e.target.value); setNivel(""); }}>
          {p.ediciones.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}</select></label>}
        {t.niveles && <label className="campo-form">Nivel<select className="select-admin" value={niv} onChange={(e) => setNivel(e.target.value)}>
          {t.niveles.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}</select></label>}
        <label className="campo-form">Pago<select className="select-admin" value={per} onChange={(e) => setPeriodo(e.target.value as Periodo)}>
          {periodos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
        {!p.porNegocio && <label className="campo-form">Sucursales<input type="number" min={1} max={50} value={sucursales} onChange={(e) => setSucursales(Math.max(1, Number(e.target.value) || 1))} /></label>}
        <label className="campo-form">Licencias<input type="number" min={1} max={20} value={licencias} onChange={(e) => setLicencias(Math.max(1, Number(e.target.value) || 1))} /></label>
      </div>
      {d ? <span className="suave" style={{ fontSize: 14 }}>{d.plan} · {d.periodo}: <b>{rd(d.subtotal)}</b> sin ITBIS</span> : <span className="suave">Esa combinación no tiene precio.</span>}
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" className="btn btn-azul" disabled={!d} onClick={() => {
          if (!d) return;
          agregar(d.lineas.map((l) => ({ producto_id: null, nombre: `${l.concepto}`, detalle: l.detalle, precio: l.monto, cantidad: 1 })));
          setAbierto(false);
        }}>Agregar a la cotización</button>
        <button type="button" className="btn btn-borde" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </div>
  );
}
