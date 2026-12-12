"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { PuertaPortal } from "@/components/tienda/Admin";
import Prospectos from "@/components/tienda/admin/Prospectos";
import ValeriaEquipo from "@/components/tienda/admin/ValeriaEquipo";
import { ABIERTOS, TEMPERATURAS } from "@/lib/prospectos";
import { useDictado } from "./voz";
import Chats from "@/components/valeria-app/Chats";

type Pantalla = "inicio" | "publicaciones" | "prospectos" | "chats" | "valeria";
type Pub = { id: string; fecha: string; estado: string; formato: string; tema: string; texto: string; imagen: string | null; redes: string[]; error: string | null; clics: number | null;
  metricas: { alcance?: number; reacciones?: number; comentarios?: number; guardados?: number; compartidos?: number } | null;
  promocion_auto?: { objetivo?: string; diario?: number; dias?: number; hecha?: string; error?: string } | null };
type Negocio = { id: string; piloto: boolean; piloto_auto: boolean; publicar_pausado: boolean; responder: boolean };
type Embudo = { alcance: number; interacciones: number; publicaciones: number; clics: number; conversaciones: number; contactos: number; demos: number; clientes: number };
type ProspectoCorto = { id: string; estado: string; temperatura: string | null; proximo_contacto: string | null; demo_fecha: string | null; tipo: string | null; creado: string };

const TZ = "America/Santo_Domingo";
const diaRD = (s: string | number) => new Date(new Date(s).getTime() - 4 * 3600_000).toISOString().slice(0, 10);
const hora = (s: string) => new Intl.DateTimeFormat("es-DO", { timeZone: TZ, hour: "numeric", minute: "2-digit" }).format(new Date(s));
const tituloDia = (dia: string) => {
  const hoy = diaRD(Date.now()), manana = diaRD(Date.now() + 86400_000);
  if (dia === hoy) return "Hoy";
  if (dia === manana) return "Mañana";
  const t = new Intl.DateTimeFormat("es-DO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(`${dia}T12:00:00Z`));
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const num = (n: number) => n.toLocaleString("es-DO");
const FORMATO: Record<string, string> = { feed: "Publicación", historia: "Historia", reel: "🎬 Reel" };
const ESTADO: Record<string, [string, string]> = {
  borrador: ["Por aprobar", "#FBBF24"], aprobada: ["Programada", "#8DB8FF"], publicando: ["Publicando…", "#C4B5FD"], publicada: ["Publicada", "#A3E635"], error: ["Error", "#FF8A80"],
};
/** «Para hoy»: lo mismo que en el panel de Prospectos. */
const paraHoy = (f: ProspectoCorto) => f.tipo !== "soporte" && ABIERTOS.includes(f.estado)
  && ((f.proximo_contacto && diaRD(f.proximo_contacto) <= diaRD(Date.now())) || (f.demo_fecha && diaRD(f.demo_fecha) === diaRD(Date.now())) || (!f.proximo_contacto && f.estado === "nuevo"));

/** La app de Valeria: el dueño ve todo; ventas, prospectos y el chat. */
export default function AppValeria() {
  return <PuertaPortal adentro={(correo) => <App correo={correo} />} />;
}

function App({ correo }: { correo: string }) {
  const [rol, setRol] = useState<string | null>(null);
  const [pantalla, setPantalla] = useState<Pantalla>(() => {
    const p = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("p") : null;
    return (["inicio", "publicaciones", "prospectos", "chats", "valeria"].includes(p ?? "") ? p : "inicio") as Pantalla;
  });
  useEffect(() => { sb().rpc("mi_rol").then(({ data }) => setRol((data as string) ?? "ventas")); }, []);
  const ir = useCallback((p: Pantalla) => { setPantalla(p); window.scrollTo({ top: 0 }); history.replaceState(null, "", p === "inicio" ? "/valeria" : `/valeria?p=${p}`); }, []);
  if (!rol) return <div className="va"><p className="suave" style={{ padding: 24 }}>Cargando…</p></div>;
  const total = rol === "total";
  const tabs: [Pantalla, string, string][] = total
    ? [["inicio", "Inicio", "🏠"], ["publicaciones", "Publicaciones", "🗓️"], ["prospectos", "Prospectos", "🎯"], ["chats", "Chats", "🟢"], ["valeria", "Valeria", "💬"]]
    : [["inicio", "Inicio", "🏠"], ["prospectos", "Prospectos", "🎯"], ["chats", "Chats", "🟢"], ["valeria", "Valeria", "💬"]];
  const actual = tabs.some(([v]) => v === pantalla) ? pantalla : "inicio";

  return (
    <div className={"va" + (actual === "valeria" ? " va-chat" : "")}>
      <header className="va-barra">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/valeria/avatar" alt="" width={34} height={34} />
        <span style={{ flex: 1, minWidth: 0 }}><b>Valeria</b><small>{correo}</small></span>
        <button type="button" className="ve-mini" onClick={() => { if (confirm("¿Cerrar sesión?")) sb().auth.signOut(); }}>Salir</button>
      </header>
      <main className="va-cuerpo">
        {actual === "inicio" && <Inicio total={total} ir={ir} />}
        {actual === "publicaciones" && total && <Publicaciones />}
        {actual === "prospectos" && <div className="va-seccion"><Prospectos /></div>}
        {actual === "chats" && <Chats />}
        {actual === "valeria" && <ValeriaEquipo completa ventas={!total} />}
      </main>
      <nav className="va-nav" aria-label="Secciones">
        {tabs.map(([v, n, i]) => (
          <button key={v} type="button" aria-current={actual === v ? "page" : undefined} onClick={() => ir(v)}>
            <span aria-hidden>{i}</span>{n}
          </button>
        ))}
      </nav>
    </div>
  );
}

/* ---------------- Inicio: cómo va la semana y qué toca hoy ---------------- */
function Inicio({ total, ir }: { total: boolean; ir: (p: Pantalla) => void }) {
  const [neg, setNeg] = useState<Negocio | null>(null);
  const [embudo, setEmbudo] = useState<Embudo | null>(null);
  const [quienes, setQuienes] = useState(false);
  const [proximas, setProximas] = useState<Pub[]>([]);
  const [previa, setPrevia] = useState<Pub | null>(null);
  const [pros, setPros] = useState<ProspectoCorto[] | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    const p = await sb().from("prospectos").select("id,estado,temperatura,proximo_contacto,demo_fecha,tipo,creado").order("creado", { ascending: false }).limit(500);
    if (p.error) setError(p.error.message);
    setPros((p.data ?? []) as ProspectoCorto[]);
    if (!total) return;
    const { data: n } = await sb().from("mk_negocios").select("id,piloto,piloto_auto,publicar_pausado,responder").order("creado").limit(1).maybeSingle();
    if (!n) return;
    setNeg(n as Negocio);
    const [e, pubs] = await Promise.all([
      sb().rpc("mk_embudo", { p_negocio: n.id, p_dias: 7 }),
      sb().from("mk_publicaciones").select("id,fecha,estado,formato,tema,texto,imagen,redes,error,clics,metricas,promocion_auto").eq("negocio_id", n.id)
        .in("estado", ["borrador", "aprobada", "error"]).gte("fecha", new Date(Date.now() - 86400_000).toISOString()).order("fecha").limit(4),
    ]);
    setEmbudo((e.data as Embudo) ?? null);
    setProximas((pubs.data ?? []) as Pub[]);
  }, [total]);
  useEffect(() => { cargar(); }, [cargar]);

  const pausar = async () => {
    if (!neg) return;
    const nuevo = !neg.publicar_pausado;
    if (nuevo && !confirm("¿Pausar todo? No sale ninguna publicación programada hasta que lo quites.")) return;
    setNeg({ ...neg, publicar_pausado: nuevo });
    const { error } = await sb().from("mk_negocios").update({ publicar_pausado: nuevo, actualizado: new Date().toISOString() }).eq("id", neg.id);
    if (error) { setError(error.message); cargar(); }
  };

  const hoy = (pros ?? []).filter(paraHoy);
  const calientes = (pros ?? []).filter((f) => f.temperatura === "caliente" && ABIERTOS.includes(f.estado) && f.tipo !== "soporte");
  const semana = (pros ?? []).filter((f) => f.tipo !== "soporte" && new Date(f.creado).getTime() > Date.now() - 7 * 86400_000).length;
  const demosHoy = (pros ?? []).filter((f) => f.demo_fecha && diaRD(f.demo_fecha) === diaRD(Date.now())).length;

  return (
    <div className="va-seccion">
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      <button type="button" className="va-tarjeta va-hoy" onClick={() => ir("prospectos")}>
        <span className="va-grande">{pros ? hoy.length : "…"}</span>
        <span><b>{hoy.length === 1 ? "persona por atender hoy" : "personas por atender hoy"}</b>
          <small>{calientes.length ? `${TEMPERATURAS.caliente.icono} ${calientes.length} caliente${calientes.length === 1 ? "" : "s"}` : "Sin calientes por ahora"}{demosHoy ? ` · 📅 ${demosHoy} demo${demosHoy === 1 ? "" : "s"} hoy` : ""}</small></span>
        <span aria-hidden className="va-flecha">›</span>
      </button>

      {total && (
        <>
          <section className="va-tarjeta">
            <h2>Últimos 7 días</h2>
            <div className="va-kpis">
              <Kpi n={embudo?.alcance} t="Personas alcanzadas" />
              <Kpi n={embudo?.interacciones} t="Interacciones" onClick={() => setQuienes(!quienes)} activo={quienes} />
              <Kpi n={embudo?.clics} t="Clics a WhatsApp" />
              <Kpi n={embudo?.conversaciones} t="Conversaciones" onClick={() => setQuienes(!quienes)} activo={quienes} />
              <Kpi n={pros ? semana : undefined} t="Prospectos nuevos" />
              <Kpi n={embudo?.demos} t="Demos" />
            </div>
            {embudo && <small className="suave">{embudo.publicaciones} publicaciones en la semana. Toca «Interacciones» para ver quiénes fueron.</small>}
            {quienes && <Quienes irProspectos={() => ir("prospectos")} />}
          </section>

          <section className="va-tarjeta">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
              <h2>Lo próximo en redes</h2>
              <button type="button" className="ve-mini" onClick={() => ir("publicaciones")}>Ver todo</button>
            </div>
            {proximas.length === 0 && <p className="suave" style={{ margin: 0 }}>No hay nada programado.</p>}
            {proximas.map((p) => (
              <button type="button" key={p.id} className="va-linea" onClick={() => setPrevia(p)} aria-label={`Ver «${p.tema}»`}>
                <Miniatura p={p} />
                <span className="va-hora">{tituloDia(diaRD(p.fecha))}<br /><b>{hora(p.fecha)}</b></span>
                <span style={{ flex: 1, minWidth: 0 }}><b className="va-corta">{p.tema}</b><small className="suave">{FORMATO[p.formato] ?? p.formato} · <span style={{ color: ESTADO[p.estado]?.[1] }}>{ESTADO[p.estado]?.[0] ?? p.estado}</span></small></span>
              </button>
            ))}
          </section>

          {neg && (
            <section className={"va-tarjeta" + (neg.publicar_pausado ? " va-alerta" : "")}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                <span><b>{neg.publicar_pausado ? "⏸️ Publicación en pausa" : "✅ Valeria está publicando"}</b>
                  <small className="suave" style={{ display: "block" }}>{neg.publicar_pausado ? "No sale nada hasta que lo reanudes." : `${neg.piloto_auto ? "Publica sola a su hora" : "Espera tu aprobación"}${neg.responder ? " · responde mensajes y comentarios" : ""}.`}</small></span>
                <button type="button" className={"btn " + (neg.publicar_pausado ? "btn-azul" : "btn-borde")} onClick={pausar}>{neg.publicar_pausado ? "Reanudar" : "Pausar"}</button>
              </div>
            </section>
          )}
        </>
      )}
      {previa && <VistaPrevia p={previa} cerrar={() => setPrevia(null)} editar={() => { setPrevia(null); ir("publicaciones"); }} />}
      {total && <Gastos />}
      <button type="button" className="va-tarjeta va-hoy" onClick={() => ir("valeria")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/valeria/avatar" alt="" width={44} height={44} style={{ borderRadius: "50%" }} />
        <span><b>Pregúntale a Valeria</b><small>{total ? "«¿Cómo vamos esta semana?», «haz un post de FactPOS para mañana»" : "«¿A quién llamo hoy?», «redacta un seguimiento por WhatsApp»"}</small></span>
        <span aria-hidden className="va-flecha">›</span>
      </button>
    </div>
  );
}

const esVideo = (p: Pub) => /\.mp4(\?|$)/.test(p.imagen ?? "");

/** La imagen chiquita de una publicación (o 🎬 si es un video). */
function Miniatura({ p }: { p: Pub }) {
  if (!p.imagen) return <span className="va-mini-img va-mini-video" aria-hidden>📝</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return esVideo(p) ? <span className="va-mini-img va-mini-video" aria-hidden>🎬</span> : <img className="va-mini-img" src={p.imagen} alt="" loading="lazy" />;
}

/** Cómo se verá en Facebook e Instagram: la imagen o el video completo y el texto, a pantalla completa. */
function VistaPrevia({ p, cerrar, editar }: { p: Pub; cerrar: () => void; editar: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    window.addEventListener("keydown", esc); document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [cerrar]);
  const [estado, color] = ESTADO[p.estado] ?? [p.estado, "#9aa6bd"];
  return (
    <div className="va-previa" role="dialog" aria-modal="true" aria-label={`Vista previa: ${p.tema}`} onClick={cerrar}>
      <div className="va-previa-caja" onClick={(e) => e.stopPropagation()}>
        <div className="va-previa-cabeza">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/valeria/avatar" alt="" width={32} height={32} style={{ borderRadius: "50%" }} />
          <span style={{ flex: 1, minWidth: 0 }}><b>onetechrd</b><small>{tituloDia(diaRD(p.fecha))} · {hora(p.fecha)} · {FORMATO[p.formato] ?? p.formato} · <span style={{ color }}>{estado}</span></small></span>
          <button type="button" className="ve-mini" onClick={cerrar} aria-label="Cerrar">×</button>
        </div>
        <div className={"va-previa-medio" + (p.formato === "feed" ? "" : " vertical")}>
          {p.imagen && (esVideo(p)
            ? <video src={p.imagen} controls playsInline autoPlay muted preload="metadata" />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={p.imagen} alt="" />)}
          {!p.imagen && <p className="suave" style={{ padding: 24 }}>Sin imagen todavía.</p>}
        </div>
        <div className="va-previa-texto">
          <b>{p.tema}</b>
          {p.formato !== "historia" && <p>{p.texto}</p>}
          <small className="suave">Sale en {p.redes.map((r) => (r === "facebook" ? "Facebook" : r === "instagram" ? "Instagram" : r)).join(" e ")}.</small>
        </div>
        <div className="va-acciones" style={{ padding: "0 14px 14px" }}>
          <button type="button" className="btn btn-borde" onClick={editar}>Aprobar o editar</button>
          <button type="button" className="btn btn-azul" onClick={cerrar}>Listo</button>
        </div>
      </div>
    </div>
  );
}

function Kpi({ n, t, onClick, activo }: { n?: number; t: string; onClick?: () => void; activo?: boolean }) {
  if (!onClick) return <div className="va-kpi"><b>{n === undefined ? "…" : num(n)}</b><small>{t}</small></div>;
  return <button type="button" className="va-kpi" onClick={onClick} style={{ textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit", outline: activo ? "2px solid #4C8DFF" : undefined }}><b>{n === undefined ? "…" : num(n)}</b><small>{t} ›</small></button>;
}

type PersonaRed = { nombre: string; red: string; prospecto?: string | null; acciones: { tipo: "reaccion" | "comentario" | "mensaje"; red: string; detalle?: string; pieza?: string; cuando?: string }[] };
const RED_ICONO: Record<string, string> = { facebook: "📘", instagram: "📸", whatsapp: "🟢", messenger: "💬" };
/** Quiénes reaccionaron, comentaron o escribieron en los últimos 7 días. */
function Quienes({ irProspectos }: { irProspectos: () => void }) {
  const [d, setD] = useState<{ personas?: PersonaRed[]; avisos?: string[]; error?: string } | null>(null);
  useEffect(() => { api<{ personas: PersonaRed[]; avisos: string[] }>("/api/marketing/interacciones", { dias: 7 }).then(setD).catch((e) => setD({ error: (e as Error).message })); }, []);
  if (!d) return <small className="suave">Buscando quién interactuó…</small>;
  if (d.error) return <small style={{ color: "#FF8A80" }}>{d.error}</small>;
  const ps = d.personas ?? [];
  return (
    <div style={{ display: "grid", gap: 10, marginTop: 8 }}>
      <b>Quiénes interactuaron ({ps.length})</b>
      {ps.length === 0 && <small className="suave">Todavía nadie con nombre esta semana.</small>}
      {ps.map((p, i) => {
        const reac = p.acciones.filter((a) => a.tipo === "reaccion");
        const com = p.acciones.filter((a) => a.tipo === "comentario");
        const msj = p.acciones.filter((a) => a.tipo === "mensaje");
        return (
          <div key={i} style={{ display: "grid", gap: 3, padding: "8px 0", borderTop: "1px solid rgba(255,255,255,.08)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <span>{RED_ICONO[p.red] ?? "•"} <b>{p.nombre}</b></span>
              {p.prospecto && <button type="button" className="ve-mini" onClick={irProspectos}>🎯 {p.prospecto}</button>}
            </div>
            <small className="suave">{[msj.length ? `escribió por mensaje${msj.length > 1 ? ` (${msj.length})` : ""}` : "", com.length ? `${com.length} comentario${com.length > 1 ? "s" : ""}` : "", reac.length ? `reaccionó ${reac.map((a) => a.detalle).join("")}` : ""].filter(Boolean).join(" · ")}</small>
            {com.slice(0, 2).map((a, j) => <small key={j} className="suave">«{a.detalle}»{a.pieza ? ` en «${a.pieza}»` : ""}</small>)}
            {!com.length && reac[0]?.pieza && <small className="suave">en «{reac[0].pieza}»</small>}
          </div>
        );
      })}
      {(d.avisos ?? []).map((a) => <small key={a} className="suave">{a}</small>)}
    </div>
  );
}

/* ---------------- Publicaciones: aprobar, corregir o quitar desde el celular ---------------- */
function Publicaciones() {
  const [vista, setVista] = useState<"proximas" | "publicadas" | "campanas">("proximas");
  const [lista, setLista] = useState<Pub[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
  const [error, setError] = useState("");
  const [creando, setCreando] = useState(false);
  const [promo, setPromo] = useState<Pub | null>(null);

  const cargar = useCallback(async () => {
    if (vista === "campanas") return;
    setLista(null);
    const { data: n } = await sb().from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
    if (!n) { setLista([]); return; }
    let q = sb().from("mk_publicaciones").select("id,fecha,estado,formato,tema,texto,imagen,redes,error,clics,metricas,promocion_auto").eq("negocio_id", n.id);
    q = vista === "proximas"
      ? q.in("estado", ["borrador", "aprobada", "publicando", "error"]).gte("fecha", new Date(Date.now() - 2 * 86400_000).toISOString()).order("fecha").limit(60)
      : q.eq("estado", "publicada").order("fecha", { ascending: false }).limit(40);
    const { data, error } = await q;
    if (error) setError(error.message);
    setLista((data ?? []) as Pub[]);
  }, [vista]);
  useEffect(() => { cargar(); }, [cargar]);

  const cambiar = async (p: Pub, cambios: Partial<Pub>) => {
    setLista((l) => l?.map((x) => (x.id === p.id ? { ...x, ...cambios } : x)) ?? l);
    const { error } = await sb().from("mk_publicaciones").update({ ...cambios, actualizado: new Date().toISOString() }).eq("id", p.id);
    if (error) { setError(error.message); cargar(); }
  };
  const quitar = async (p: Pub) => {
    if (!confirm(`¿Quitar «${p.tema}»? No se publicará.`)) return;
    setLista((l) => l?.filter((x) => x.id !== p.id) ?? l);
    const { error } = await sb().from("mk_publicaciones").delete().eq("id", p.id);
    if (error) { setError(error.message); cargar(); }
  };
  const porAprobar = (lista ?? []).filter((p) => p.estado === "borrador");
  const aprobarTodas = async () => {
    if (!porAprobar.length || !confirm(`¿Aprobar las ${porAprobar.length} que esperan? Saldrán solas a su hora.`)) return;
    const ids = porAprobar.map((p) => p.id);
    setLista((l) => l?.map((x) => (ids.includes(x.id) ? { ...x, estado: "aprobada" } : x)) ?? l);
    const { error } = await sb().from("mk_publicaciones").update({ estado: "aprobada", actualizado: new Date().toISOString() }).in("id", ids);
    if (error) { setError(error.message); cargar(); }
  };

  const dias = new Map<string, Pub[]>();
  for (const p of lista ?? []) { const d = diaRD(p.fecha); dias.set(d, [...(dias.get(d) ?? []), p]); }

  return (
    <div className="va-seccion">
      <div className="seg" role="tablist" style={{ alignSelf: "stretch" }}>
        <button type="button" aria-pressed={vista === "proximas"} onClick={() => setVista("proximas")}>Próximas</button>
        <button type="button" aria-pressed={vista === "publicadas"} onClick={() => setVista("publicadas")}>Publicadas</button>
        <button type="button" aria-pressed={vista === "campanas"} onClick={() => setVista("campanas")}>Campañas</button>
      </div>
      {vista !== "campanas" && !creando && <button type="button" className="btn btn-azul" onClick={() => setCreando(true)}>✨ Crear con Valeria</button>}
      {creando && <CrearPieza cerrar={() => setCreando(false)} creada={() => { setVista("proximas"); cargar(); }} />}
      {vista === "campanas" && <Campanas />}
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      {vista !== "campanas" && porAprobar.length > 0 && (
        <div className="va-tarjeta va-alerta" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <span><b>{porAprobar.length} por aprobar</b><small className="suave" style={{ display: "block" }}>No salen hasta que las apruebes.</small></span>
          <button type="button" className="btn btn-azul" onClick={aprobarTodas}>Aprobar todas</button>
        </div>
      )}
      {vista !== "campanas" && !lista && <p className="suave">Cargando…</p>}
      {vista !== "campanas" && lista && lista.length === 0 && <p className="suave">{vista === "proximas" ? "No hay publicaciones programadas." : "Todavía no se ha publicado nada."}</p>}
      {vista !== "campanas" && [...dias].map(([dia, pubs]) => (
        <section key={dia} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="va-dia">{tituloDia(dia)}</h2>
          {pubs.map((p) => {
            const [estado, color] = ESTADO[p.estado] ?? [p.estado, "#9aa6bd"];
            const video = /\.mp4(\?|$)/.test(p.imagen ?? "");
            const abiertaEsta = abierta === p.id;
            return (
              <article key={p.id} className="va-tarjeta va-pub">
                <div style={{ display: "flex", gap: 12 }}>
                  {p.imagen && !video && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="va-mini-img" src={p.imagen} alt="" loading="lazy" onClick={() => setAbierta(abiertaEsta ? null : p.id)} />
                  )}
                  {video && <button type="button" className="va-mini-img va-mini-video" onClick={() => setAbierta(abiertaEsta ? null : p.id)} aria-label="Ver el video">🎬</button>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <small className="suave"><b style={{ color: "var(--texto)" }}>{hora(p.fecha)}</b> · {FORMATO[p.formato] ?? p.formato} · <span style={{ color }}>{estado}</span></small>
                    <b style={{ display: "block", marginTop: 2 }}>{p.tema}</b>
                    {p.estado === "publicada" && p.metricas && (
                      <small className="suave">👀 {num(p.metricas.alcance ?? 0)} · ❤️ {num((p.metricas.reacciones ?? 0) + (p.metricas.comentarios ?? 0) + (p.metricas.guardados ?? 0) + (p.metricas.compartidos ?? 0))} · 💬 {num(p.clics ?? 0)} a WhatsApp</small>
                    )}
                    {p.estado === "error" && p.error && <small style={{ color: "#FF8A80", display: "block" }}>{p.error.slice(0, 160)}</small>}
                    {p.promocion_auto && <small style={{ display: "block", color: p.promocion_auto.error ? "#FF8A80" : "#FBBF24" }}>
                      📣 {p.promocion_auto.error ? `No se pudo promocionar: ${p.promocion_auto.error.slice(0, 120)}` : p.promocion_auto.hecha ? "Promoción creada al publicarse" : `Se promociona al publicarse · US$${p.promocion_auto.diario}/día · ${p.promocion_auto.dias} días${p.promocion_auto.objetivo === "whatsapp" ? " · WhatsApp" : ""}`}
                    </small>}
                  </div>
                </div>
                {abiertaEsta && p.imagen && (video
                  ? <video src={p.imagen} controls playsInline preload="metadata" style={{ width: "100%", borderRadius: 12, maxHeight: 520, background: "#000" }} />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img src={p.imagen} alt="" style={{ width: "100%", borderRadius: 12 }} />)}
                {editando?.id === p.id ? (
                  <>
                    <textarea rows={8} value={editando.texto} onChange={(e) => setEditando({ id: p.id, texto: e.target.value })} aria-label="Texto de la publicación" />
                    <div className="va-acciones">
                      <button type="button" className="btn btn-azul" onClick={async () => { await cambiar(p, { texto: editando.texto }); setEditando(null); }}>Guardar</button>
                      <button type="button" className="btn btn-borde" onClick={() => setEditando(null)}>Cancelar</button>
                    </div>
                  </>
                ) : (
                  <p className={"va-texto" + (abiertaEsta ? " abierta" : "")} onClick={() => setAbierta(abiertaEsta ? null : p.id)}>{p.texto}</p>
                )}
                {vista === "publicadas" && (promo?.id === p.id
                  ? <Promocionar p={p} cerrar={() => setPromo(null)} />
                  : <div className="va-acciones"><button type="button" className="btn btn-borde" onClick={() => setPromo(p)}>📣 Promocionar</button></div>)}
                {vista === "proximas" && editando?.id !== p.id && (
                  <div className="va-acciones">
                    {p.estado === "borrador" && <button type="button" className="btn btn-azul" onClick={() => cambiar(p, { estado: "aprobada" })}>Aprobar</button>}
                    {p.estado === "aprobada" && <button type="button" className="btn btn-borde" onClick={() => cambiar(p, { estado: "borrador" })}>Detener</button>}
                    {(p.estado === "borrador" || p.estado === "aprobada" || p.estado === "error") && <button type="button" className="btn btn-borde" onClick={() => setEditando({ id: p.id, texto: p.texto })}>Editar texto</button>}
                    {p.estado !== "publicando" && <button type="button" className="btn btn-borde" style={{ color: "#FF8A80" }} onClick={() => quitar(p)}>Quitar</button>}
                  </div>
                )}
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

/* ---------------- Campañas: «Comenta …» en redes y envíos por WhatsApp ---------------- */
type Comenta = { id: string; palabra: string; sistema: string | null; meta: string; nota: string | null; activa: boolean; usos: number; creado: string };
type CampanaWa = { id: string; nombre: string | null; plantilla: string; estado: string; etiqueta: string | null; creado: string };
type Envio = { campana_id: string; estado: string; respondio: boolean | null };
const SISTEMA: Record<string, string> = { factpos: "FactPOS", facthome: "FactHome", fumipos: "FactServi", prezcio: "Prezcio" };
const META: Record<string, string> = { whatsapp: "conseguir su WhatsApp", demo: "agendar una demo", propuesta: "enviar una propuesta" };
const ESTADO_WA: Record<string, [string, string]> = { enviando: ["Enviando", "#8DB8FF"], terminada: ["Terminada", "#A3E635"], detenida: ["Detenida", "#FBBF24"] };

function Campanas() {
  const [comenta, setComenta] = useState<Comenta[] | null>(null);
  const [wa, setWa] = useState<CampanaWa[]>([]);
  const [envios, setEnvios] = useState<Envio[]>([]);
  const [prospectos, setProspectos] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [nueva, setNueva] = useState<{ palabra: string; sistema: string; meta: string; nota: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const [k, w, e, p] = await Promise.all([
      sb().from("mk_campanas").select("id,palabra,sistema,meta,nota,activa,usos,creado").order("creado", { ascending: false }),
      sb().from("mk_wa_campanas").select("id,nombre,plantilla,estado,etiqueta,creado").order("creado", { ascending: false }).limit(20),
      sb().from("mk_wa_envios").select("campana_id,estado,respondio").limit(5000),
      sb().from("prospectos").select("campana").not("campana", "is", null).limit(2000),
    ]);
    const err = k.error ?? w.error ?? e.error ?? p.error;
    if (err) setError(err.message);
    setComenta((k.data ?? []) as Comenta[]);
    setWa((w.data ?? []) as CampanaWa[]);
    setEnvios((e.data ?? []) as Envio[]);
    const cuenta: Record<string, number> = {};
    for (const x of (p.data ?? []) as { campana: string }[]) cuenta[x.campana.toUpperCase()] = (cuenta[x.campana.toUpperCase()] ?? 0) + 1;
    setProspectos(cuenta);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const alternar = async (k: Comenta) => {
    setComenta((l) => l?.map((x) => (x.id === k.id ? { ...x, activa: !x.activa } : x)) ?? l);
    const { error } = await sb().from("mk_campanas").update({ activa: !k.activa }).eq("id", k.id);
    if (error) { setError(error.message); cargar(); }
  };

  // La misma regla que en el portal: mayúsculas, sin tildes ni espacios, mínimo 3 letras.
  const limpia = (t: string) => t.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9Ñ]/g, "");
  const crear = async () => {
    if (!nueva) return;
    const palabra = limpia(nueva.palabra);
    if (palabra.length < 3) { setError("La palabra debe tener al menos 3 letras."); return; }
    if (comenta?.some((k) => k.palabra === palabra)) { setError(`Ya existe la campaña ${palabra}.`); return; }
    setGuardando(true); setError("");
    const { data: n } = await sb().from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
    const { error } = n ? await sb().from("mk_campanas").insert({ negocio_id: n.id, palabra, sistema: nueva.sistema || null, meta: nueva.meta, nota: nueva.nota.trim() || null })
      : { error: { message: "No hay negocio de marketing configurado." } };
    setGuardando(false);
    if (error) { setError(error.message); return; }
    setNueva(null); cargar();
  };

  if (!comenta) return <p className="suave">Cargando…</p>;
  return (
    <>
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      <h2 className="va-dia">«Comenta y te lo envío»</h2>
      <small className="suave" style={{ marginTop: -8 }}>Quien comenta la palabra en una publicación (o la escribe por mensaje) recibe el material por privado y entra como prospecto.</small>
      {!nueva && <button type="button" className="btn btn-azul" onClick={() => { setError(""); setNueva({ palabra: "", sistema: "factpos", meta: "demo", nota: "" }); }}>+ Nueva campaña</button>}
      {nueva && (
        <form className="va-tarjeta va-form" onSubmit={(e) => { e.preventDefault(); crear(); }}>
          <h2>Nueva campaña «Comenta»</h2>
          <label>Palabra que van a comentar
            <input value={nueva.palabra} autoFocus maxLength={20} placeholder="Ej.: FACTSERVI" autoCapitalize="characters"
              onChange={(e) => setNueva({ ...nueva, palabra: e.target.value })} />
            {nueva.palabra && <small className="suave">Quedará como <b>{limpia(nueva.palabra) || "…"}</b></small>}
          </label>
          <label>Sistema
            <select value={nueva.sistema} onChange={(e) => setNueva({ ...nueva, sistema: e.target.value })}>
              {Object.entries(SISTEMA).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              <option value="">Onetech (general)</option>
            </select>
          </label>
          <label>Qué busca Valeria después de enviar el material
            <select value={nueva.meta} onChange={(e) => setNueva({ ...nueva, meta: e.target.value })}>
              <option value="demo">Agendar una demostración</option>
              <option value="whatsapp">Conseguir su WhatsApp</option>
              <option value="propuesta">Enviar una propuesta</option>
            </select>
          </label>
          <label>Nota (opcional)
            <input value={nueva.nota} maxLength={120} placeholder="Ej.: para fumigadoras, campaña de enero" onChange={(e) => setNueva({ ...nueva, nota: e.target.value })} />
          </label>
          <small className="suave">Queda activa al guardar. Para usarla, termina una publicación con «Comenta {limpia(nueva.palabra) || "LA PALABRA"} y te lo envío por mensaje 📩».{!nueva.sistema ? " Sin sistema, Valeria conversa sin enviar material." : ""}</small>
          <div className="va-acciones">
            <button type="submit" className="btn btn-azul" disabled={guardando || limpia(nueva.palabra).length < 3}>{guardando ? "Guardando…" : "Crear campaña"}</button>
            <button type="button" className="btn btn-borde" onClick={() => setNueva(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {comenta.length === 0 && !nueva && <p className="suave">Todavía no hay campañas.</p>}
      {comenta.map((k) => (
        <article key={k.id} className={"va-tarjeta" + (k.activa ? "" : " va-apagada")}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="va-palabra">{k.palabra}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b>{k.sistema ? SISTEMA[k.sistema] ?? k.sistema : "Onetech"}</b>
              <small className="suave" style={{ display: "block" }}>Valeria busca {META[k.meta] ?? k.meta}</small>
            </span>
            <button type="button" role="switch" aria-checked={k.activa} className={"interruptor" + (k.activa ? " on" : "")} onClick={() => alternar(k)} aria-label={`${k.activa ? "Apagar" : "Encender"} ${k.palabra}`}><span className="perilla" /></button>
          </div>
          <div className="va-kpis" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
            <div className="va-kpi"><b>{num(k.usos)}</b><small>Pidieron el material</small></div>
            <div className="va-kpi"><b>{num(prospectos[k.palabra.toUpperCase()] ?? 0)}</b><small>Prospectos</small></div>
          </div>
          {k.nota && <small className="suave">{k.nota}</small>}
        </article>
      ))}

      <Promociones />

      <h2 className="va-dia">WhatsApp</h2>
      {wa.length === 0 && <p className="suave" style={{ margin: 0 }}>Todavía no hay campañas por WhatsApp. Cuando el número esté activo en la API, se envían desde el portal (Marketing › WhatsApp) y aquí ves cómo van.</p>}
      {wa.map((c) => {
        const de = envios.filter((x) => x.campana_id === c.id);
        const cuenta = (...e: string[]) => de.filter((x) => e.includes(x.estado)).length;
        const [estado, color] = ESTADO_WA[c.estado] ?? [c.estado, "#9aa6bd"];
        return (
          <article key={c.id} className="va-tarjeta">
            <span><b>{c.nombre || c.plantilla}</b>
              <small className="suave" style={{ display: "block" }}>{new Intl.DateTimeFormat("es-DO", { timeZone: TZ, day: "numeric", month: "long" }).format(new Date(c.creado))} · plantilla {c.plantilla}{c.etiqueta ? ` · grupo ${c.etiqueta}` : ""} · <span style={{ color }}>{estado}</span></small></span>
            <div className="va-kpis">
              <div className="va-kpi"><b>{num(cuenta("enviado", "entregado", "leido"))}</b><small>Enviados</small></div>
              <div className="va-kpi"><b>{num(cuenta("leido"))}</b><small>Leídos</small></div>
              <div className="va-kpi"><b>{num(de.filter((x) => x.respondio).length)}</b><small>Respondieron</small></div>
            </div>
            {cuenta("fallido") > 0 && <small style={{ color: "#FF8A80" }}>{cuenta("fallido")} no se pudieron enviar.</small>}
          </article>
        );
      })}
    </>
  );
}

/* ---------------- Crear con Valeria: una idea (escrita o dictada) → pieza lista en el calendario ---------------- */
const api = async <T,>(ruta: string, cuerpo: unknown): Promise<T> => {
  const { data } = await sb().auth.getSession();
  const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "No se pudo completar.");
  return d as T;
};
const IDEAS = ["Presenta FactServi a las fumigadoras", "Un consejo para cuadrar la caja sin errores", "Por qué un colmado necesita facturación e-CF", "Historia: ¿todavía cobras a mano?"];
const manana = () => `${new Date(Date.now() - 4 * 3600_000 + 86400_000).toISOString().slice(0, 10)}T12:30`;

function CrearPieza({ cerrar, creada }: { cerrar: () => void; creada: () => void }) {
  const [idea, setIdea] = useState("");
  const [formato, setFormato] = useState<"feed" | "historia" | "reel">("feed");
  const [fecha, setFecha] = useState(manana());
  const [ocupado, setOcupado] = useState("");
  const [error, setError] = useState("");
  const [pieza, setPieza] = useState<Pub | null>(null);
  const [cambio, setCambio] = useState("");
  const dictado = useDictado((t) => setIdea(t));

  const crear = async () => {
    setOcupado("Valeria está escribiendo…"); setError("");
    try {
      const r = await api<{ publicacion: Pub }>("/api/marketing/crear", { idea, formato, fecha: new Date(`${fecha}:00-04:00`).toISOString() });
      setPieza(r.publicacion); creada();
    } catch (e) { setError((e as Error).message); }
    setOcupado("");
  };
  const rehacer = async () => {
    if (!pieza) return;
    setOcupado("Reescribiendo…"); setError("");
    try { const r = await api<{ texto: string }>("/api/marketing/redactar", { id: pieza.id, indicacion: cambio }); setPieza({ ...pieza, texto: r.texto }); setCambio(""); }
    catch (e) { setError((e as Error).message); }
    setOcupado("");
  };
  const foto = async () => {
    if (!pieza) return;
    if (!confirm("¿Generar una foto con IA? Cuesta y cuenta para el tope de fotos del mes.")) return;
    setOcupado("Creando la foto… (hasta un minuto)"); setError("");
    try { const r = await api<{ imagen: string }>("/api/marketing/imagen", { id: pieza.id, tipo: "foto" }); setPieza({ ...pieza, imagen: r.imagen }); creada(); }
    catch (e) { setError((e as Error).message); }
    setOcupado("");
  };
  const estado = async (nuevo: "aprobada" | "borrador") => {
    if (!pieza) return;
    const { error } = await sb().from("mk_publicaciones").update({ estado: nuevo, actualizado: new Date().toISOString() }).eq("id", pieza.id);
    if (error) { setError(error.message); return; }
    setPieza({ ...pieza, estado: nuevo }); creada();
  };
  const descartar = async () => {
    if (!pieza || !confirm("¿Descartar esta pieza?")) return;
    await sb().from("mk_publicaciones").delete().eq("id", pieza.id);
    creada(); cerrar();
  };

  return (
    <section className="va-tarjeta va-form">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <h2>✨ Crear con Valeria</h2>
        <button type="button" className="ve-mini" onClick={cerrar} aria-label="Cerrar">×</button>
      </div>
      {!pieza && (
        <>
          <label>¿Qué quieres publicar?
            <span style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
              <textarea rows={3} value={idea} onChange={(e) => setIdea(e.target.value)} placeholder={dictado.escuchando ? "Te escucho…" : "Ej.: presenta Prezcio a los supermercados, que el cliente vea el precio solo"} style={{ flex: 1 }} />
              {dictado.disponible && <button type="button" className={"ve-mic" + (dictado.escuchando ? " activo" : "")} onClick={dictado.escuchando ? dictado.parar : dictado.empezar} aria-label={dictado.escuchando ? "Dejar de escuchar" : "Dictar la idea"}>{dictado.escuchando ? "■" : "🎤"}</button>}
            </span>
          </label>
          {dictado.error && <small style={{ color: "#FF8A80" }}>{dictado.error}</small>}
          {!idea && <div className="chips">{IDEAS.map((x) => <button key={x} type="button" onClick={() => setIdea(x)}>{x}</button>)}</div>}
          <div className="seg" role="group" aria-label="Formato">
            {([["feed", "Publicación"], ["historia", "Historia"], ["reel", "Reel"]] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={formato === v} onClick={() => setFormato(v)}>{n}</button>)}
          </div>
          <label>Cuándo sale
            <input type="datetime-local" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </label>
          <button type="button" className="btn btn-azul" disabled={!!ocupado || idea.trim().length < 4} onClick={crear}>{ocupado || "Crear"}</button>
          <small className="suave">Valeria escribe el texto con tu guía de marca y le pone la imagen de la marca (gratis). Queda por aprobar.</small>
        </>
      )}
      {pieza && (
        <>
          <div className={"va-previa-medio" + (pieza.formato === "feed" ? "" : " vertical")} style={{ borderRadius: 12, overflow: "hidden" }}>
            {pieza.imagen && (/\.mp4(\?|$)/.test(pieza.imagen)
              ? <video src={pieza.imagen} controls playsInline preload="metadata" />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={pieza.imagen} alt="" />)}
          </div>
          <b>{pieza.tema}</b>
          <p className="va-texto abierta" style={{ cursor: "default" }}>{pieza.texto}</p>
          <small className="suave">{tituloDia(diaRD(pieza.fecha))} · {hora(pieza.fecha)} · <span style={{ color: ESTADO[pieza.estado]?.[1] }}>{ESTADO[pieza.estado]?.[0] ?? pieza.estado}</span></small>
          <label>¿Algo que cambiar?
            <input value={cambio} onChange={(e) => setCambio(e.target.value)} placeholder="Ej.: más corto, menciona el precio, tono más cercano" />
          </label>
          {ocupado && <p role="status" className="suave" style={{ margin: 0 }}>{ocupado}</p>}
          <div className="va-acciones">
            <button type="button" className="btn btn-borde" disabled={!!ocupado} onClick={rehacer}>{cambio ? "Aplicar cambio" : "Otra versión"}</button>
            {pieza.formato !== "reel" && <button type="button" className="btn btn-borde" disabled={!!ocupado} onClick={foto}>Foto con IA</button>}
            {pieza.estado === "borrador"
              ? <button type="button" className="btn btn-azul" disabled={!!ocupado} onClick={() => estado("aprobada")}>Aprobar</button>
              : <button type="button" className="btn btn-borde" disabled={!!ocupado} onClick={() => estado("borrador")}>Detener</button>}
            <button type="button" className="btn btn-borde" style={{ color: "#FF8A80" }} disabled={!!ocupado} onClick={descartar}>Descartar</button>
          </div>
          <button type="button" className="btn btn-borde" onClick={() => { setPieza(null); setIdea(""); }}>Crear otra</button>
        </>
      )}
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
    </section>
  );
}

/* ---------------- Promocionar: anuncios de Meta con una publicación que ya salió ---------------- */
type CuentaAds = { moneda: string; activa: boolean; tope: number; pago: string | null; aviso: string | null; nombre: string; pagos: string };
type Promocion = { id: string; tema: string; objetivo: string; zona: string; presupuesto_diario: number; moneda: string; dias: number; inicio: string; fin: string; estado: string;
  gasto: number; alcance: number; impresiones: number; interacciones: number; clics: number; conversaciones?: number; error: string | null };
const dinero = (n: number, m: string) => `${m === "DOP" ? "RD$" : m === "USD" ? "US$" : `${m} `}${n.toLocaleString("es-DO", { maximumFractionDigits: 2 })}`;

function Promocionar({ p, cerrar }: { p: Pub; cerrar: () => void }) {
  const [info, setInfo] = useState<{ cuenta: CuentaAds; zonas: Record<string, string>; objetivos: Record<string, string> } | null>(null);
  const [objetivo, setObjetivo] = useState("whatsapp");
  const [zona, setZona] = useState("rd");
  const [diario, setDiario] = useState("");
  const [dias, setDias] = useState(5);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [listo, setListo] = useState(false);
  useEffect(() => {
    api<{ cuenta: CuentaAds; zonas: Record<string, string>; objetivos: Record<string, string> }>("/api/marketing/promocion", { accion: "cuenta" })
      .then((r) => { setInfo(r); setDiario(r.cuenta.moneda === "USD" ? "5" : "300"); }).catch((e) => setError((e as Error).message));
  }, []);
  const monto = Number(diario) || 0, total = monto * dias;
  const enviar = async () => {
    if (!info) return;
    if (!confirm(`¿Promocionar «${p.tema}» por ${dinero(monto, info.cuenta.moneda)} al día durante ${dias} días? Total máximo: ${dinero(total, info.cuenta.moneda)}. Se cobra a tu cuenta publicitaria.`)) return;
    setOcupado(true); setError("");
    try { await api("/api/marketing/promocion", { accion: "crear", publicacion: p.id, objetivo, zona, diario: monto, dias }); setListo(true); }
    catch (e) { setError((e as Error).message); }
    setOcupado(false);
  };
  if (listo) return (
    <div className="va-tarjeta" style={{ borderColor: "#A3E635" }}>
      <b>📣 Promoción creada</b>
      <small className="suave">Meta la revisa (normalmente minutos) y empieza a mostrarla. Ves cómo va en Publicaciones › Campañas › Promociones.</small>
      <button type="button" className="btn btn-borde" onClick={cerrar}>Listo</button>
    </div>
  );
  return (
    <div className="va-tarjeta va-form" style={{ background: "#0b0f17" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><b>📣 Promocionar</b><button type="button" className="ve-mini" onClick={cerrar} aria-label="Cerrar">×</button></div>
      {!info && !error && <small className="suave">Revisando tu cuenta publicitaria…</small>}
      {info?.cuenta.aviso && <p style={{ color: "#FBBF24", margin: 0 }}>{info.cuenta.aviso}</p>}
      {info && (!info.cuenta.pago || !info.cuenta.activa) && (
        <a className="btn btn-azul" href={info.cuenta.pagos} target="_blank" rel="noopener">💳 Agregar método de pago en Meta</a>
      )}
      {info && info.cuenta.activa && (
        <>
          <label>Objetivo
            <select value={objetivo} onChange={(e) => setObjetivo(e.target.value)}>{Object.entries(info.objetivos).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          </label>
          <label>Dónde
            <select value={zona} onChange={(e) => setZona(e.target.value)}>{Object.entries(info.zonas).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
          </label>
          <label>Presupuesto por día ({info.cuenta.moneda})
            <input type="number" inputMode="decimal" min={1} max={info.cuenta.tope} value={diario} onChange={(e) => setDiario(e.target.value)} />
          </label>
          <div className="chips" role="group" aria-label="Días">{[3, 5, 7, 14].map((d) => <button key={d} type="button" aria-pressed={dias === d} onClick={() => setDias(d)}>{d} días</button>)}</div>
          {objetivo === "whatsapp" && <small className="suave">El anuncio lleva el botón «Enviar mensaje»: abre un chat con el WhatsApp de Onetech, Valeria contesta al instante y guarda el prospecto.</small>}
          <small className="suave">Personas de 25 años en adelante; Meta busca a quienes más probablemente respondan. Total máximo: <b style={{ color: "var(--texto)" }}>{dinero(total, info.cuenta.moneda)}</b>{info.cuenta.pago ? ` · se cobra a ${info.cuenta.pago}` : ""}. <a href={info.cuenta.pagos} target="_blank" rel="noopener" style={{ color: "var(--azul-claro)" }}>Pagos en Meta</a></small>
          <button type="button" className="btn btn-azul" disabled={ocupado || monto <= 0 || monto > info.cuenta.tope} onClick={enviar}>{ocupado ? "Creando…" : `Promocionar por ${dinero(total, info.cuenta.moneda)}`}</button>
        </>
      )}
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      {error && <a className="btn btn-borde" href={info?.cuenta.pagos ?? "https://business.facebook.com/billing_hub/payment_settings/?asset_id=4083388711887386"} target="_blank" rel="noopener">Abrir pagos en Meta</a>}
    </div>
  );
}

function Promociones() {
  const [lista, setLista] = useState<Promocion[] | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => {
    api<{ promociones: Promocion[] }>("/api/marketing/promocion", { accion: "lista" }).then((r) => setLista(r.promociones)).catch((e) => { setError((e as Error).message); setLista([]); });
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cambiar = async (x: Promocion, accion: "pausar" | "reanudar") => {
    if (accion === "pausar" && !confirm("¿Pausar esta promoción? Deja de gastar al momento.")) return;
    try { await api("/api/marketing/promocion", { accion, id: x.id }); cargar(); } catch (e) { setError((e as Error).message); }
  };
  const EST: Record<string, [string, string]> = { activa: ["Activa", "#A3E635"], pausada: ["Pausada", "#FBBF24"], terminada: ["Terminada", "#9aa6bd"], error: ["Error", "#FF8A80"] };
  return (
    <>
      <h2 className="va-dia">Promociones (anuncios)</h2>
      {!lista && <p className="suave" style={{ margin: 0 }}>Cargando…</p>}
      {lista && lista.length === 0 && <p className="suave" style={{ margin: 0 }}>Todavía no hay promociones. En Publicaciones › Publicadas, toca «📣 Promocionar» en la que quieras impulsar.</p>}
      {error && <small style={{ color: "#FF8A80" }}>{error}</small>}
      {lista?.map((x) => {
        const [e, c] = EST[x.estado] ?? [x.estado, "#9aa6bd"];
        return (
          <article key={x.id} className="va-tarjeta">
            <span><b>{x.tema}</b><small className="suave" style={{ display: "block" }}>{dinero(x.presupuesto_diario, x.moneda)}/día · {x.dias} días · hasta {new Intl.DateTimeFormat("es-DO", { timeZone: TZ, day: "numeric", month: "short" }).format(new Date(x.fin))} · <span style={{ color: c }}>{e}</span></small></span>
            <div className="va-kpis">
              <div className="va-kpi"><b>{dinero(x.gasto, x.moneda)}</b><small>Gastado</small></div>
              <div className="va-kpi"><b>{num(x.alcance)}</b><small>Personas</small></div>
              {x.objetivo === "whatsapp"
                ? <div className="va-kpi"><b>{num(x.conversaciones ?? 0)}</b><small>Chats de WhatsApp{x.conversaciones ? ` · ${dinero(x.gasto / x.conversaciones, x.moneda)} c/u` : ""}</small></div>
                : <div className="va-kpi"><b>{num(x.interacciones || x.clics)}</b><small>Interacciones</small></div>}
            </div>
            {x.estado === "activa" && <div className="va-acciones"><button type="button" className="btn btn-borde" onClick={() => cambiar(x, "pausar")}>Pausar</button></div>}
            {x.estado === "pausada" && new Date(x.fin) > new Date() && <div className="va-acciones"><button type="button" className="btn btn-azul" onClick={() => cambiar(x, "reanudar")}>Reanudar</button></div>}
          </article>
        );
      })}
    </>
  );
}

/* ---------------- Gastos del mes: qué cuesta y qué no ---------------- */
type Gasto = { ia: { saldo: number; usado: number } | { error: string }; fotos: { limite: number; usadas: number } | null;
  whatsapp: { limite: number; usados: number; costo_usd: number; precio_usd: number } | null; promociones: Record<string, { gastado: number; comprometido: number }> };
type Desglose = { error?: string; desde?: string; total?: number; usos?: { nombre: string; costo: number; usos: number }[];
  modelos?: { nombre: string; costo: number; usos: number }[]; dias?: { dia: string; costo: number }[] };
/** Detalle del saldo de IA: en qué se gastó este mes, para ver si vale la pena. */
function DesgloseIa({ usd }: { usd: (n: number) => string }) {
  const [d, setD] = useState<Desglose | null>(null);
  useEffect(() => { api<Desglose>("/api/marketing/gastos", { desglose: true }).then(setD).catch((e) => setD({ error: (e as Error).message })); }, []);
  if (!d) return <small className="suave">Leyendo el reporte de Vercel…</small>;
  if (d.error) return <small style={{ color: "#FF8A80" }}>{d.error}</small>;
  const tope = Math.max(0.0001, ...(d.usos ?? []).map((u) => u.costo));
  const dias = d.dias ?? [];
  const tdia = Math.max(0.0001, ...dias.map((x) => x.costo));
  const fecha = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("es-DO", { day: "numeric", month: "short" });
  return (
    <div style={{ display: "grid", gap: 14, marginTop: 6 }}>
      <div><b style={{ fontSize: 22 }}>{usd(d.total ?? 0)}</b> <small className="suave">gastado en IA desde el {fecha(d.desde ?? "")}</small></div>
      <div style={{ display: "grid", gap: 8 }}>
        <small className="suave">En qué se usó</small>
        {(d.usos ?? []).length === 0 && <small className="suave">Todavía no hay gasto este mes.</small>}
        {(d.usos ?? []).map((u) => (
          <div key={u.nombre} style={{ display: "grid", gap: 3 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
              <span>{u.nombre}</span>
              <span><b>{usd(u.costo)}</b>{u.usos ? <small className="suave"> · {u.usos} {u.usos === 1 ? "vez" : "veces"} · US${(u.costo / u.usos).toFixed(u.costo / u.usos < 0.01 ? 4 : 3)} c/u</small> : null}</span>
            </div>
            <div style={{ height: 6, borderRadius: 3, background: "rgba(255,255,255,.08)" }}><div style={{ height: 6, borderRadius: 3, width: `${Math.max(2, (u.costo / tope) * 100)}%`, background: "#4C8DFF" }} /></div>
          </div>
        ))}
      </div>
      {(d.modelos ?? []).length > 0 && (
        <div style={{ display: "grid", gap: 4 }}>
          <small className="suave">Por modelo</small>
          {(d.modelos ?? []).map((m) => <div key={m.nombre} style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}><span>{m.nombre}</span><span>{usd(m.costo)} <small className="suave">· {m.usos}</small></span></div>)}
        </div>
      )}
      {dias.length > 1 && (
        <div style={{ display: "grid", gap: 4 }}>
          <small className="suave">Por día</small>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 60 }}>
            {dias.map((x) => <div key={x.dia} title={`${fecha(x.dia)}: ${usd(x.costo)}`} style={{ flex: 1, height: `${Math.max(3, (x.costo / tdia) * 100)}%`, background: "#4C8DFF", borderRadius: 2 }} />)}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}><small className="suave">{fecha(dias[0].dia)}</small><small className="suave">{fecha(dias.at(-1)!.dia)}</small></div>
        </div>
      )}
      <small className="suave" style={{ lineHeight: 1.5 }}>El chat con clientes y la planificación usan Groq gratis primero; aquí solo aparece lo que pasó a Claude o a las fotos, imágenes y videos con IA.</small>
    </div>
  );
}

function Gastos() {
  const [g, setG] = useState<Gasto | null>(null);
  const [error, setError] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [detalle, setDetalle] = useState(false);
  useEffect(() => { api<Gasto>("/api/marketing/gastos", {}).then(setG).catch((e) => setError((e as Error).message)); }, []);
  const usd = (n: number) => `US$${n.toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const promos = Object.entries(g?.promociones ?? {});
  return (
    <section className="va-tarjeta">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <h2>💳 Gastos del mes</h2>
        <button type="button" className="ve-mini" onClick={() => setAbierto(!abierto)}>{abierto ? "Ocultar" : "Qué es gratis"}</button>
      </div>
      {error && <small style={{ color: "#FF8A80" }}>{error}</small>}
      {!g && !error && <small className="suave">Cargando…</small>}
      {g && (
        <div className="va-kpis" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
          <button type="button" className="va-kpi" onClick={() => setDetalle(!detalle)} style={{ textAlign: "left", cursor: "pointer", font: "inherit", color: "inherit", outline: detalle ? "2px solid #4C8DFF" : undefined }}>{"error" in g.ia ? <><b>—</b><small>Crédito de IA: no se pudo leer</small></> : <><b>{usd(g.ia.saldo)}</b><small>Saldo de IA · usado en total {usd(g.ia.usado)} · {detalle ? "ocultar" : "ver en qué ›"}</small></>}</button>
          <div className="va-kpi"><b>{g.fotos ? `${g.fotos.usadas} / ${g.fotos.limite}` : "—"}</b><small>Fotos con IA este mes</small></div>
          <div className="va-kpi"><b>{g.whatsapp ? usd(g.whatsapp.costo_usd) : "—"}</b><small>WhatsApp: {g.whatsapp ? `${g.whatsapp.usados} de ${g.whatsapp.limite} mensajes` : "sin número activo"}</small></div>
          <div className="va-kpi"><b>{promos.length ? promos.map(([m, x]) => dinero(x.gastado, m)).join(" + ") : dinero(0, "DOP")}</b><small>Promociones (gastado){promos.some(([, x]) => x.comprometido > x.gastado) ? ` · hasta ${promos.map(([m, x]) => dinero(x.comprometido, m)).join(" + ")}` : ""}</small></div>
        </div>
      )}
      {detalle && <DesgloseIa usd={usd} />}
      {abierto && (
        <small className="suave" style={{ lineHeight: 1.5 }}>
          <b style={{ color: "var(--texto)" }}>Gratis:</b> publicar en Facebook e Instagram, responder mensajes y comentarios, responder por WhatsApp a quien te escribe (24 horas), las imágenes con diseño de marca, la voz de Valeria y Groq en su plan gratis.<br />
          <b style={{ color: "var(--texto)" }}>Cuesta:</b> fotos con IA y textos con Claude (del saldo de IA de Vercel), cada mensaje de campaña por WhatsApp (~US$0.085) y las promociones (lo que tú elijas).
        </small>
      )}
    </section>
  );
}
