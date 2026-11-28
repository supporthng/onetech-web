"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rd } from "@/lib/tienda";
import { guardarPerfil, leerPerfil, sb, useSesion, type Perfil } from "@/lib/sesion";
import Acceso from "./Acceso";

type Pedido = { id: string; numero: number; clave: string; total: number; estado: string; creado: string; items: { nombre: string; cantidad: number }[] };
const ESTADO: Record<string, string> = { nuevo: "Recibido", pagado: "Pagado", preparando: "Preparando", enviado: "En camino", entregado: "Entregado", cancelado: "Cancelado" };

export default function MiCuenta() {
  const sesion = useSesion();
  const [recuperar, setRecuperar] = useState(false);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("clave") === "nueva") setRecuperar(true);
    const { data } = sb().auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setRecuperar(true); });
    return () => data.subscription.unsubscribe();
  }, []);

  if (sesion === undefined) return <p className="suave">Cargando…</p>;
  if (!sesion) return <div style={{ maxWidth: 620 }}><Acceso texto="Con tu cuenta compras más rápido y ves el estado de tus pedidos." /></div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {recuperar && <ClaveNueva listo={() => setRecuperar(false)} />}
      <div className="cuenta-grid">
        <Datos correo={sesion.user.email ?? ""} />
        <Pedidos />
      </div>
    </div>
  );
}

function ClaveNueva({ listo }: { listo: () => void }) {
  const [clave, setClave] = useState(""), [aviso, setAviso] = useState("");
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12, maxWidth: 460, borderColor: "var(--azul)" }}>
      <b>Pon tu contraseña nueva</b>
      <label className="campo-form">Contraseña (mínimo 8)<input type="password" autoComplete="new-password" value={clave} onChange={(e) => setClave(e.target.value)} /></label>
      <button className="btn btn-azul" disabled={clave.length < 8} onClick={async () => {
        const { error } = await sb().auth.updateUser({ password: clave });
        if (error) setAviso(error.message); else { history.replaceState(null, "", "/cuenta"); listo(); }
      }}>Guardar contraseña</button>
      {aviso && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{aviso}</p>}
    </div>
  );
}

function Datos({ correo }: { correo: string }) {
  const [p, setP] = useState<Perfil | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => { leerPerfil().then(setP); }, []);
  if (!p) return <div className="tarjeta" style={{ padding: 24 }}><p className="suave" style={{ margin: 0 }}>Cargando…</p></div>;
  const campo = (k: keyof Perfil, et: string, ac: string, ancho = false) => (
    <label className="campo-form" style={ancho ? { flexBasis: "100%" } : undefined}>{et}<input autoComplete={ac} value={p[k]} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></label>
  );
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div><b style={{ fontSize: 18 }}>Mis datos</b><span className="suave" style={{ display: "block", fontSize: 14 }}>{correo}</span></div>
        <button className="btn btn-borde" onClick={() => sb().auth.signOut()}>Salir</button>
      </div>
      <div className="datos-compra">
        {campo("nombre", "Nombre y apellido", "name")}
        {campo("telefono", "Teléfono o WhatsApp", "tel")}
        {campo("negocio", "Empresa o negocio", "organization")}
        {campo("rnc", "RNC o cédula (para comprobante fiscal)", "off")}
        {campo("razon_social", "Razón social", "organization")}
        {campo("direccion", "Dirección de entrega", "street-address", true)}
        {campo("ciudad", "Ciudad", "address-level2")}
      </div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-azul" onClick={async () => { const { error } = await guardarPerfil(p); setAviso(error ? error.message : "Datos guardados."); }}>Guardar</button>
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>
    </div>
  );
}

function Pedidos() {
  const [lista, setLista] = useState<Pedido[] | null>(null);
  useEffect(() => {
    sb().from("pedidos").select("id,numero,clave,total,estado,creado,items").order("creado", { ascending: false }).limit(50).then(({ data }) => setLista((data ?? []) as Pedido[]));
  }, []);
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12 }}>
      <b style={{ fontSize: 18 }}>Mis pedidos</b>
      {lista === null && <p className="suave" style={{ margin: 0 }}>Cargando…</p>}
      {lista?.length === 0 && <><p className="suave" style={{ margin: 0 }}>Todavía no tienes pedidos.</p><Link href="/tienda" className="btn btn-borde" style={{ alignSelf: "flex-start" }}>Ver la tienda</Link></>}
      {lista?.map((p) => (
        <Link key={p.id} href={`/tienda/pedido?id=${p.id}&clave=${p.clave}`} className="fila-admin" style={{ textDecoration: "none" }}>
          <span style={{ flex: 1, minWidth: 0 }}><b>Pedido #{p.numero}</b>
            <small className="suave" style={{ display: "block" }}>{new Date(p.creado).toLocaleDateString("es-DO")} · {p.items.reduce((t, i) => t + i.cantidad, 0)} artículo(s)</small></span>
          <span style={{ textAlign: "right" }}><b>{rd(p.total)}</b><small className={`estado e-${p.estado}`} style={{ display: "block", margin: "4px 0 0" }}>{ESTADO[p.estado] ?? p.estado}</small></span>
        </Link>
      ))}
    </div>
  );
}
