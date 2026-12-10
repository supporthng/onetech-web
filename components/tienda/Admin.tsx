"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sb, useSesion } from "@/lib/sesion";
import { rd } from "@/lib/tienda";
import type { FiltroPedidos, Vista } from "./admin/comun";
import Inicio from "./admin/Inicio";
import Pedidos from "./admin/Pedidos";
import Cotizaciones from "./admin/Cotizaciones";
import Productos from "./admin/Productos";
import Clientes from "./admin/Clientes";
import Propuestas from "./admin/Propuestas";
import Prospectos from "./admin/Prospectos";
import Ajustes from "./admin/Ajustes";
import Instaladores from "./admin/Instaladores";
import ValeriaEquipo from "./admin/ValeriaEquipo";
import { Suspense } from "react";
import { Panel as Marketing } from "@/components/marketing/Marketing";

export default function Admin() {
  return <PuertaPortal adentro={(correo, id) => <Panel correo={correo} miId={id} />} />;
}

/** La entrada del portal (inicio de sesión, cambio de clave y permiso de administrador). La usa también la app de Valeria. */
export function PuertaPortal({ adentro }: { adentro: (correo: string, id: string) => React.ReactNode }) {
  const sesion = useSesion();
  const [esAdmin, setEsAdmin] = useState<boolean | null>(null);
  const [cambiar, setCambiar] = useState<boolean | null>(null);
  // Vino del enlace de «Recuperar contraseña»: se pide la contraseña nueva antes de entrar.
  const [recuperar, setRecuperar] = useState(() => typeof window !== "undefined" && /type=recovery/.test(window.location.hash));
  useEffect(() => {
    const { data } = sb().auth.onAuthStateChange((evento) => { if (evento === "PASSWORD_RECOVERY") setRecuperar(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!sesion) return;
    sb().rpc("es_admin").then(({ data }) => setEsAdmin(!!data));
    // se lee el usuario del servidor: la sesión guardada en el navegador puede estar vieja
    sb().auth.getUser().then(({ data }) => setCambiar(!!data.user?.user_metadata?.cambiar_clave));
  }, [sesion]);

  if (sesion === undefined) return <Acceso><p className="suave">Cargando…</p></Acceso>;
  if (!sesion) return <Entrar />;
  if (esAdmin === null || cambiar === null) return <Acceso><p className="suave">Cargando…</p></Acceso>;
  if (!esAdmin) return <Acceso><h2>Sin acceso</h2><p className="suave" style={{ margin: 0 }}>La cuenta {sesion.user.email} no es administradora del portal. Pídele acceso a quien te invitó.</p><button className="btn btn-borde" onClick={() => sb().auth.signOut()}>Entrar con otra cuenta</button></Acceso>;
  if (recuperar) return <CambiarClave recuperar listo={() => { setRecuperar(false); setCambiar(false); history.replaceState(null, "", window.location.pathname + window.location.search); }} />;
  if (cambiar) return <CambiarClave listo={() => setCambiar(false)} />;
  return <>{adentro(sesion.user.email ?? "", sesion.user.id)}</>;
}

/** Pantalla de acceso del portal: la marca a la izquierda y el formulario a la derecha (arriba en el celular). */
function Acceso({ children }: { children: React.ReactNode }) {
  return (
    <div className="portal-acceso">
      <aside className="portal-marca">
        <img src="/logo.svg" alt="Onetech" style={{ height: 30, width: "auto", alignSelf: "flex-start" }} />
        <div>
          <p className="ceja">Portal</p>
          <h1 style={{ marginTop: 14 }}>Todo Onetech,<br /><span>en un solo lugar.</span></h1>
          <p className="lead">Tu tienda, tus propuestas y tu marketing, desde la computadora o el celular.</p>
          <ul className="portal-lista">
            <li><span className="ico" aria-hidden>🛒</span><span><b>Pedidos y cotizaciones</b>Avisos al momento, cobros y facturas con comprobante.</span></li>
            <li><span className="ico" aria-hidden>📲</span><span><b>Propuestas por WhatsApp</b>Sabe quién vio el video, la presentación o pidió información.</span></li>
            <li><span className="ico" aria-hidden>✨</span><span><b>Marketing con IA</b>Publicaciones para Facebook e Instagram, listas para aprobar.</span></li>
          </ul>
        </div>
        <div className="portal-productos" aria-label="Productos">
          {[["FactPOS", "factpos"], ["FactHome", "facthome"], ["FactServi", "fumipos"], ["Prezcio", "prezcio"]].map(([n, s]) => <span key={s}><img src={`/productos/${s}.svg`} alt="" />{n}</span>)}
        </div>
      </aside>
      <div className="portal-form"><div className="portal-tarjeta">{children}</div></div>
    </div>
  );
}

function CambiarClave({ listo, recuperar }: { listo: () => void; recuperar?: boolean }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const ok = a.length >= 8 && a === b;
  return (
    <Acceso><form style={{ display: "flex", flexDirection: "column", gap: 16 }} onSubmit={async (e) => {
      e.preventDefault(); if (!ok) return; setOcupado(true); setError("");
      const { error } = await sb().auth.updateUser({ password: a, data: { cambiar_clave: false } });
      setOcupado(false);
      if (!error) return listo();
      if (error) setError(error.message.includes("different") ? "La contraseña nueva debe ser distinta a la temporal." : error.message);
    }}>
      <p className="ceja">{recuperar ? "Recuperar contraseña" : "Primer acceso"}</p>
      <h2>{recuperar ? "Contraseña nueva" : "Crea tu contraseña"}</h2>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>{recuperar ? "Escribe tu contraseña nueva para entrar al portal." : "Estás usando una contraseña temporal. Pon una nueva para entrar al panel."}</p>
      <label className="campo-form">Contraseña nueva (mínimo 8 caracteres)<input type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} required /></label>
      {a && a.length < 8 && <p style={{ margin: 0, color: "#FFD76A", fontSize: 14 }}>Le faltan {8 - a.length} caracter(es).</p>}
      <label className="campo-form">Repítela<input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required /></label>
      {b && a !== b && <p style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>Las dos contraseñas no coinciden.</p>}
      {ok && <p style={{ margin: 0, color: "#7ee2a8", fontSize: 14 }}>✓ Lista para guardar.</p>}
      <button className="btn btn-azul" disabled={!ok || ocupado}>{ocupado ? "Guardando…" : "Guardar y entrar"}</button>
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
    </form></Acceso>
  );
}

function Entrar() {
  const [correo, setCorreo] = useState(""), [clave, setClave] = useState(""), [ver, setVer] = useState(false), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const [modo, setModo] = useState<"entrar" | "recuperar" | "enviado">("entrar");
  const pie = <p className="portal-pie-acceso">© Onessis Technology Group · <a href="https://www.onetechrd.com">onetechrd.com</a></p>;
  if (modo === "enviado") return (
    <Acceso>
      <h2>Revisa tu correo</h2>
      <p className="suave" style={{ margin: 0 }}>Si <b style={{ color: "#fff" }}>{correo.trim()}</b> tiene cuenta en el portal, te llegó un enlace para poner una contraseña nueva. Revisa también la carpeta de spam.</p>
      <button className="btn btn-borde" onClick={() => { setModo("entrar"); setError(""); }}>Volver a entrar</button>
      {pie}
    </Acceso>
  );
  if (modo === "recuperar") return (
    <Acceso>
      <form style={{ display: "flex", flexDirection: "column", gap: 16 }} onSubmit={async (e) => {
        e.preventDefault(); setOcupado(true); setError("");
        const { error } = await sb().auth.resetPasswordForEmail(correo.trim(), { redirectTo: window.location.origin + window.location.pathname + window.location.search });
        setOcupado(false);
        if (error) setError(/rate|seconds|limit/i.test(error.message) ? "Ya se envió un enlace hace poco. Espera unos minutos y vuelve a intentarlo." : error.message);
        else setModo("enviado");
      }}>
        <div><h2>Recuperar contraseña</h2><p className="suave" style={{ margin: "6px 0 0" }}>Te enviamos un enlace a tu correo para crear una contraseña nueva.</p></div>
        <label className="campo-form">Correo<input type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tu@correo.com" required autoFocus /></label>
        <button className="btn btn-azul" disabled={ocupado}>{ocupado ? "Enviando…" : "Enviar enlace"}</button>
        {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
        <button type="button" className="btn btn-borde" onClick={() => { setModo("entrar"); setError(""); }}>← Volver</button>
        {pie}
      </form>
    </Acceso>
  );
  return (
    <Acceso>
      <form style={{ display: "flex", flexDirection: "column", gap: 16 }} onSubmit={async (e) => {
        e.preventDefault(); setOcupado(true); setError("");
        const { error } = await sb().auth.signInWithPassword({ email: correo.trim(), password: clave });
        setOcupado(false); if (error) setError("Correo o contraseña incorrectos.");
      }}>
        <div><h2>Bienvenido</h2><p className="suave" style={{ margin: "6px 0 0" }}>Entra con tu cuenta de Onetech.</p></div>
        <label className="campo-form">Correo<input type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tu@correo.com" required autoFocus /></label>
        <label className="campo-form">Contraseña
          <span className="portal-clave"><input type={ver ? "text" : "password"} autoComplete="current-password" value={clave} onChange={(e) => setClave(e.target.value)} required />
            <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}>{ver ? "Ocultar" : "Mostrar"}</button></span></label>
        <button className="btn btn-azul" disabled={ocupado}>{ocupado ? "Entrando…" : "Entrar"}</button>
        {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
        <button type="button" onClick={() => { setModo("recuperar"); setError(""); }} style={{ alignSelf: "flex-start", background: "none", border: 0, padding: 0, color: "var(--azul-claro)", font: "inherit", fontSize: 15, cursor: "pointer" }}>¿Olvidaste tu contraseña?</button>
        {pie}
      </form>
    </Acceso>
  );
}

const PESTANAS: { v: Vista; n: string; total?: boolean }[] = [
  { v: "inicio", n: "Inicio" }, { v: "pedidos", n: "Pedidos" }, { v: "cotizaciones", n: "Cotizaciones" },
  { v: "productos", n: "Productos", total: true }, { v: "clientes", n: "Clientes" }, { v: "propuestas", n: "Propuestas" }, { v: "prospectos", n: "Prospectos" }, { v: "marketing", n: "Marketing", total: true }, { v: "instaladores", n: "Instaladores" }, { v: "ajustes", n: "Ajustes" },
];

function Panel({ correo, miId }: { correo: string; miId: string }) {
  const [rol, setRol] = useState<string | null>(null);
  // ?pestana=marketing: Meta devuelve aquí después de conectar Facebook e Instagram.
  const [vista, setVista] = useState<Vista>(() => typeof window !== "undefined" && (["marketing", "prospectos", "instaladores"].find((v) => v === new URLSearchParams(window.location.search).get("pestana")) as Vista | undefined) || "inicio");
  const [filtro, setFiltro] = useState<FiltroPedidos>("abiertos");
  const [nuevos, setNuevos] = useState(0);
  const [recarga, setRecarga] = useState(0);
  const [toast, setToast] = useState("");
  useEffect(() => { sb().rpc("mi_rol").then(({ data }) => setRol((data as string) ?? "pedidos")); }, []);
  const ir = useCallback((v: Vista, f?: FiltroPedidos) => { if (f) setFiltro(f); setVista(v); if (v === "pedidos") setNuevos(0); }, []);
  const alNuevo = useCallback((numero: number, total: number, nombre: string) => {
    setNuevos((n) => n + 1); setRecarga((r) => r + 1);
    setToast(`Pedido nuevo #${numero} · ${nombre} · ${rd(total)}`);
  }, []);
  useAvisos(alNuevo);
  const total = rol === "total";
  if (!rol) return <p className="suave">Cargando…</p>;
  return (
    <>
    <header className="portal-barra"><div className="contenedor">
      <a className="logo-portal" href="/"><img src="/logo.svg" alt="Onetech" /><em>Portal</em></a>
      <span className="suave" style={{ fontSize: 14 }}>{correo}</span>
      <button className="btn btn-borde" style={{ minHeight: 38 }} onClick={() => sb().auth.signOut()}>Salir</button>
    </div></header>
    <div className="contenedor portal-cuerpo" style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
        <h1 className="h2" style={{ margin: 0 }}>Bienvenido 👋</h1>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          {total && <Interruptor />}
          <ActivarAvisos />
        </div>
      </div>
      {toast && (
        <div className="toast" role="status">
          <span>🔔 {toast}</span>
          <button className="btn btn-azul" onClick={() => { setToast(""); ir("pedidos", "abiertos"); }}>Ver</button>
          <button className="btn btn-borde" aria-label="Cerrar aviso" onClick={() => setToast("")}>✕</button>
        </div>
      )}
      <div className="seg pestanas" role="tablist">
        {PESTANAS.filter((p) => !p.total || total).map((p) => (
          <button key={p.v} type="button" aria-pressed={vista === p.v} onClick={() => ir(p.v, p.v === "pedidos" ? "abiertos" : undefined)}>
            {p.n}{p.v === "pedidos" && nuevos > 0 && <span className="contador">{nuevos}</span>}
          </button>
        ))}
      </div>
      {vista === "inicio" && <Inicio ir={ir} recarga={recarga} />}
      {vista === "pedidos" && <Pedidos filtroInicial={filtro} recarga={recarga} />}
      {vista === "cotizaciones" && <Cotizaciones />}
      {vista === "productos" && total && <Productos />}
      {vista === "clientes" && <Clientes />}
      {vista === "propuestas" && <Propuestas />}
      {vista === "prospectos" && <Prospectos />}
      {vista === "marketing" && total && <Suspense><Marketing enPortal /></Suspense>}
      {vista === "instaladores" && <Instaladores />}
      {total && <ValeriaEquipo />}
      {vista === "ajustes" && <Ajustes total={total} miId={miId} />}
    </div>
    </>
  );
}

/* ---------------- Avisos de pedidos nuevos (mientras el panel está abierto) ---------------- */
function useAvisos(alNuevo: (numero: number, total: number, nombre: string) => void) {
  const ref = useRef(alNuevo); ref.current = alNuevo;
  useEffect(() => {
    const canal = sb().channel("pedidos-nuevos")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pedidos" }, (m) => {
        const p = m.new as { numero: number; total: number; cliente: { nombre?: string } };
        const nombre = p.cliente?.nombre ?? "Cliente";
        ref.current(p.numero, Number(p.total), nombre);
        sonar();
        try {
          if ("Notification" in window && Notification.permission === "granted")
            new Notification(`Pedido nuevo #${p.numero}`, { body: `${nombre} · ${rd(Number(p.total))}`, icon: "/icon.svg", tag: `pedido-${p.numero}` });
        } catch {}
        document.title = `🔔 Pedido #${p.numero} · Onetech`;
      })
      .subscribe();
    const volver = () => { if (!document.hidden) document.title = "Administración de la tienda | Onetech"; };
    document.addEventListener("visibilitychange", volver);
    return () => { sb().removeChannel(canal); document.removeEventListener("visibilitychange", volver); };
  }, []);
}

function sonar() {
  try {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new C();
    [0, 0.18].forEach((t, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = i ? 1046 : 784; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 0.25);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.3);
    });
  } catch {}
}

function ActivarAvisos() {
  const [permiso, setPermiso] = useState<string>("granted");
  useEffect(() => { if ("Notification" in window) setPermiso(Notification.permission); }, []);
  if (permiso === "granted" || permiso === "denied") return null;
  return <button className="btn btn-borde" onClick={async () => { const r = await Notification.requestPermission(); setPermiso(r); if (r === "granted") sonar(); }}>🔔 Activar avisos</button>;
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
        if (abierta && !confirm("¿Desactivar la tienda? Nadie podrá ver productos ni hacer pedidos hasta que la actives.")) return;
        setOcupado(true);
        const { error } = await sb().from("tienda_ajustes").update({ abierta: !abierta }).eq("id", 1);
        setOcupado(false);
        if (error) alert(error.message); else setAbierta(!abierta);
      }}>
      <span className="perilla" aria-hidden="true" />
      {abierta ? "Tienda activada" : "Tienda desactivada"}
    </button>
  );
}

