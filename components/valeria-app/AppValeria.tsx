"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { PuertaPortal } from "@/components/tienda/Admin";
import Prospectos from "@/components/tienda/admin/Prospectos";
import ValeriaEquipo from "@/components/tienda/admin/ValeriaEquipo";
import { ABIERTOS, TEMPERATURAS } from "@/lib/prospectos";

type Pantalla = "inicio" | "publicaciones" | "prospectos" | "valeria";
type Pub = { id: string; fecha: string; estado: string; formato: string; tema: string; texto: string; imagen: string | null; redes: string[]; error: string | null; clics: number | null;
  metricas: { alcance?: number; reacciones?: number; comentarios?: number; guardados?: number; compartidos?: number } | null };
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
    return (["inicio", "publicaciones", "prospectos", "valeria"].includes(p ?? "") ? p : "inicio") as Pantalla;
  });
  useEffect(() => { sb().rpc("mi_rol").then(({ data }) => setRol((data as string) ?? "ventas")); }, []);
  const ir = useCallback((p: Pantalla) => { setPantalla(p); window.scrollTo({ top: 0 }); history.replaceState(null, "", p === "inicio" ? "/valeria" : `/valeria?p=${p}`); }, []);
  if (!rol) return <div className="va"><p className="suave" style={{ padding: 24 }}>Cargando…</p></div>;
  const total = rol === "total";
  const tabs: [Pantalla, string, string][] = total
    ? [["inicio", "Inicio", "🏠"], ["publicaciones", "Publicaciones", "🗓️"], ["prospectos", "Prospectos", "🎯"], ["valeria", "Valeria", "💬"]]
    : [["inicio", "Inicio", "🏠"], ["prospectos", "Prospectos", "🎯"], ["valeria", "Valeria", "💬"]];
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
      sb().from("mk_publicaciones").select("id,fecha,estado,formato,tema,texto,imagen,redes,error,clics,metricas").eq("negocio_id", n.id)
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
              <Kpi n={embudo?.interacciones} t="Interacciones" />
              <Kpi n={embudo?.clics} t="Clics a WhatsApp" />
              <Kpi n={embudo?.conversaciones} t="Conversaciones" />
              <Kpi n={pros ? semana : undefined} t="Prospectos nuevos" />
              <Kpi n={embudo?.demos} t="Demos" />
            </div>
            {embudo && <small className="suave">{embudo.publicaciones} publicaciones en la semana.</small>}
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

function Kpi({ n, t }: { n?: number; t: string }) {
  return <div className="va-kpi"><b>{n === undefined ? "…" : num(n)}</b><small>{t}</small></div>;
}

/* ---------------- Publicaciones: aprobar, corregir o quitar desde el celular ---------------- */
function Publicaciones() {
  const [vista, setVista] = useState<"proximas" | "publicadas" | "campanas">("proximas");
  const [lista, setLista] = useState<Pub[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    if (vista === "campanas") return;
    setLista(null);
    const { data: n } = await sb().from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
    if (!n) { setLista([]); return; }
    let q = sb().from("mk_publicaciones").select("id,fecha,estado,formato,tema,texto,imagen,redes,error,clics,metricas").eq("negocio_id", n.id);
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
const SISTEMA: Record<string, string> = { factpos: "FactPOS", facthome: "FactHome", fumipos: "FumiPOS", prezcio: "Prezcio" };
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
            <input value={nueva.palabra} autoFocus maxLength={20} placeholder="Ej.: FUMIPOS" autoCapitalize="characters"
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
