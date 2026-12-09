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
              <div key={p.id} className="va-linea">
                <span className="va-hora">{tituloDia(diaRD(p.fecha))}<br /><b>{hora(p.fecha)}</b></span>
                <span style={{ flex: 1, minWidth: 0 }}><b className="va-corta">{p.tema}</b><small className="suave">{FORMATO[p.formato] ?? p.formato} · <span style={{ color: ESTADO[p.estado]?.[1] }}>{ESTADO[p.estado]?.[0] ?? p.estado}</span></small></span>
              </div>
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
      <button type="button" className="va-tarjeta va-hoy" onClick={() => ir("valeria")}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/valeria/avatar" alt="" width={44} height={44} style={{ borderRadius: "50%" }} />
        <span><b>Pregúntale a Valeria</b><small>{total ? "«¿Cómo vamos esta semana?», «haz un post de FactPOS para mañana»" : "«¿A quién llamo hoy?», «redacta un seguimiento por WhatsApp»"}</small></span>
        <span aria-hidden className="va-flecha">›</span>
      </button>
    </div>
  );
}

function Kpi({ n, t }: { n?: number; t: string }) {
  return <div className="va-kpi"><b>{n === undefined ? "…" : num(n)}</b><small>{t}</small></div>;
}

/* ---------------- Publicaciones: aprobar, corregir o quitar desde el celular ---------------- */
function Publicaciones() {
  const [vista, setVista] = useState<"proximas" | "publicadas">("proximas");
  const [lista, setLista] = useState<Pub[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [editando, setEditando] = useState<{ id: string; texto: string } | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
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
      </div>
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      {porAprobar.length > 0 && (
        <div className="va-tarjeta va-alerta" style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <span><b>{porAprobar.length} por aprobar</b><small className="suave" style={{ display: "block" }}>No salen hasta que las apruebes.</small></span>
          <button type="button" className="btn btn-azul" onClick={aprobarTodas}>Aprobar todas</button>
        </div>
      )}
      {!lista && <p className="suave">Cargando…</p>}
      {lista && lista.length === 0 && <p className="suave">{vista === "proximas" ? "No hay publicaciones programadas." : "Todavía no se ha publicado nada."}</p>}
      {[...dias].map(([dia, pubs]) => (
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
