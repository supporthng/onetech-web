"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import { fecha, wa, type Item } from "./comun";
import { PERIODOS, PRODUCTOS } from "@/lib/datos";
import { descargar, pdfCotizacion } from "@/lib/cotizacion-pdf";

type Cot = { id: string; numero: number; clave: string; cliente: { nombre?: string; negocio?: string; telefono?: string; correo?: string }; items: Item[]; total: number; itbis?: boolean; vence: string; estado: string; nota: string | null; pedido_id: string | null; creado: string };
type Envio = { pdf: File | null; texto: string; tel?: string };
type Prod = { id: string; nombre: string; precio: number; existencia: number };
/** Licencias de los sistemas (cada edición, nivel y forma de pago con precio), con sus funciones como detalle de la línea */
type Sistema = { clave: string; producto: string; nombre: string; precio: number; detalle: string };
const SISTEMAS: Sistema[] = PRODUCTOS.flatMap((p) =>
  (p.ediciones?.length ? p.ediciones : [null]).flatMap((e) =>
    ((e ? e.niveles : p.niveles) ?? [null]).flatMap((n) => {
      const precios = n?.precios ?? e?.precios ?? p.precios;
      const funciones = n?.funciones ?? p.incluyeTodos ?? [];
      const base = [e?.nombre ?? p.nombre, n?.nombre].filter(Boolean).join(" ");
      return PERIODOS.filter((x) => precios[x.id] != null).map((x) => ({
        clave: [p.slug, e?.id ?? "-", n?.id ?? "-", x.id].join(":"), producto: p.nombre,
        nombre: `Licencia ${base} · ${x.id === "unico" ? "pago único" : x.nombre.toLowerCase()}`, precio: precios[x.id] as number,
        detalle: [n?.incluye, funciones.join(" · ")].filter(Boolean).join("\n"),
      }));
    })));
const INSTALACION: Item = {
  producto_id: null, nombre: "Labor de instalación y configuración", precio: 0, cantidad: 1,
  detalle: "Instalación del sistema en el servidor y las cajas · Configuración de la empresa, sucursales, impuestos y comprobantes e-CF · Usuarios y permisos · Conexión de impresoras, lectores y gavetas · Pruebas de funcionamiento",
};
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

  const [pendiente, setPendiente] = useState<Envio | null>(null);
  const [mensaje, setMensaje] = useState<{ texto: string; tel?: string } | null>(null);
  async function mandar({ pdf, texto, tel }: Envio): Promise<boolean> {
    if (pdf && navigator.canShare?.({ files: [pdf] })) {
      // WhatsApp suele descartar el texto cuando se comparte un archivo: el mensaje se copia y luego se manda aparte
      navigator.clipboard?.writeText(texto).catch(() => {});
      try { await navigator.share({ files: [pdf], text: texto, title: pdf.name }); setMensaje({ texto, tel }); setAviso(""); return true; }
      catch (e) { const n = (e as Error).name; if (n === "AbortError") { setAviso(""); return true; } if (n === "NotAllowedError") return false; }
    }
    const w = window.open(wa(tel, texto) ?? `https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    if (!w && !pdf) return false;
    if (pdf) descargar(pdf);
    setAviso(pdf ? `PDF descargado (${pdf.name}): adjúntalo en el chat de WhatsApp que se abrió.` : "No se pudo crear el PDF; se envió solo el enlace.");
    return true;
  }
  async function enviar(medio: "wa" | "copiar") {
    const q = soloLectura ? (f as Cot) : await guardar(); if (!q) return;
    const texto = `Hola ${q.cliente.nombre}, le comparto la cotización #${q.numero} de Onetech por ${rd(q.total)}. Puede verla, aceptarla y pagarla aquí: ${enlaceDe(q)}`;
    if (medio === "copiar") navigator.clipboard?.writeText(enlaceDe(q)).then(() => setAviso("Enlace copiado."));
    else {
      // WhatsApp no recibe adjuntos por enlace: con el menú «Compartir» del equipo (celular, o Windows con WhatsApp
      // instalado) va el PDF junto al mensaje; si no se puede, se descarga el PDF y se abre el chat para adjuntarlo.
      setAviso("Preparando el PDF…");
      let pdf: File | null = null;
      try { pdf = await pdfCotizacion(q.id, q.clave, q.numero); } catch { /* se envía solo el enlace */ }
      const envio = { pdf, texto, tel: q.cliente.telefono };
      // El navegador solo deja compartir o abrir ventanas justo después de un toque: si el PDF tardó, se pide otro toque
      if (!(await mandar(envio))) { setPendiente(envio); setAviso(""); }
    }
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
            <select className="select-admin" value="" onChange={(e) => { const x = SISTEMAS.find((y) => y.clave === e.target.value); if (x) setItems([...items, { producto_id: null, nombre: x.nombre, precio: x.precio, cantidad: 1, detalle: x.detalle }]); }}>
              <option value="">+ Agregar sistema (licencia)…</option>
              {[...new Set(SISTEMAS.map((x) => x.producto))].map((pr) => (
                <optgroup key={pr} label={pr}>{SISTEMAS.filter((x) => x.producto === pr).map((x) => <option key={x.clave} value={x.clave}>{x.nombre.replace(/^Licencia /, "")} · {rd(x.precio)}</option>)}</optgroup>
              ))}
            </select>
            <button type="button" className="btn btn-borde" onClick={() => setItems([...items, { ...INSTALACION }])}>+ Instalación y configuración</button>
            <button type="button" className="btn btn-borde" onClick={() => setItems([...items, { producto_id: null, nombre: "", precio: 0, cantidad: 1 }])}>+ Línea libre</button>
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
      {mensaje && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12, borderRadius: 12, border: "1px solid #25D366" }}>
          <span>PDF enviado. Ahora manda el mensaje con el enlace (también quedó copiado para pegarlo).</span>
          <button className="btn btn-azul" onClick={() => { window.open(wa(mensaje.tel, mensaje.texto) ?? `https://wa.me/?text=${encodeURIComponent(mensaje.texto)}`, "_blank", "noopener"); setMensaje(null); }}>Enviar el mensaje</button>
          <button className="btn btn-borde" onClick={() => setMensaje(null)}>Cerrar</button>
        </div>
      )}
      {pendiente && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", padding: 12, borderRadius: 12, border: "1px solid #25D366" }}>
          <span>El PDF está listo.</span>
          <button className="btn btn-azul" onClick={async () => { const e = pendiente; setPendiente(null); await mandar(e); }}>Enviar PDF por WhatsApp</button>
          <button className="btn btn-borde" onClick={() => setPendiente(null)}>Cancelar</button>
        </div>
      )}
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
