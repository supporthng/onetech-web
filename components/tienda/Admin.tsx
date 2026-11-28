"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { sb, useSesion } from "@/lib/sesion";
import { foto, rd, type Ajustes, type Categoria, type Producto } from "@/lib/tienda";

type Pedido = { id: string; numero: number; cliente: Record<string, string> & { comprobante?: boolean }; items: { nombre: string; precio: number; cantidad: number }[]; total: number; metodo: string; estado: string; nota_cliente: string | null; nota_interna: string | null; creado: string; pagado_usd: number | null };
const ESTADOS = ["nuevo", "pagado", "preparando", "enviado", "entregado", "cancelado"];
const NOMBRE_ESTADO: Record<string, string> = { nuevo: "Nuevo", pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };
const METODO: Record<string, string> = { paypal: "PayPal", transferencia: "Transferencia", contra_entrega: "Contra entrega" };


export default function Admin() {
  const sesion = useSesion();
  const [esAdmin, setEsAdmin] = useState<boolean | null>(null);
  const [cambiar, setCambiar] = useState<boolean | null>(null);
  useEffect(() => {
    if (!sesion) return;
    sb().rpc("es_admin").then(({ data }) => setEsAdmin(!!data));
    // se lee el usuario del servidor: la sesión guardada en el navegador puede estar vieja
    sb().auth.getUser().then(({ data }) => setCambiar(!!data.user?.user_metadata?.cambiar_clave));
  }, [sesion]);

  if (sesion === undefined) return <p className="suave">Cargando…</p>;
  if (!sesion) return <Entrar />;
  if (esAdmin === null || cambiar === null) return <p className="suave">Cargando…</p>;
  if (!esAdmin) return <div className="tarjeta" style={{ padding: 24, maxWidth: 460 }}><p style={{ margin: 0 }}>Esta cuenta no es administradora de la tienda.</p><button className="btn btn-borde" onClick={() => sb().auth.signOut()}>Salir</button></div>;
  if (cambiar) return <CambiarClave listo={() => setCambiar(false)} />;
  return <Panel correo={sesion.user.email ?? ""} />;
}

function CambiarClave({ listo }: { listo: () => void }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const ok = a.length >= 8 && a === b;
  return (
    <form className="tarjeta" style={{ padding: 28, maxWidth: 440, gap: 14 }} onSubmit={async (e) => {
      e.preventDefault(); if (!ok) return; setOcupado(true); setError("");
      const { error } = await sb().auth.updateUser({ password: a, data: { cambiar_clave: false } });
      setOcupado(false);
      if (!error) return listo();
      if (error) setError(error.message.includes("different") ? "La contraseña nueva debe ser distinta a la temporal." : error.message);
    }}>
      <p className="ceja">Primer acceso</p>
      <h1 className="h3" style={{ margin: 0 }}>Crea tu contraseña</h1>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>Estás usando una contraseña temporal. Pon una nueva para entrar al panel.</p>
      <label className="campo-form">Contraseña nueva (mínimo 8 caracteres)<input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} required /></label>
      {a && a.length < 8 && <p style={{ margin: 0, color: "#FFD76A", fontSize: 14 }}>Le faltan {8 - a.length} caracter(es).</p>}
      <label className="campo-form">Repítela<input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required /></label>
      {b && a !== b && <p style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>Las dos contraseñas no coinciden.</p>}
      {ok && <p style={{ margin: 0, color: "#7ee2a8", fontSize: 14 }}>✓ Lista para guardar.</p>}
      <button className="btn btn-azul" disabled={!ok || ocupado}>{ocupado ? "Guardando…" : "Guardar y entrar"}</button>
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
    </form>
  );
}

function Entrar() {
  const [correo, setCorreo] = useState(""), [clave, setClave] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  return (
    <form className="tarjeta" style={{ padding: 28, maxWidth: 420, gap: 14 }} onSubmit={async (e) => {
      e.preventDefault(); setOcupado(true); setError("");
      const { error } = await sb().auth.signInWithPassword({ email: correo.trim(), password: clave });
      setOcupado(false); if (error) setError("Correo o contraseña incorrectos.");
    }}>
      <p className="ceja">Tienda Onetech</p>
      <h1 className="h3" style={{ margin: 0 }}>Administración</h1>
      <label className="campo-form">Correo<input type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} required /></label>
      <label className="campo-form">Contraseña<input type="password" autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required /></label>
      <button className="btn btn-azul" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
    </form>
  );
}

function Panel({ correo }: { correo: string }) {
  const [vista, setVista] = useState<"pedidos" | "productos" | "ajustes">("pedidos");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
        <div><p className="ceja">Tienda Onetech</p><h1 className="h2" style={{ margin: "6px 0 0" }}>Administración</h1></div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <Interruptor />
          <span className="suave" style={{ fontSize: 14 }}>{correo}</span>
          <button className="btn btn-borde" onClick={() => sb().auth.signOut()}>Salir</button>
        </div>
      </div>
      <div className="seg" role="tablist">
        {(["pedidos", "productos", "ajustes"] as const).map((v) => <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)}>{v === "pedidos" ? "Pedidos" : v === "productos" ? "Productos" : "Ajustes"}</button>)}
      </div>
      {vista === "pedidos" && <Pedidos />}
      {vista === "productos" && <Productos />}
      {vista === "ajustes" && <AjustesTienda />}
    </div>
  );
}

/* ---------------- Interruptor ---------------- */
function Interruptor() {
  const [abierta, setAbierta] = useState<boolean | null>(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { sb().from("tienda_ajustes").select("abierta").eq("id", 1).maybeSingle().then(({ data }) => setAbierta(data?.abierta ?? true)); }, []);
  if (abierta === null) return null;
  return (
    <button type="button" role="switch" aria-checked={abierta} disabled={ocupado} className={`interruptor${abierta ? " on" : ""}`}
      onClick={async () => {
        if (abierta && !confirm("¿Cerrar la tienda? Nadie podrá ver productos ni hacer pedidos hasta que la abras.")) return;
        setOcupado(true);
        const { error } = await sb().from("tienda_ajustes").update({ abierta: !abierta }).eq("id", 1);
        setOcupado(false);
        if (error) alert(error.message); else setAbierta(!abierta);
      }}>
      <span className="perilla" aria-hidden="true" />
      {abierta ? "Tienda abierta" : "Tienda cerrada"}
    </button>
  );
}

/* ---------------- Pedidos ---------------- */
function Pedidos() {
  const [lista, setLista] = useState<Pedido[]>([]);
  const [filtro, setFiltro] = useState("abiertos");
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(async () => {
    const { data } = await sb().from("pedidos").select("*").order("creado", { ascending: false }).limit(200);
    setLista((data ?? []) as Pedido[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const ver = lista.filter((p) => filtro === "todos" || (filtro === "abiertos" ? !["entregado", "cancelado"].includes(p.estado) : p.estado === filtro));
  async function estado(p: Pedido, e: string) {
    if (e === "cancelado" && !confirm(`¿Cancelar el pedido #${p.numero}? Las existencias vuelven al inventario.`)) return;
    const { error } = await sb().rpc("tienda_cambiar_estado", { p_id: p.id, p_estado: e });
    setAviso(error ? error.message : `Pedido #${p.numero}: ${NOMBRE_ESTADO[e]}.`); cargar();
  }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value)} className="select-admin">
          <option value="abiertos">Abiertos</option><option value="todos">Todos</option>
          {ESTADOS.map((e) => <option key={e} value={e}>{NOMBRE_ESTADO[e]}</option>)}
        </select>
        <button className="btn btn-borde" onClick={cargar}>Actualizar</button>
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>
      {ver.length === 0 && <p className="suave">No hay pedidos aquí.</p>}
      {ver.map((p) => {
        const tel = (p.cliente.telefono ?? "").replace(/\D/g, "");
        return (
          <article key={p.id} className="tarjeta pedido-admin">
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 10 }}>
              <div><b>#{p.numero} · {rd(p.total)}</b> <span className={`estado e-${p.estado}`}>{NOMBRE_ESTADO[p.estado]}</span>
                <span className="suave" style={{ display: "block", fontSize: 13 }}>{new Date(p.creado).toLocaleString("es-DO")} · {METODO[p.metodo]}{p.pagado_usd ? ` · US$ ${p.pagado_usd}` : ""}</span></div>
              <select value={p.estado} onChange={(e) => estado(p, e.target.value)} className="select-admin" aria-label="Estado">
                {ESTADOS.map((e) => <option key={e} value={e}>{NOMBRE_ESTADO[e]}</option>)}
              </select>
            </div>
            <div className="pedido-cols">
              <div>{p.items.map((i, k) => <div key={k} style={{ fontSize: 14 }}>{i.cantidad} × {i.nombre} <span className="suave">({rd(i.precio)})</span></div>)}</div>
              <div style={{ fontSize: 14 }}>
                <b>{p.cliente.nombre}</b>{p.cliente.negocio ? ` · ${p.cliente.negocio}` : ""}<br />
                {p.cliente.telefono} · {p.cliente.correo}<br />
                {p.cliente.direccion}{p.cliente.ciudad ? `, ${p.cliente.ciudad}` : ""}{p.cliente.comprobante ? <><br /><span className="estado e-preparando" style={{ margin: "6px 0" }}>Factura con comprobante fiscal</span><br />RNC/cédula {p.cliente.rnc} · {p.cliente.razon_social}</> : null}
                {p.nota_cliente && <><br /><i>«{p.nota_cliente}»</i></>}
              </div>
            </div>
            {tel && <a className="btn btn-borde" style={{ alignSelf: "flex-start" }} target="_blank" rel="noopener" href={`https://wa.me/${tel.length === 10 ? "1" + tel : tel}?text=${encodeURIComponent(`Hola ${p.cliente.nombre}, le escribimos de Onetech por su pedido #${p.numero}.`)}`}>WhatsApp al cliente</a>}
          </article>
        );
      })}
    </div>
  );
}

/* ---------------- Productos ---------------- */
const VACIO: Partial<Producto> = { nombre: "", slug: "", marca: "", tipo: "equipo", resumen: "", descripcion: "", especificaciones: [], incluye: [], sistema: null, precio: 0, precio_antes: null, existencia: 0, garantia: "", fotos: [], destacado: false, activo: true, orden: 0, categoria_id: null };
const aSlug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

function Productos() {
  const [lista, setLista] = useState<Producto[]>([]);
  const [cats, setCats] = useState<Categoria[]>([]);
  const [edit, setEdit] = useState<Partial<Producto> | null>(null);
  const [q, setQ] = useState("");
  const cargar = useCallback(async () => {
    const [p, c] = await Promise.all([sb().from("productos").select("*").order("orden").order("nombre"), sb().from("categorias").select("*").order("orden")]);
    setLista((p.data ?? []) as Producto[]); setCats((c.data ?? []) as Categoria[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const ver = useMemo(() => lista.filter((p) => !q || p.nombre.toLowerCase().includes(q.toLowerCase())), [lista, q]);

  if (edit) return <Editor p={edit} cats={cats} cerrar={() => { setEdit(null); cargar(); }} />;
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
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b>{p.nombre}</b><small className="suave" style={{ display: "block" }}>{cats.find((c) => c.id === p.categoria_id)?.nombre ?? "Sin categoría"}{!p.activo ? " · oculto" : ""}{p.destacado ? " · destacado" : ""}</small></span>
            <span style={{ textAlign: "right" }}><b>{rd(p.precio)}</b><small className={p.existencia > 0 ? "suave" : ""} style={{ display: "block", color: p.existencia > 0 ? undefined : "#FF8A80" }}>{p.existencia} en existencia</small></span>
          </button>
        ))}
        {ver.length === 0 && <p className="suave">Todavía no hay productos. Agrega el primero.</p>}
      </div>
    </div>
  );
}

function Editor({ p, cats, cerrar }: { p: Partial<Producto>; cats: Categoria[]; cerrar: () => void }) {
  const [f, setF] = useState<Partial<Producto>>(p);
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
    const { error } = f.id ? await sb().from("productos").update(datos).eq("id", f.id) : await sb().from("productos").insert(datos);
    setOcupado(false);
    if (error) return setAviso(error.message.includes("duplicate") ? "Ya existe un producto con esa dirección (slug). Cámbiala." : error.message);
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
        <label className="campo-form">Precio antes (opcional, para oferta)<input type="number" min={0} step="1" value={f.precio_antes ?? ""} onChange={(e) => set("precio_antes", e.target.value ? Number(e.target.value) : null)} /></label>
        <label className="campo-form">Existencia<input type="number" min={0} step="1" value={f.existencia ?? 0} onChange={(e) => set("existencia", Number(e.target.value))} /></label>
        <label className="campo-form">Sistema que trae instalado
          <select value={f.sistema ?? ""} onChange={(e) => set("sistema", e.target.value || null)}>
            <option value="">Ninguno</option><option value="factpos">FactPOS</option><option value="fumipos">FumiPOS</option><option value="prezcio">Prezcio</option>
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

/* ---------------- Ajustes ---------------- */
function AjustesTienda() {
  const [a, setA] = useState<Ajustes | null>(null);
  const [aviso, setAviso] = useState("");
  const [clave, setClave] = useState("");
  useEffect(() => { sb().from("tienda_ajustes").select("*").eq("id", 1).maybeSingle().then(({ data }) => setA(data as Ajustes)); }, []);
  if (!a) return <p className="suave">Cargando…</p>;
  const set = (k: keyof Ajustes, v: string | boolean) => setA({ ...a, [k]: v });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
        <b>Cuenta para transferencias</b>
        <p className="suave" style={{ margin: 0, fontSize: 14 }}>Si la dejas vacía, la tienda no ofrece pagar por transferencia.</p>
        <div className="datos-compra">
          <label className="campo-form">Banco<input value={a.banco ?? ""} onChange={(e) => set("banco", e.target.value)} placeholder="Banco Popular" /></label>
          <label className="campo-form">Tipo de cuenta<input value={a.tipo_cuenta ?? ""} onChange={(e) => set("tipo_cuenta", e.target.value)} placeholder="Corriente" /></label>
          <label className="campo-form">Número de cuenta<input value={a.cuenta ?? ""} onChange={(e) => set("cuenta", e.target.value)} /></label>
          <label className="campo-form">A nombre de<input value={a.titular ?? ""} onChange={(e) => set("titular", e.target.value)} placeholder="Onessis Technology Group" /></label>
        </div>
        <b>Cuando la tienda está cerrada</b>
        <label className="campo-form">Mensaje que ven los clientes<textarea rows={2} value={a.mensaje_cerrada} onChange={(e) => set("mensaje_cerrada", e.target.value)} /></label>
        <b>Entrega</b>
        <label className="campo-form">Texto de envío<textarea rows={2} value={a.envio} onChange={(e) => set("envio", e.target.value)} /></label>
        <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={a.contra_entrega} onChange={(e) => set("contra_entrega", e.target.checked)} /> Aceptar pago contra entrega</label>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="btn btn-azul" onClick={async () => {
            const { error } = await sb().from("tienda_ajustes").update({ banco: a.banco || null, tipo_cuenta: a.tipo_cuenta || null, cuenta: a.cuenta || null, titular: a.titular || null, envio: a.envio, contra_entrega: a.contra_entrega, mensaje_cerrada: a.mensaje_cerrada }).eq("id", 1);
            setAviso(error ? error.message : "Ajustes guardados.");
          }}>Guardar</button>
          {aviso && <span className="suave" role="status">{aviso}</span>}
        </div>
      </div>
      <div className="tarjeta" style={{ padding: 24, gap: 12, maxWidth: 460 }}>
        <b>Cambiar mi contraseña</b>
        <label className="campo-form">Contraseña nueva (mínimo 10)<input type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} /></label>
        <button className="btn btn-borde" disabled={clave.length < 10} onClick={async () => {
          const { error } = await sb().auth.updateUser({ password: clave });
          setAviso(error ? error.message : "Contraseña cambiada."); setClave("");
        }}>Cambiar</button>
      </div>
    </div>
  );
}
