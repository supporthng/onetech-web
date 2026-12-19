"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { sb } from "@/lib/sesion";
import { foto, rd, type Categoria, type Producto } from "@/lib/tienda";

/* ---------------- Productos ---------------- */
const VACIO: Partial<Producto> = { nombre: "", slug: "", marca: "", tipo: "equipo", resumen: "", descripcion: "", especificaciones: [], incluye: [], sistema: null, precio: 0, precio_antes: null, existencia: 0, garantia: "", fotos: [], destacado: false, activo: true, orden: 0, categoria_id: null };
/** Costo de compra (tabla aparte: solo la ve el administrador). */
type Costo = { producto_id: string; costo: number; proveedor: string | null; referencia: string | null };
/** Ganancia que se suma al costo para el precio de venta. */
const MARGEN = 0.25;
const ganancia = (precio: number, costo: number) => (costo > 0 ? `${rd(precio - costo)} (${Math.round(((precio - costo) / costo) * 100)} %)` : "");
const aSlug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export default function Productos() {
  const [lista, setLista] = useState<Producto[]>([]);
  const [cats, setCats] = useState<Categoria[]>([]);
  const [costos, setCostos] = useState<Record<string, Costo>>({});
  const [edit, setEdit] = useState<Partial<Producto> | null>(null);
  const [q, setQ] = useState("");
  const cargar = useCallback(async () => {
    const [p, c, k] = await Promise.all([sb().from("productos").select("*").order("orden").order("nombre"), sb().from("categorias").select("*").order("orden"), sb().from("productos_costos").select("*")]);
    setLista((p.data ?? []) as Producto[]); setCats((c.data ?? []) as Categoria[]);
    setCostos(Object.fromEntries(((k.data ?? []) as Costo[]).map((x) => [x.producto_id, { ...x, costo: Number(x.costo) }])));
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const ver = useMemo(() => lista.filter((p) => !q || p.nombre.toLowerCase().includes(q.toLowerCase())), [lista, q]);

  if (edit) return <Editor p={edit} costo={edit.id ? costos[edit.id] : undefined} cats={cats} cerrar={() => { setEdit(null); cargar(); }} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button className="btn btn-azul" onClick={() => setEdit({ ...VACIO })}>+ Nuevo producto</button>
        <input className="buscar" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tabla-admin">
        {ver.map((p) => (
          <button key={p.id} type="button" className="fila-admin" onClick={() => setEdit(p)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.fotos[0] ? <img src={foto(p.fotos[0])!} alt="" /> : <span className="sin-foto mini" aria-hidden="true">{p.nombre.slice(0, 1)}</span>}
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b>{p.nombre}</b><small className="suave" style={{ display: "block" }}>{cats.find((c) => c.id === p.categoria_id)?.nombre ?? "Sin categoría"}{!p.activo ? " · oculto" : ""}{p.destacado ? " · destacado" : ""}</small>
              {costos[p.id] && <small className="suave" style={{ display: "block" }}>Costo {rd(costos[p.id].costo)} · gana {ganancia(Number(p.precio), costos[p.id].costo)}</small>}</span>
            <span style={{ textAlign: "right", flexShrink: 0, whiteSpace: "nowrap" }}><b>{rd(p.precio)}</b><small className={p.existencia > 0 ? "suave" : ""} style={{ display: "block", color: p.existencia > 0 ? undefined : "#FF8A80" }}>{p.existencia} en existencia</small></span>
          </button>
        ))}
        {ver.length === 0 && <p className="suave">Todavía no hay productos. Agrega el primero.</p>}
      </div>
    </div>
  );
}

function Editor({ p, costo, cats, cerrar }: { p: Partial<Producto>; costo?: Costo; cats: Categoria[]; cerrar: () => void }) {
  const [f, setF] = useState<Partial<Producto>>(p);
  const [c, setC] = useState({ costo: costo?.costo ?? 0, proveedor: costo?.proveedor ?? "", referencia: costo?.referencia ?? "" });
  const [specs, setSpecs] = useState((p.especificaciones ?? []).map(([k, v]) => `${k}: ${v}`).join("\n"));
  const [incluye, setIncluye] = useState((p.incluye ?? []).join("\n"));
  const [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  const set = <K extends keyof Producto>(k: K, v: Producto[K] | null) => setF((x) => ({ ...x, [k]: v }));

  async function subir(archivos: FileList | null) {
    if (!archivos?.length) return;
    setOcupado(true); setAviso("Subiendo fotos…");
    const nuevas: string[] = [];
    for (const a of Array.from(archivos).slice(0, 8)) {
      const ext = a.type === "image/png" ? "png" : a.type === "image/webp" ? "webp" : "jpg";
      const ruta = `${aSlug(f.nombre || "producto") || "producto"}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
      const { error } = await sb().storage.from("productos").upload(ruta, a, { contentType: a.type, upsert: false });
      if (error) { setAviso(`No se pudo subir ${a.name}: ${error.message}`); continue; }
      nuevas.push(ruta);
    }
    setF((x) => ({ ...x, fotos: [...(x.fotos ?? []), ...nuevas] }));
    setOcupado(false); setAviso(nuevas.length ? "Fotos subidas. Recuerda guardar." : aviso);
  }

  async function guardar() {
    if (!f.nombre?.trim()) return setAviso("Escribe el nombre.");
    const datos = {
      ...f, nombre: f.nombre.trim(), slug: (f.slug?.trim() || aSlug(f.nombre)), marca: f.marca?.trim() || null, resumen: f.resumen?.trim() || null,
      descripcion: f.descripcion?.trim() || null, garantia: f.garantia?.trim() || null,
      especificaciones: specs.split("\n").map((l) => l.split(/:(.*)/s).map((x) => x.trim())).filter(([k, v]) => k && v).map(([k, v]) => [k, v]),
      incluye: incluye.split("\n").map((x) => x.trim()).filter(Boolean),
      precio: Number(f.precio) || 0, precio_antes: f.precio_antes ? Number(f.precio_antes) : null, existencia: Math.max(0, Math.floor(Number(f.existencia) || 0)),
      orden: Number(f.orden) || 0, actualizado: new Date().toISOString(),
    };
    setOcupado(true);
    const { data: guardado, error } = f.id ? await sb().from("productos").update(datos).eq("id", f.id).select("id").single() : await sb().from("productos").insert(datos).select("id").single();
    if (error) { setOcupado(false); return setAviso(error.message.includes("duplicate") ? "Ya existe un producto con esa dirección (slug). Cámbiala." : error.message); }
    const id = (guardado as { id: string }).id;
    const r = Number(c.costo) > 0
      ? await sb().from("productos_costos").upsert({ producto_id: id, costo: Number(c.costo), proveedor: c.proveedor.trim() || null, referencia: c.referencia.trim() || null, actualizado: new Date().toISOString() })
      : costo ? await sb().from("productos_costos").delete().eq("producto_id", id) : { error: null };
    setOcupado(false);
    if (r.error) return setAviso(`El producto se guardó, pero el costo no: ${r.error.message}`);
    cerrar();
  }

  async function borrar() {
    if (!f.id || !confirm(`¿Borrar «${f.nombre}»? Si ya tiene pedidos, mejor ocúltalo.`)) return;
    const { error } = await sb().from("productos").delete().eq("id", f.id);
    if (error) return setAviso(error.message);
    if (f.fotos?.length) await sb().storage.from("productos").remove(f.fotos);
    cerrar();
  }

  const mover = (i: number, d: number) => setF((x) => { const a = [...(x.fotos ?? [])]; const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, fotos: a }; });

  return (
    <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <h2 className="h3" style={{ margin: 0 }}>{f.id ? "Editar producto" : "Nuevo producto"}</h2>
        <button className="btn btn-borde" onClick={cerrar}>← Volver</button>
      </div>
      <div className="datos-compra">
        <label className="campo-form">Nombre<input value={f.nombre ?? ""} onChange={(e) => set("nombre", e.target.value)} placeholder="Impresora térmica Epson TM-T20III" /></label>
        <label className="campo-form">Marca<input value={f.marca ?? ""} onChange={(e) => set("marca", e.target.value)} /></label>
        <label className="campo-form">Categoría
          <select value={f.categoria_id ?? ""} onChange={(e) => set("categoria_id", e.target.value || null)}>
            <option value="">Sin categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select></label>
        <label className="campo-form">Tipo
          <select value={f.tipo} onChange={(e) => set("tipo", e.target.value as Producto["tipo"])}>
            <option value="equipo">Equipo o accesorio</option><option value="combo">Combo (sistema + equipos)</option><option value="verificador">Verificador</option>
          </select></label>
        <label className="campo-form">Precio RD$ (con ITBIS)<input type="number" min={0} step="1" value={f.precio ?? 0} onChange={(e) => set("precio", Number(e.target.value))} /></label>
        <label className="campo-form">Costo RD$ (con ITBIS · solo lo ves tú)<input type="number" min={0} step="1" value={c.costo || ""} onChange={(e) => setC({ ...c, costo: Number(e.target.value) })} /></label>
        <div className="campo-form" style={{ justifyContent: "flex-end" }}>
          {c.costo > 0 && <small className="suave">Ganancia: {ganancia(Number(f.precio) || 0, c.costo)}</small>}
          {c.costo > 0 && <button type="button" className="btn btn-borde" onClick={() => set("precio", Math.round(c.costo * (1 + MARGEN)))}>Precio = costo + {MARGEN * 100} %</button>}
        </div>
        <label className="campo-form">Proveedor<input value={c.proveedor} onChange={(e) => setC({ ...c, proveedor: e.target.value })} placeholder="Prodacom" /></label>
        <label className="campo-form">Referencia del proveedor<input value={c.referencia} onChange={(e) => setC({ ...c, referencia: e.target.value })} placeholder="2C-POS80-01-V10" /></label>
        <label className="campo-form">Precio antes (opcional, para oferta)<input type="number" min={0} step="1" value={f.precio_antes ?? ""} onChange={(e) => set("precio_antes", e.target.value ? Number(e.target.value) : null)} /></label>
        <label className="campo-form">Existencia<input type="number" min={0} step="1" value={f.existencia ?? 0} onChange={(e) => set("existencia", Number(e.target.value))} /></label>
        <label className="campo-form">Sistema que trae instalado
          <select value={f.sistema ?? ""} onChange={(e) => set("sistema", e.target.value || null)}>
            <option value="">Ninguno</option><option value="factpos">FactPOS</option><option value="facthome">FactHome</option><option value="fumipos">FactServi</option><option value="prezcio">Prezcio</option>
          </select></label>
        <label className="campo-form" style={{ flexBasis: "100%" }}>Resumen (una línea)<input value={f.resumen ?? ""} onChange={(e) => set("resumen", e.target.value)} maxLength={180} /></label>
        <label className="campo-form" style={{ flexBasis: "100%" }}>Descripción<textarea rows={4} value={f.descripcion ?? ""} onChange={(e) => set("descripcion", e.target.value)} /></label>
        <label className="campo-form">Especificaciones (una por línea: «Dato: valor»)<textarea rows={5} value={specs} onChange={(e) => setSpecs(e.target.value)} placeholder={"Procesador: Intel Core i5\nMemoria: 8 GB"} /></label>
        <label className="campo-form">Incluye (combos; uno por línea)<textarea rows={5} value={incluye} onChange={(e) => setIncluye(e.target.value)} placeholder={"Computadora todo en uno\nImpresora térmica 80 mm\nLicencia FactPOS Básico 1 año"} /></label>
        <label className="campo-form">Garantía<input value={f.garantia ?? ""} onChange={(e) => set("garantia", e.target.value)} placeholder="1 año con el fabricante" /></label>
        <label className="campo-form">Dirección (slug)<input value={f.slug ?? ""} onChange={(e) => set("slug", aSlug(e.target.value))} placeholder={aSlug(f.nombre ?? "") || "se crea sola"} /></label>
        <label className="campo-form">Orden<input type="number" value={f.orden ?? 0} onChange={(e) => set("orden", Number(e.target.value))} /></label>
        <div className="campo-form" style={{ justifyContent: "flex-end", gap: 10 }}>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={!!f.activo} onChange={(e) => set("activo", e.target.checked)} /> Visible en la tienda</label>
          <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={!!f.destacado} onChange={(e) => set("destacado", e.target.checked)} /> Destacado</label>
        </div>
      </div>
      <div>
        <b>Fotos</b> <span className="suave" style={{ fontSize: 13 }}>(JPG, PNG o WebP, hasta 5 MB; la primera es la principal)</span>
        <div className="fotos-admin">
          {(f.fotos ?? []).map((r, i) => (
            <div key={r}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto(r)!} alt="" />
              <div><button type="button" onClick={() => mover(i, -1)} aria-label="Mover a la izquierda">←</button><button type="button" onClick={() => mover(i, 1)} aria-label="Mover a la derecha">→</button>
                <button type="button" onClick={() => setF((x) => ({ ...x, fotos: (x.fotos ?? []).filter((y) => y !== r) }))} aria-label="Quitar">✕</button></div>
            </div>
          ))}
          <label className="subir-foto">+ Agregar fotos<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => subir(e.target.files)} /></label>
        </div>
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button className="btn btn-azul" disabled={ocupado} onClick={guardar}>{ocupado ? "Guardando…" : "Guardar"}</button>
        {f.id && <button className="btn btn-borde" onClick={borrar} style={{ color: "#FF8A80" }}>Borrar</button>}
        {aviso && <span role="status" className="suave">{aviso}</span>}
      </div>
    </div>
  );
}

