"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { rd, type Ajustes as A } from "@/lib/tienda";

export default function Ajustes({ total, miId }: { total: boolean; miId: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      {total && <><Tienda /><Zonas /><Categorias /><Admins miId={miId} /></>}
      <Clave />
    </div>
  );
}

const Aviso = ({ t }: { t: string }) => (t ? <span className="suave" role="status">{t}</span> : null);

function Tienda() {
  const [a, setA] = useState<(A & { avisar_a: string | null }) | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => { sb().from("tienda_ajustes").select("*").eq("id", 1).maybeSingle().then(({ data }) => setA(data)); }, []);
  if (!a) return <p className="suave">Cargando…</p>;
  const set = (k: string, v: string | boolean) => setA({ ...a, [k]: v });
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
      <b style={{ fontSize: 18 }}>Tienda</b>
      <b>Avisos de pedidos nuevos</b>
      <label className="campo-form">Correo que recibe los avisos<input type="email" value={a.avisar_a ?? ""} onChange={(e) => set("avisar_a", e.target.value)} placeholder="ventas@onetechrd.com" /></label>
      <b>Cuenta para transferencias</b>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>Si la dejas vacía, la tienda no ofrece pagar por transferencia.</p>
      <div className="datos-compra">
        <label className="campo-form">Banco<input value={a.banco ?? ""} onChange={(e) => set("banco", e.target.value)} placeholder="Banco Popular" /></label>
        <label className="campo-form">Tipo de cuenta<input value={a.tipo_cuenta ?? ""} onChange={(e) => set("tipo_cuenta", e.target.value)} placeholder="Corriente" /></label>
        <label className="campo-form">Número de cuenta<input value={a.cuenta ?? ""} onChange={(e) => set("cuenta", e.target.value)} /></label>
        <label className="campo-form">A nombre de<input value={a.titular ?? ""} onChange={(e) => set("titular", e.target.value)} placeholder="Onessis Technology Group" /></label>
      </div>
      <b>Entrega</b>
      <label className="campo-form">Texto de envío<textarea rows={2} value={a.envio} onChange={(e) => set("envio", e.target.value)} /></label>
      <label style={{ display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={a.contra_entrega} onChange={(e) => set("contra_entrega", e.target.checked)} /> Aceptar pago contra entrega</label>
      <b>Cuando la tienda está cerrada</b>
      <label className="campo-form">Mensaje que ven los clientes<textarea rows={2} value={a.mensaje_cerrada} onChange={(e) => set("mensaje_cerrada", e.target.value)} /></label>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="btn btn-azul" onClick={async () => {
          const { error } = await sb().from("tienda_ajustes").update({ banco: a.banco || null, tipo_cuenta: a.tipo_cuenta || null, cuenta: a.cuenta || null, titular: a.titular || null, envio: a.envio, contra_entrega: a.contra_entrega, mensaje_cerrada: a.mensaje_cerrada, avisar_a: a.avisar_a?.trim() || null }).eq("id", 1);
          setAviso(error ? error.message : "Ajustes guardados.");
        }}>Guardar</button>
        <Aviso t={aviso} />
      </div>
    </div>
  );
}

type Zona = { id?: string; nombre: string; costo: number; orden: number; activo: boolean };
function Zonas() {
  const [lista, setLista] = useState<Zona[]>([]);
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(() => sb().from("zonas_envio").select("*").order("orden").order("nombre").then(({ data }) => setLista((data ?? []) as Zona[])), []);
  useEffect(() => { cargar(); }, [cargar]);
  const cambiar = (i: number, k: keyof Zona, v: string | number | boolean) => setLista(lista.map((z, j) => (j === i ? { ...z, [k]: v } : z)));
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12 }}>
      <b style={{ fontSize: 18 }}>Envío por zona</b>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>El cliente elige su zona al pagar y el costo se suma al total. Si no hay zonas, no se cobra envío.</p>
      {lista.map((z, i) => (
        <div key={z.id ?? i} className="fila-edit">
          <input aria-label="Zona" value={z.nombre} onChange={(e) => cambiar(i, "nombre", e.target.value)} placeholder="Santo Domingo" />
          <input aria-label="Costo RD$" type="number" min={0} value={z.costo} onChange={(e) => cambiar(i, "costo", Number(e.target.value))} />
          <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={z.activo} onChange={(e) => cambiar(i, "activo", e.target.checked)} /> Activa</label>
          <button className="btn btn-borde" onClick={async () => {
            if (!z.nombre.trim()) return setAviso("Escribe el nombre de la zona.");
            const d = { nombre: z.nombre.trim(), costo: Number(z.costo) || 0, activo: z.activo, orden: i };
            const { error } = z.id ? await sb().from("zonas_envio").update(d).eq("id", z.id) : await sb().from("zonas_envio").insert(d);
            setAviso(error ? error.message : `«${d.nombre}» guardada: ${d.costo ? rd(d.costo) : "gratis"}.`); cargar();
          }}>Guardar</button>
          <button className="btn btn-borde" aria-label="Borrar zona" onClick={async () => {
            if (z.id) { if (!confirm(`¿Borrar la zona «${z.nombre}»?`)) return; await sb().from("zonas_envio").delete().eq("id", z.id); }
            cargar();
          }}>✕</button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-borde" onClick={() => setLista([...lista, { nombre: "", costo: 0, orden: lista.length, activo: true }])}>+ Agregar zona</button>
        <Aviso t={aviso} />
      </div>
    </div>
  );
}

type Cat = { id?: string; nombre: string; slug: string; orden: number };
const aSlug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
function Categorias() {
  const [lista, setLista] = useState<Cat[]>([]);
  const [aviso, setAviso] = useState("");
  const cargar = useCallback(() => sb().from("categorias").select("id,nombre,slug,orden").order("orden").then(({ data }) => setLista((data ?? []) as Cat[])), []);
  useEffect(() => { cargar(); }, [cargar]);
  async function mover(i: number, d: number) {
    const j = i + d; if (j < 0 || j >= lista.length) return;
    const a = [...lista]; [a[i], a[j]] = [a[j], a[i]];
    setLista(a);
    await Promise.all(a.map((c, k) => (c.id ? sb().from("categorias").update({ orden: k }).eq("id", c.id) : null)));
  }
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12 }}>
      <b style={{ fontSize: 18 }}>Categorías</b>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>Así se agrupan los productos en la tienda. Usa las flechas para ordenarlas.</p>
      {lista.map((c, i) => (
        <div key={c.id ?? i} className="fila-edit">
          <input aria-label="Categoría" value={c.nombre} onChange={(e) => setLista(lista.map((x, j) => (j === i ? { ...x, nombre: e.target.value } : x)))} />
          <button className="btn btn-borde" aria-label="Subir" onClick={() => mover(i, -1)}>↑</button>
          <button className="btn btn-borde" aria-label="Bajar" onClick={() => mover(i, 1)}>↓</button>
          <button className="btn btn-borde" onClick={async () => {
            const nombre = c.nombre.trim(); if (!nombre) return setAviso("Escribe el nombre.");
            const { error } = c.id ? await sb().from("categorias").update({ nombre }).eq("id", c.id) : await sb().from("categorias").insert({ nombre, slug: aSlug(nombre), orden: i });
            setAviso(error ? (error.message.includes("duplicate") ? "Ya existe una categoría con ese nombre." : error.message) : `«${nombre}» guardada.`); cargar();
          }}>Guardar</button>
          <button className="btn btn-borde" aria-label="Borrar categoría" onClick={async () => {
            if (c.id) { if (!confirm(`¿Borrar «${c.nombre}»? Sus productos quedan sin categoría.`)) return; await sb().from("categorias").delete().eq("id", c.id); }
            cargar();
          }}>✕</button>
        </div>
      ))}
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-borde" onClick={() => setLista([...lista, { nombre: "", slug: "", orden: lista.length }])}>+ Agregar categoría</button>
        <Aviso t={aviso} />
      </div>
    </div>
  );
}

type Adm = { user_id: string; correo: string; rol: string; creado: string };
function Admins({ miId }: { miId: string }) {
  const [lista, setLista] = useState<Adm[]>([]);
  const [correo, setCorreo] = useState(""), [rol, setRol] = useState("pedidos"), [aviso, setAviso] = useState("");
  const cargar = useCallback(() => sb().rpc("tienda_admins").then(({ data }) => setLista((data ?? []) as Adm[])), []);
  useEffect(() => { cargar(); }, [cargar]);
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12 }}>
      <b style={{ fontSize: 18 }}>Administradores</b>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}><b>Acceso total:</b> todo el panel. <b>Solo pedidos:</b> ve inicio, pedidos, cotizaciones y clientes; no cambia productos, precios ni ajustes.</p>
      {lista.map((a) => (
        <div key={a.user_id} className="fila-edit">
          <span style={{ flex: 1, minWidth: 0 }}>{a.correo}{a.user_id === miId ? " (tú)" : ""}</span>
          <span className={`estado ${a.rol === "total" ? "e-pagado" : "e-nuevo"}`}>{a.rol === "total" ? "Acceso total" : "Solo pedidos"}</span>
          {a.user_id !== miId && <button className="btn btn-borde" onClick={async () => {
            if (!confirm(`¿Quitar el acceso de ${a.correo}?`)) return;
            const { error } = await sb().rpc("tienda_quitar_admin", { p_user: a.user_id });
            setAviso(error ? error.message : "Acceso quitado."); cargar();
          }}>Quitar</button>}
        </div>
      ))}
      <div className="fila-edit">
        <input type="email" aria-label="Correo" placeholder="correo@empleado.com" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        <select className="select-admin" value={rol} onChange={(e) => setRol(e.target.value)} aria-label="Acceso">
          <option value="pedidos">Solo pedidos</option><option value="total">Acceso total</option>
        </select>
        <button className="btn btn-azul" disabled={!correo.includes("@")} onClick={async () => {
          const { error } = await sb().rpc("tienda_agregar_admin", { p_correo: correo, p_rol: rol });
          setAviso(error ? error.message : `${correo} ya puede entrar a portal.onetechrd.com con su cuenta.`); if (!error) setCorreo(""); cargar();
        }}>Dar acceso</button>
      </div>
      <p className="suave" style={{ margin: 0, fontSize: 13 }}>La persona primero crea su cuenta en onetechrd.com/cuenta; luego le das acceso aquí.</p>
      <Aviso t={aviso} />
    </div>
  );
}

function Clave() {
  const [clave, setClave] = useState(""), [aviso, setAviso] = useState("");
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12, maxWidth: 460 }}>
      <b>Cambiar mi contraseña</b>
      <label className="campo-form">Contraseña nueva (mínimo 8)<input type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} /></label>
      <button className="btn btn-borde" disabled={clave.length < 8} onClick={async () => {
        const { error } = await sb().auth.updateUser({ password: clave });
        setAviso(error ? error.message : "Contraseña cambiada."); setClave("");
      }}>Cambiar</button>
      <Aviso t={aviso} />
    </div>
  );
}
