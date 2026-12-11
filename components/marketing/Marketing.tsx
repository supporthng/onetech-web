"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { sb, useSesion } from "@/lib/sesion";
import { WhatsApp } from "@/components/marketing/WhatsApp";
import { ETAPAS, etapaDe, type Lanzamientos } from "@/lib/marketing-etapas";

type Negocio = { id: string; nombre: string; descripcion: string; publico: string; tono: string; productos: string; llamado: string; hashtags: string; evitar: string; estilo_imagen: string; responder?: boolean; responder_comentarios?: boolean; piloto?: boolean; piloto_auto?: boolean; piloto_feed?: number; piloto_historias?: number; piloto_reels?: number; piloto_enfoque?: string; piloto_indicaciones?: string; piloto_ultimo?: string | null; publicar_pausado?: boolean; tope_diario?: number; fotos_ia_mes?: number; lanzamientos?: Lanzamientos | null };
type Conexion = { negocio_id: string; page_id: string; page_nombre: string; ig_id: string | null; ig_usuario: string | null; conectado: string };
type Pub = { id: string; negocio_id: string; fecha: string; redes: string[]; tema: string; texto: string; prompt_imagen: string; imagen: string | null; imagenes?: string[]; formato?: string; festivo?: string | null; clics?: number; metricas?: Record<string, number> | null; estado: string; resultado: Record<string, string>; error: string | null };

const ESTADO: Record<string, [string, string]> = {
  borrador: ["Borrador", "e-nuevo"], aprobada: ["Aprobada · se publica sola", "e-preparando"], publicando: ["Publicando…", "e-preparando"],
  publicada: ["Publicada", "e-pagado"], error: ["Error", "e-cancelado"],
};
const hoy = () => new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
const local = (iso: string) => { const d = new Date(new Date(iso).getTime() - 4 * 3600000); return d.toISOString().slice(0, 16); };
const desdeLocal = (v: string) => new Date(`${v}:00-04:00`).toISOString();
const dia = (iso: string) => new Date(iso).toLocaleDateString("es-DO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Santo_Domingo" });
const hora = (iso: string) => new Date(iso).toLocaleTimeString("es-DO", { hour: "numeric", minute: "2-digit", timeZone: "America/Santo_Domingo" });

async function api<T>(ruta: string, cuerpo: object): Promise<T> {
  const { data } = await sb().auth.getSession();
  const r = await fetch(ruta, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
  return d as T;
}

export default function Marketing() {
  const sesion = useSesion();
  const [total, setTotal] = useState<boolean | null>(null);
  useEffect(() => { if (sesion) sb().rpc("es_admin_total").then(({ data }) => setTotal(!!data)); }, [sesion]);
  if (sesion === undefined || (sesion && total === null)) return <p className="suave">Cargando…</p>;
  if (!sesion) return <div className="tarjeta" style={{ padding: 24, maxWidth: 480, gap: 12 }}><b>Marketing con IA</b><p className="suave" style={{ margin: 0 }}>Entra con tu cuenta de administrador.</p><Link className="btn btn-azul" href="/admin?sitio=1" style={{ alignSelf: "flex-start" }}>Entrar</Link></div>;
  if (!total) return <p>Esta sección es solo para administradores con acceso total.</p>;
  return <Panel />;
}

/** El panel de Marketing; en el portal va como pestaña, sin su propio encabezado. */
export function Panel({ enPortal = false }: { enPortal?: boolean }) {
  const [negocios, setNegocios] = useState<Negocio[]>([]);
  const [actual, setActual] = useState<string>("");
  const [conexion, setConexion] = useState<Conexion | null>(null);
  const [vista, setVista] = useState<"agente" | "embudo" | "calendario" | "perfil" | "estudio" | "biblioteca" | "carrusel" | "campanas" | "analiticas" | "whatsapp">("calendario");
  const [aviso, setAviso] = useState("");
  const [manual, setManual] = useState(false);
  const [tokenManual, setTokenManual] = useState("");
  const [listaManual, setListaManual] = useState<{ id: string; nombre: string; igUsuario: string | null }[] | null>(null);
  const q = useSearchParams(), router = useRouter();
  const [estado, setEstado] = useState<Estado | null>(null);
  useEffect(() => { api<Estado>("/api/marketing/estado", {}).then(setEstado).catch(() => {}); }, []);

  const cargar = useCallback(async () => {
    const { data } = await sb().from("mk_negocios").select("*").order("creado");
    const l = (data ?? []) as Negocio[];
    setNegocios(l); setActual((a) => a || l[0]?.id || "");
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cargarConexion = useCallback(async () => {
    if (!actual) return;
    const { data } = await sb().from("mk_conexiones").select("*").eq("negocio_id", actual).maybeSingle();
    setConexion(data as Conexion | null);
  }, [actual]);
  useEffect(() => { cargarConexion(); }, [cargarConexion]);
  useEffect(() => { if (q.get("meta") === "error") setAviso(q.get("motivo") ?? "No se pudo conectar."); }, [q]);
  const negocio = negocios.find((n) => n.id === actual);

  async function conectar() {
    try { const { url } = await api<{ url: string }>("/api/marketing/meta/inicio", { negocio: actual }); location.href = url; }
    catch (e) { setAviso((e as Error).message); }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {!enPortal && (
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "flex-end" }}>
        <div><p className="ceja">Onetech · beta</p><h1 className="h2" style={{ margin: "6px 0 0" }}>Marketing con IA</h1></div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {negocios.length > 1 && <select className="select-admin" value={actual} onChange={(e) => setActual(e.target.value)} aria-label="Negocio">{negocios.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}</select>}
          <a href={process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "https://portal.onetechrd.com" : "/admin"} className="btn btn-borde">Portal</a>
        </div>
      </div>
      )}
      {enPortal && negocios.length > 1 && <select className="select-admin" style={{ alignSelf: "flex-start" }} value={actual} onChange={(e) => setActual(e.target.value)} aria-label="Negocio">{negocios.map((n) => <option key={n.id} value={n.id}>{n.nombre}</option>)}</select>}
      {estado && !estado.secreto && <AjusteClave estado={estado} listo={setEstado} />}

      <div className="tarjeta conexion-mk">
        {conexion ? (
          <>
            <span><b>Conectado:</b> Facebook «{conexion.page_nombre}»{conexion.ig_usuario ? ` · Instagram @${conexion.ig_usuario}` : " · sin Instagram profesional vinculado"}</span>
            <button className="btn btn-borde" onClick={conectar}>Cambiar o reconectar</button>
          </>
        ) : (
          <>
            <span>Conecta la página de Facebook (y su Instagram) de {negocio?.nombre ?? "tu negocio"} para publicar desde aquí.</span>
            <button className="btn btn-azul" onClick={conectar}>Conectar Facebook e Instagram</button>
          </>
        )}
      </div>
      <button className="enlace" onClick={() => setManual(!manual)}>{manual ? "Ocultar conexión con token" : "¿El botón de Meta no funciona? Conectar con un token"}</button>
      {manual && !listaManual && (
        <div className="tarjeta" style={{ padding: 20, gap: 10 }}>
          <b>Conectar con un token de Meta</b>
          <ol className="suave" style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
            <li>Abre <a href="https://developers.facebook.com/tools/explorer/" target="_blank" rel="noopener">el Explorador de la API Graph</a> y elige tu app a la derecha.</li>
            <li>En «Usuario o página» deja «Token de usuario» y agrega los permisos: pages_show_list, pages_read_engagement, pages_manage_posts, business_management, instagram_basic, instagram_content_publish, pages_messaging, pages_manage_metadata, pages_manage_engagement, pages_read_user_content, read_insights, instagram_manage_messages, instagram_manage_comments, instagram_manage_insights.</li>
            <li>Toca «Generate Access Token», elige tu página y tu Instagram, y copia el token.</li>
          </ol>
          <div className="fila-edit">
            <input aria-label="Token" placeholder="Pega aquí el token (empieza con EAA…)" value={tokenManual} onChange={(e) => setTokenManual(e.target.value)} />
            <button className="btn btn-azul" disabled={tokenManual.length < 20} onClick={async () => {
              try { const r = await api<{ paginas: { id: string; nombre: string; igUsuario: string | null }[] }>("/api/marketing/meta/token", { negocio: actual, token: tokenManual }); setListaManual(r.paginas); setTokenManual(""); }
              catch (e) { setAviso((e as Error).message); }
            }}>Buscar mis páginas</button>
          </div>
          <small className="suave">El token no se guarda: se usa una sola vez para obtener la llave permanente de tu página.</small>
        </div>
      )}
      {(q.get("meta") === "elegir" || listaManual) && <Elegir lista={listaManual ?? undefined} alListo={(m) => { setAviso(m); setListaManual(null); setManual(false); cargarConexion(); router.replace(enPortal ? "/" : "/marketing"); }} />}
      {aviso && <p role="status" className="aviso-mk">{aviso} <button className="enlace" onClick={() => setAviso("")}>Cerrar</button></p>}

      <div className="seg pestanas mk-navegacion" role="group" aria-label="Secciones de marketing">
        <button type="button" aria-pressed={vista === "agente"} onClick={() => setVista("agente")}>Valeria · Marketing {negocio?.piloto ? "· activa" : ""}</button>
        <button type="button" aria-pressed={vista === "analiticas"} onClick={() => setVista("analiticas")}>Analíticas</button>
        <button type="button" aria-pressed={vista === "embudo"} onClick={() => setVista("embudo")}>📈 Embudo</button>
        <button type="button" aria-pressed={vista === "calendario"} onClick={() => setVista("calendario")}>Calendario</button>
        <button type="button" aria-pressed={vista === "estudio"} onClick={() => setVista("estudio")}>Estudio creativo</button>
        <button type="button" aria-pressed={vista === "campanas"} onClick={() => setVista("campanas")}>Campañas</button>
        <button type="button" aria-pressed={vista === "whatsapp"} onClick={() => setVista("whatsapp")}>💬 WhatsApp</button>
        <button type="button" aria-pressed={vista === "carrusel"} onClick={() => setVista("carrusel")}>Carruseles</button>
        <button type="button" aria-pressed={vista === "biblioteca"} onClick={() => setVista("biblioteca")}>Biblioteca</button>
        <button type="button" aria-pressed={vista === "perfil"} onClick={() => setVista("perfil")}>Perfil de la marca</button>
      </div><style jsx>{`
        .mk-navegacion { display: flex; flex-wrap: wrap; gap: 6px; width: 100%; min-width: 0; overflow: visible; }
        .mk-navegacion button { white-space: normal; min-height: 44px; }
        @media (max-width: 640px) {
          .mk-navegacion { display: grid; grid-template-columns: repeat(2,minmax(0,1fr)); box-sizing: border-box; }
          .mk-navegacion button { width: 100%; min-width: 0; text-align: center; padding: 10px 6px; }
        }
      `}</style>
      {negocio && vista === "calendario" && <Calendario key={negocio.id} negocio={negocio} conectado={!!conexion} igListo={!!conexion?.ig_id} />}
      {negocio && vista === "estudio" && <Estudio key={negocio.id} negocio={negocio} conectado={!!conexion} igListo={!!conexion?.ig_id} />}
      {negocio && vista === "campanas" && <PlanCampana key={negocio.id} negocio={negocio} />}
      {negocio && vista === "carrusel" && <Carruseles key={negocio.id} negocio={negocio} />}
      {negocio && vista === "biblioteca" && <Biblioteca key={negocio.id} negocio={negocio} />}
      {negocio && vista === "perfil" && <Perfil n={negocio} guardado={cargar} />}
      {negocio && vista === "analiticas" && <Analiticas key={negocio.id} negocio={negocio} />}
      {negocio && vista === "embudo" && <Embudo n={negocio} />}
      {negocio && vista === "whatsapp" && <WhatsApp key={negocio.id} negocio={negocio.id} limiteInicial={(negocio as { wa_mensajes_mes?: number }).wa_mensajes_mes} />}
      {negocio && vista === "agente" && <Agente n={negocio} conectado={!!conexion} guardado={cargar} />}
    </div>
  );
}

type Estado = { secreto: boolean; secretoConfigurado: boolean; secretoCorto?: boolean; meta: boolean };

/** La clave compartida ONETECH_VENTAS_SECRETO: se genera en este navegador (no se envía a ningún lado) y se pega en Vercel. */
function AjusteClave({ estado, listo }: { estado: Estado; listo: (e: Estado) => void }) {
  const [clave, setClave] = useState("");
  const [msg, setMsg] = useState("");
  const generar = () => { const b = new Uint8Array(32); crypto.getRandomValues(b); setClave(Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")); };
  return (
    <div className="tarjeta" style={{ padding: 18, gap: 10, borderColor: "#FBBF24" }}>
      <b style={{ color: "#FBBF24" }}>Falta la clave de ventas del sitio</b>
      <span className="suave">Sin la variable <code>ONETECH_VENTAS_SECRETO</code> no salen las publicaciones programadas, no se confirman los pagos de la tienda ni se activan solas las licencias vendidas.</span>
      {!estado.secretoConfigurado || estado.secretoCorto ? (<>
        <ol style={{ margin: 0, paddingLeft: 20, display: "grid", gap: 6, color: "var(--texto-2)" }}>
          <li>Si ya existe en Vercel en FactPOS, FactServi o Prezcio, copia ese mismo valor. Si no, genera una aquí: <button className="btn btn-borde" style={{ minHeight: 34, marginLeft: 6 }} onClick={generar}>Generar clave</button></li>
          {clave && <li><code style={{ wordBreak: "break-all", userSelect: "all" }}>{clave}</code> <button className="btn btn-borde" style={{ minHeight: 34, marginLeft: 6 }} onClick={() => navigator.clipboard.writeText(clave).then(() => setMsg("Copiada."))}>Copiar</button></li>}
          <li>En Vercel, en el proyecto de onetechrd.com (y en FactPOS, FactServi y Prezcio): <b>Settings → Environment Variables → Add</b>, nombre <code>ONETECH_VENTAS_SECRETO</code>, el valor, ambiente <b>Production</b>. Luego <b>Redeploy</b>.</li>
          <li>Vuelve aquí y recarga: te saldrá el botón para activarla.</li>
        </ol>
      </>) : (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <span className="suave">El sitio ya tiene la clave, falta registrarla.</span>
          <button className="btn btn-azul" onClick={async () => { try { listo(await api<Estado>("/api/marketing/estado", { registrar: true })); } catch (e) { setMsg((e as Error).message); } }}>Activar la clave</button>
        </div>
      )}
      {msg && <span role="status">{msg}</span>}
    </div>
  );
}

function Elegir({ alListo, lista }: { alListo: (m: string) => void; lista?: { id: string; nombre: string; igUsuario: string | null }[] }) {
  const [paginas, setPaginas] = useState<{ id: string; nombre: string; igUsuario: string | null }[]>(lista ?? []);
  const [error, setError] = useState("");
  useEffect(() => {
    if (lista) return;
    const c = document.cookie.split("; ").find((x) => x.startsWith("mk_lista="));
    try { if (c) setPaginas(JSON.parse(atob(c.slice(9).replace(/-/g, "+").replace(/_/g, "/")))); } catch { setError("No se pudo leer la lista de páginas."); }
  }, [lista]);
  return (
    <div className="tarjeta" style={{ padding: 20, gap: 10, borderColor: "var(--azul)" }}>
      <b>¿Qué página quieres conectar?</b>
      {paginas.map((p) => (
        <button key={p.id} className="fila-admin" onClick={async () => {
          try { const r = await api<{ pagina: string; instagram: string | null }>("/api/marketing/meta/elegir", { pagina: p.id }); alListo(`Conectado a «${r.pagina}»${r.instagram ? ` y @${r.instagram}` : ""}.`); }
          catch (e) { setError((e as Error).message); }
        }}>
          <span style={{ flex: 1, textAlign: "left" }}><b>{p.nombre}</b><small className="suave" style={{ display: "block" }}>{p.igUsuario ? `Instagram @${p.igUsuario}` : "Sin Instagram profesional vinculado"}</small></span>
        </button>
      ))}
      {!paginas.length && !error && <p className="suave" style={{ margin: 0 }}>Cargando páginas…</p>}
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
    </div>
  );
}

/* ---------------- Calendario ---------------- */
function Calendario({ negocio, conectado, igListo }: { negocio: Negocio; conectado: boolean; igListo: boolean }) {
  const [lista, setLista] = useState<Pub[]>([]);
  const [desde, setDesde] = useState(hoy());
  const [cantidad, setCantidad] = useState(5);
  const [historias, setHistorias] = useState(3);
  const [enfoque, setEnfoque] = useState("estrategia");
  const [indicaciones, setIndicaciones] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [ver, setVer] = useState<"proximas" | "publicadas">("proximas");
  const cargar = useCallback(async () => {
    const { data } = await sb().from("mk_publicaciones").select("*").eq("negocio_id", negocio.id).order("fecha").limit(300);
    setLista((data ?? []) as Pub[]);
  }, [negocio.id]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 30000); return () => clearInterval(t); }, [cargar]);

  const visibles = lista.filter((p) => (ver === "publicadas" ? p.estado === "publicada" : p.estado !== "publicada"));
  const grupos = useMemo(() => {
    const g = new Map<string, Pub[]>();
    for (const p of ver === "publicadas" ? [...visibles].reverse() : visibles) { const k = dia(p.fecha); g.set(k, [...(g.get(k) ?? []), p]); }
    return [...g.entries()];
  }, [visibles, ver]);

  async function generar() {
    setOcupado(true); setAviso("La IA está escribiendo las publicaciones… tarda menos de un minuto.");
    try { const r = await api<{ publicaciones: Pub[] }>("/api/marketing/plan", { negocio: negocio.id, desde, cantidad, historias, enfoque, indicaciones }); setAviso(`Listo: ${r.publicaciones.length} borradores. Revísalos, crea las imágenes y apruébalos.`); setIndicaciones(""); cargar(); }
    catch (e) { setAviso((e as Error).message); }
    setOcupado(false);
  }

  async function fiestas() {
    setOcupado(true); setAviso("Valeria está preparando las felicitaciones…");
    try { const r = await api<{ publicaciones: Pub[] }>("/api/marketing/festivos", { negocio: negocio.id, dias: 60 }); setAviso(r.publicaciones.length ? `Listo: ${r.publicaciones.length} felicitaciones con Valeria. Crea la imagen de cada una y apruébalas.` : "Las fechas especiales de los próximos 60 días ya tienen su publicación."); cargar(); }
    catch (e) { setAviso((e as Error).message); }
    setOcupado(false);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="tarjeta" style={{ padding: 20, gap: 12 }}>
        <b>Crear publicaciones con IA</b>
        <div className="fila-edit">
          <label className="campo-form" style={{ flex: "0 0 auto" }}>Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="campo-form" style={{ flex: "0 0 auto" }}>Publicaciones<select value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>{[0, 3, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="campo-form" style={{ flex: "0 0 auto" }}>Sobre<select value={enfoque} onChange={(e) => setEnfoque(e.target.value)}><option value="estrategia">Calendario semanal (recomendado)</option><option value="mezcla">Onetech y los sistemas</option><option value="marca">Onetech (empresa y servicios)</option><option value="productos">Solo los sistemas</option></select></label>
          <label className="campo-form" style={{ flex: "0 0 auto" }}>Historias<select value={historias} onChange={(e) => setHistorias(Number(e.target.value))}>{[0, 3, 5, 7, 10, 14].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label className="campo-form" style={{ flex: "1 1 260px" }}>Indicaciones (opcional)<input value={indicaciones} onChange={(e) => setIndicaciones(e.target.value)} placeholder="Ej.: esta semana enfócate en Prezcio y en las ofertas de Navidad" /></label>
        </div>
        <div className="fila-edit"><button className="btn btn-azul" disabled={ocupado} onClick={generar}>{ocupado ? "Creando…" : "Crear borradores"}</button>
        <button className="btn btn-borde" disabled={ocupado} onClick={fiestas}>🎉 Fechas especiales (próximos 60 días)</button></div>
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>

      <div className="fila-edit">
        <div className="seg" role="tablist">
          <button type="button" aria-pressed={ver === "proximas"} onClick={() => setVer("proximas")}>Por publicar ({lista.filter((p) => p.estado !== "publicada").length})</button>
          <button type="button" aria-pressed={ver === "publicadas"} onClick={() => setVer("publicadas")}>Publicadas ({lista.filter((p) => p.estado === "publicada").length})</button>
        </div>
        <button className="btn btn-borde" onClick={cargar}>Actualizar</button>
      </div>

      {grupos.length === 0 && <p className="suave">{ver === "proximas" ? "No hay publicaciones pendientes. Crea borradores con la IA." : "Todavía no se ha publicado nada."}</p>}
      {grupos.map(([d, ps]) => (
        <div key={d} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <b className="dia-mk">{d}</b>
          {ps.map((p) => <Tarjeta key={p.id} p={p} conectado={conectado} igListo={igListo} recargar={cargar} />)}
        </div>
      ))}
    </div>
  );
}

function Tarjeta({ p, conectado, igListo, recargar }: { p: Pub; conectado: boolean; igListo: boolean; recargar: () => void }) {
  const [f, setF] = useState(p);
  const [cambio, setCambio] = useState("");
  const [ocupado, setOcupado] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => setF(p), [p]);
  const sucio = f.texto !== p.texto || f.fecha !== p.fecha || f.redes.join() !== p.redes.join();
  const cerrada = p.estado === "publicada" || p.estado === "publicando";
  const red = (r: string) => setF({ ...f, redes: f.redes.includes(r) ? f.redes.filter((x) => x !== r) : [...f.redes, r] });

  async function guardar(extra: Partial<Pub> = {}) {
    const { error } = await sb().from("mk_publicaciones").update({ texto: f.texto, fecha: f.fecha, redes: f.redes, ...extra, actualizado: new Date().toISOString() }).eq("id", p.id);
    if (error) setMsg(error.message); else { setMsg(""); recargar(); }
  }
  async function correr(nombre: string, fn: () => Promise<unknown>) {
    setOcupado(nombre); setMsg("");
    try { await fn(); recargar(); } catch (e) { setMsg((e as Error).message); }
    setOcupado("");
  }
  const historia = p.formato === "historia" || p.formato === "reel";
  const reel = p.formato === "reel";
  const faltaImagen = (historia || f.redes.includes("instagram")) && !p.imagen;
  const [nombre, clase] = ESTADO[p.estado] ?? [p.estado, "e-nuevo"];

  return (
    <article className={"tarjeta pub-mk" + (historia ? " pub-historia" : "")}>
      <div className="pub-img">
        {p.imagen
          // eslint-disable-next-line @next/next/no-img-element
          ? /\.mp4($|\?)/i.test(p.imagen) ? <video src={p.imagen} controls muted playsInline loop preload="metadata" /> : <img src={p.imagen} alt={p.tema} />
          : <div className="pub-sin">{f.redes.includes("instagram") ? "Instagram necesita imagen" : "Sin imagen"}</div>}
        {!cerrada && (p.imagenes?.length ?? 0) > 1 && (() => {
          const l = p.imagenes!, i = Math.max(0, l.indexOf(p.imagen ?? ""));
          return (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <button className="btn btn-borde" style={{ flex: 1 }} disabled={!!ocupado || i === 0} onClick={() => guardar({ imagen: l[i - 1] })}>← Anterior</button>
              <span className="suave" style={{ fontSize: 13, minWidth: 36, textAlign: "center" }}>{i + 1}/{l.length}</span>
              <button className="btn btn-borde" style={{ flex: 1 }} disabled={!!ocupado || i >= l.length - 1} onClick={() => guardar({ imagen: l[i + 1] })}>Siguiente →</button>
            </div>
          );
        })()}
        {/* Las piezas de diseño fijas (cuadrícula, materiales) no se reemplazan con otra imagen */}
        {!cerrada && !reel && p.formato === "feed" && !p.festivo && (
          <button className="btn btn-borde" disabled={!!ocupado} title="Un video de 9 segundos con el gancho en grande y música: llega a más gente que una foto" onClick={() => guardar({ formato: "reel", imagen: `${location.origin.replace(/\/\/portal\./, "//www.")}/api/marketing/reel/${p.id}.mp4` })}>🎬 Convertir en Reel</button>
        )}
        {!cerrada && (reel || (p.formato === "feed" && !p.festivo)) && (
          <button className="btn btn-borde" disabled={!!ocupado} title="Un Reel con una escena real hecha por IA (cajero cobrando, verificador en el súper…), el gancho encima y música. Cuesta unos US$0.24." onClick={() => correr("videoia", async () => { if (!confirm("¿Crear un Reel con video IA? Cuesta unos US$0.24 y tarda 1–2 minutos.")) return; await api("/api/marketing/video-ia", { id: p.id }); })}>{ocupado === "videoia" ? "Creando video… (1–2 min)" : "🎥 Video con IA (~US$0.24)"}</button>
        )}
        {!cerrada && reel && <button className="btn btn-borde" disabled={!!ocupado} onClick={() => guardar({ formato: "feed", imagen: (p.imagenes ?? []).filter((x) => !x.endsWith(".mp4")).at(-1) ?? null })}>Volver a publicación con foto</button>}
        {!cerrada && !reel && !p.imagen?.includes("/materiales/") && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn btn-borde" style={{ flex: 1 }} disabled={!!ocupado} onClick={() => correr("imagen", () => api("/api/marketing/imagen", { id: p.id, tipo: "foto" }))}>{ocupado === "imagen" ? "Creando…" : historia ? (p.imagen ? "Otra imagen" : "Crear imagen") : "📷 Foto"}</button>
            {!historia && <button className="btn btn-borde" style={{ flex: 1 }} disabled={!!ocupado} title="El título en grande con la marca: ideal para tips y mensajes" onClick={() => correr("tarjeta", () => api("/api/marketing/imagen", { id: p.id, tipo: "tarjeta" }))}>{ocupado === "tarjeta" ? "Creando…" : "🅰 Tarjeta"}</button>}
          </div>
        )}
      </div>
      <div className="pub-cuerpo">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", justifyContent: "space-between" }}>
          <span>{reel ? <span className="estado e-historia">🎬 Reel</span> : historia && <span className="estado e-historia">Historia</span>}{p.festivo && <span className="estado e-historia">🎉 Fecha especial</span>}{p.estado === "publicada" && !!p.clics && <span className="estado e-historia" title="Personas que tocaron el enlace de WhatsApp de esta publicación">👆 {p.clics} a WhatsApp</span>}{p.estado === "publicada" && p.metricas && <span className="estado" title="Alcance · me gusta · comentarios · guardados">👁 {p.metricas.alcance ?? 0} · ❤ {p.metricas.reacciones ?? 0} · 💬 {p.metricas.comentarios ?? 0}{p.metricas.guardados ? ` · 🔖 ${p.metricas.guardados}` : ""}</span>} <b>{p.tema || "Publicación"}</b> <span className={`estado ${clase}`}>{nombre}</span></span>
          <span className="suave" style={{ fontSize: 13 }}>{hora(p.fecha)}</span>
        </div>
        {historia && !reel && <small className="suave">Frase de la imagen (después de cambiarla, toca «Otra imagen»)</small>}
        {reel && <small className="suave">El gancho del video es el título; esto es la descripción.</small>}
        <textarea className="texto-mk" rows={historia && !reel ? 3 : 7} value={f.texto} disabled={cerrada} onChange={(e) => setF({ ...f, texto: e.target.value })} aria-label="Texto de la publicación" />
        <div className="fila-edit">
          <label className="campo-form" style={{ flex: "0 0 auto" }}>Fecha y hora<input type="datetime-local" value={local(f.fecha)} disabled={cerrada} onChange={(e) => e.target.value && setF({ ...f, fecha: desdeLocal(e.target.value) })} /></label>
          <label className="chk"><input type="checkbox" checked={f.redes.includes("facebook")} disabled={cerrada} onChange={() => red("facebook")} /> Facebook</label>
          <label className="chk"><input type="checkbox" checked={f.redes.includes("instagram")} disabled={cerrada} onChange={() => red("instagram")} /> Instagram</label>
        </div>
        {!cerrada && (
          <div className="fila-edit">
            <input aria-label="Cambio para la IA" placeholder="Pídele un cambio a la IA: más corto, más formal, menciona la prueba gratis…" value={cambio} onChange={(e) => setCambio(e.target.value)} />
            <button className="btn btn-borde" disabled={!!ocupado} onClick={() => correr("ia", async () => { if (sucio) await guardar(); await api("/api/marketing/redactar", { id: p.id, indicacion: cambio }); setCambio(""); })}>{ocupado === "ia" ? "Reescribiendo…" : "Reescribir"}</button>
          </div>
        )}
        {p.error && <p style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>{p.error}</p>}
        {p.estado === "publicada" && <p className="suave" style={{ margin: 0, fontSize: 14 }}>{p.resultado.facebook ? "Publicada en Facebook" : ""}{p.resultado.facebook && p.resultado.instagram ? " e " : ""}{p.resultado.instagram ? "Instagram" : ""}.</p>}
        {!cerrada && (
          <div className="fila-edit">
            {sucio && <button className="btn btn-borde" onClick={() => guardar()}>Guardar cambios</button>}
            {p.estado !== "aprobada"
              ? <button className="btn btn-azul" disabled={!f.redes.length || faltaImagen} title={faltaImagen ? "Crea la imagen primero" : ""} onClick={() => guardar({ estado: "aprobada", error: null })}>Aprobar</button>
              : <button className="btn btn-borde" onClick={() => guardar({ estado: "borrador" })}>Volver a borrador</button>}
            <button className="btn btn-borde" disabled={!conectado || !!ocupado || faltaImagen || (f.redes.includes("instagram") && !igListo)} onClick={() => correr("publicar", async () => { if (sucio) await guardar(); if (!confirm("¿Publicar ahora?")) return; const r = await api<{ ok: boolean; error?: string }>("/api/marketing/publicar", { id: p.id }); if (!r.ok) throw new Error(r.error); })}>{ocupado === "publicar" ? "Publicando…" : "Publicar ahora"}</button>
            <button className="btn btn-borde" style={{ color: "#FF8A80" }} onClick={async () => { if (confirm("¿Borrar esta publicación?")) { await sb().from("mk_publicaciones").delete().eq("id", p.id); recargar(); } }}>Borrar</button>
          </div>
        )}
        {!conectado && !cerrada && <small className="suave">Conecta Facebook para poder publicar.</small>}
        {msg && <p role="alert" style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>{msg}</p>}
      </div>
    </article>
  );
}

/* ---------------- Perfil de la marca ---------------- */
const CAMPOS: [keyof Negocio, string, string][] = [
  ["nombre", "Nombre", ""], ["descripcion", "Qué hace el negocio", "A qué se dedica, desde cuándo, qué lo hace distinto"],
  ["publico", "A quién le habla", "Tipo de clientes, ciudad, edad, necesidades"], ["tono", "Tono", "Cercano, formal, divertido…"],
  ["productos", "Productos, servicios y precios", "Lo que la IA puede mencionar, con precios reales"], ["llamado", "Llamado a la acción", "WhatsApp, web, dirección"],
  ["hashtags", "Hashtags de la marca", "#…"], ["evitar", "Qué evitar", "Temas, palabras o promesas que no deben salir"],
  ["estilo_imagen", "Estilo de las imágenes", "Fotos realistas, colores de la marca, sin texto…"],
];
/** Testimonios que llegan por onetechrd.com/opinion: se aprueban aquí y Valeria publica uno por semana. */
function Testimonios() {
  type T = { id: string; nombre: string; negocio: string | null; sistema: string | null; estrellas: number; texto: string; permiso: boolean; estado: string; publicado_en: string | null; creado: string };
  const [lista, setLista] = useState<T[] | null>(null), [copiado, setCopiado] = useState(false);
  const cargar = useCallback(() => { sb().from("mk_testimonios").select("*").order("creado", { ascending: false }).limit(30).then(({ data }) => setLista((data ?? []) as T[])); }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const marcar = async (id: string, estado: string) => { await sb().from("mk_testimonios").update({ estado }).eq("id", id); cargar(); };
  const enlace = "https://www.onetechrd.com/opinion";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, borderTop: "1px solid var(--borde)", paddingTop: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div><b>⭐ Testimonios</b><p className="suave" style={{ margin: "2px 0 0", fontSize: 14 }}>Pide a tus clientes su opinión con este enlace. Los que apruebes (y que dieron permiso) Valeria los publica, uno por semana.</p></div>
        <div style={{ display: "flex", gap: 6 }}>
          <button type="button" className="btn btn-borde" onClick={() => navigator.clipboard?.writeText(enlace).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1800); })}>{copiado ? "✓ Copiado" : "Copiar enlace"}</button>
          <a className="btn btn-borde" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`¡Hola! ¿Nos regalas 1 minuto? Cuéntanos cómo te ha ido con nuestro sistema: ${enlace} 🙏`)}`}>Pedir por WhatsApp</a>
        </div>
      </div>
      {lista === null && <p className="suave">Cargando…</p>}
      {lista?.length === 0 && <p className="suave" style={{ margin: 0 }}>Todavía no hay testimonios.</p>}
      {lista?.map((t) => (
        <div key={t.id} className="fila-admin" style={{ alignItems: "flex-start", cursor: "default" }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{t.nombre}</b>{t.negocio ? ` · ${t.negocio}` : ""}{t.sistema ? ` · ${t.sistema}` : ""} <span style={{ color: "#f5b301" }}>{"★".repeat(t.estrellas)}</span>
            <small style={{ display: "block", marginTop: 4, whiteSpace: "pre-wrap" }}>«{t.texto}»</small>
            <small className="suave" style={{ display: "block", marginTop: 4 }}>{t.permiso ? "Dio permiso para publicarlo" : "Sin permiso para publicar"} · {t.publicado_en ? "Ya en el calendario" : t.estado === "aprobado" ? "Aprobado, sale en una próxima semana" : t.estado === "rechazado" ? "No se publica" : "Pendiente de tu aprobación"}</small>
          </span>
          {!t.publicado_en && (
            <span style={{ display: "flex", gap: 6, flexShrink: 0 }}>
              {t.estado !== "aprobado" && t.permiso && <button type="button" className="btn btn-azul" onClick={() => marcar(t.id, "aprobado")}>Aprobar</button>}
              {t.estado !== "rechazado" && <button type="button" className="btn btn-borde" onClick={() => marcar(t.id, "rechazado")}>No publicar</button>}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/** El ciclo de Valeria (planificar → crear → publicar → medir → analizar → optimizar) con lo que hizo en los últimos 7 días. */
function Ciclo({ n }: { n: Negocio }) {
  const [d, setD] = useState<{ plan: number; creadas: number; publicadas: number; alcance: number; interacciones: number; clics: number; conversaciones: number; contactos: number } | null>(null);
  useEffect(() => {
    const hoy = new Date(Date.now() - 4 * 3600_000), desde = new Date(hoy.getTime() - 7 * 86400_000), hasta = new Date(hoy.getTime() + 7 * 86400_000);
    const f = (x: Date) => x.toISOString().slice(0, 10);
    Promise.all([
      sb().from("mk_publicaciones").select("estado,imagen,formato,fecha").eq("negocio_id", n.id).gte("fecha", f(desde)).lte("fecha", f(hasta)),
      sb().rpc("mk_embudo", { p_negocio: n.id, p_dias: 7 }),
    ]).then(([p, e]) => {
      const pubs = (p.data ?? []) as { estado: string; imagen: string | null; fecha: string }[];
      const em = (e.data ?? {}) as Partial<DatosEmbudo>;
      setD({
        plan: pubs.filter((x) => x.fecha >= f(hoy)).length,
        creadas: pubs.filter((x) => x.imagen).length,
        publicadas: pubs.filter((x) => x.estado === "publicada").length,
        alcance: em.alcance ?? 0, interacciones: em.interacciones ?? 0, clics: em.clics ?? 0,
        conversaciones: em.conversaciones ?? 0, contactos: em.contactos ?? 0,
      });
    });
  }, [n.id]);
  const num = (v?: number) => (v ?? 0).toLocaleString("es-DO");
  const pasos: [string, string][] = [
    ["Planificar", d ? `${num(d.plan)} publicaciones en agenda` : "…"],
    ["Crear", d ? `${num(d.creadas)} con imagen o video listo` : "…"],
    ["Publicar", d ? `${num(d.publicadas)} publicadas esta semana` : "…"],
    ["Medir", d ? `${num(d.alcance)} de alcance · ${num(d.interacciones)} interacciones` : "…"],
    ["Analizar", d ? `${num(d.clics)} clics · ${num(d.conversaciones)} conversaciones · ${num(d.contactos)} contactos` : "…"],
    ["Optimizar", n.piloto_ultimo ? `Ajustó el plan con lo aprendido el ${new Date(n.piloto_ultimo).toLocaleDateString("es-DO", { day: "numeric", month: "long" })}` : "Aprende de los resultados cada domingo"],
  ];
  return (
    <div className="ciclo-valeria" aria-label="Ciclo de Valeria en los últimos 7 días">
      {pasos.map(([t, x], i) => (
        <div key={t} className="ciclo-paso"><span className="ciclo-n">{i + 1}</span><b>{t}</b><small>{x}</small></div>
      ))}
    </div>
  );
}

/** El agente de marketing autónomo: cada domingo planifica la semana, escribe, pone imagen, programa y avisa por correo. */
function Agente({ n, conectado, guardado }: { n: Negocio; conectado: boolean; guardado: () => void }) {
  const [f, setF] = useState({ piloto: !!n.piloto, piloto_auto: !!n.piloto_auto, piloto_feed: n.piloto_feed ?? 5, piloto_historias: n.piloto_historias ?? 3, piloto_reels: n.piloto_reels ?? 2, piloto_enfoque: n.piloto_enfoque ?? "mezcla", piloto_indicaciones: n.piloto_indicaciones ?? "", publicar_pausado: !!n.publicar_pausado, tope_diario: n.tope_diario ?? 6, fotos_ia_mes: n.fotos_ia_mes ?? 60, lanzamientos: (n.lanzamientos ?? {}) as Lanzamientos });
  const [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  const guardar = async (cambios: Partial<typeof f> = {}) => {
    const nuevo = { ...f, ...cambios }; setF(nuevo);
    const { error } = await sb().from("mk_negocios").update({ ...nuevo, actualizado: new Date().toISOString() }).eq("id", n.id);
    setAviso(error ? error.message : nuevo.piloto ? "Guardado. Valeria trabaja cada domingo a las 6:00 p.m." : "Guardado. Valeria está en pausa."); guardado();
  };
  const ahora = async () => {
    setOcupado(true); setAviso("Valeria está planificando la próxima semana… tarda alrededor de un minuto.");
    try {
      await guardar();
      const r = await api<{ semana: string; hechos: { total: number; error?: string }[] }>("/api/marketing/piloto", { forzar: n.id });
      const h = r.hechos[0];
      setAviso(h?.error ? `No pudo: ${h.error}` : `Listo: ${h?.total ?? 0} publicaciones para la semana del ${r.semana}. ${f.piloto_auto ? "Ya están programadas." : "Revísalas y apruébalas en el Calendario."} Te llegó el resumen por correo.`);
      guardado();
    } catch (e) { setAviso((e as Error).message); }
    setOcupado(false);
  };
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "space-between", flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/valeria/avatar" alt="" width={48} height={48} style={{ borderRadius: "50%" }} />
          <div>
            <b style={{ fontSize: 18 }}>Valeria · Marketing autónomo</b>
            <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>Cada domingo a las 6:00 p.m. revisa qué funcionó y planifica la semana siguiente: escribe, crea las imágenes y los Reels, agrega las fechas especiales y una historia en video, lo programa todo y te manda el resumen por correo. En las redes publica como Onetech.</p>
          </div>
        </div>
        <button type="button" role="switch" aria-checked={f.piloto} className={"interruptor" + (f.piloto ? " on" : "")} onClick={() => guardar({ piloto: !f.piloto })}><span className="perilla" />{f.piloto ? "Valeria trabajando" : "Valeria en pausa"}</button>
      </div>
      <Ciclo n={n} />
      <Testimonios />
      {!conectado && <p className="aviso-mk" style={{ margin: 0 }}>Conecta la página de Facebook para que el agente pueda publicar.</p>}
      <div className="seg" role="radiogroup" aria-label="Cómo publica">
        <button type="button" aria-pressed={!f.piloto_auto} onClick={() => guardar({ piloto_auto: false })}>Yo apruebo antes</button>
        <button type="button" aria-pressed={f.piloto_auto} onClick={() => guardar({ piloto_auto: true })}>Publica solo</button>
      </div>
      <small className="suave">{f.piloto_auto ? "Todo sale a su hora sin esperar por ti. Puedes cambiar o quitar cualquier publicación en el Calendario antes de que salga." : "Quedan en borrador y te avisa por correo; solo sale lo que apruebes."}</small>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <label className="campo-form" style={{ flex: "1 1 160px" }}>Publicaciones por semana
          <input type="number" min={0} max={14} value={f.piloto_feed} onChange={(e) => setF({ ...f, piloto_feed: Math.max(0, Math.min(14, +e.target.value)) })} onBlur={() => guardar()} />
          <small className="suave">{Math.round((f.piloto_feed * 4) / 7)} en carrusel y el resto con una imagen</small>
        </label>
        <label className="campo-form" style={{ flex: "1 1 160px" }}>Historias por semana
          <input type="number" min={0} max={28} value={f.piloto_historias} onChange={(e) => setF({ ...f, piloto_historias: Math.max(0, Math.min(28, +e.target.value)) })} onBlur={() => guardar()} />
        </label>
        <label className="campo-form" style={{ flex: "1 1 160px" }}>Reels por semana
          <input type="number" min={0} max={7} value={f.piloto_reels} onChange={(e) => setF({ ...f, piloto_reels: Math.max(0, Math.min(7, +e.target.value)) })} onBlur={() => guardar()} />
        </label>
        <label className="campo-form" style={{ flex: "1 1 200px" }}>De qué habla
          <select value={f.piloto_enfoque} onChange={(e) => guardar({ piloto_enfoque: e.target.value })}>
            <option value="estrategia">Calendario semanal: un tema por día (recomendado)</option>
            <option value="mezcla">Mezcla: tips y mensajes + productos</option>
            <option value="marca">Solo Onetech: tips y mensajes</option>
            <option value="productos">Solo los sistemas</option>
          </select>
        </label>
      </div>
      <Lanzamiento marcas={f.lanzamientos} cambiar={(v) => guardar({ lanzamientos: v })} />
      <label className="campo-form">Indicaciones fijas para el agente (opcional)
        <textarea rows={2} value={f.piloto_indicaciones} placeholder="Ej.: este mes empuja FactPOS para licorerías; menciona la oferta de instalación" onChange={(e) => setF({ ...f, piloto_indicaciones: e.target.value })} onBlur={() => guardar()} />
      </label>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn btn-azul" disabled={ocupado} onClick={ahora}>{ocupado ? "Planificando…" : "Planificar la próxima semana ahora"}</button>
        {n.piloto_ultimo && <span className="suave" style={{ fontSize: 14 }}>Última semana planificada: {n.piloto_ultimo}</span>}
      </div>
      {aviso && <p role="status" className="suave" style={{ margin: 0 }}>{aviso}</p>}
      <Freno f={f} setF={setF} guardar={guardar} negocio={n.id} />
      <Respuestas n={n} conectado={conectado} guardado={guardado} />
      <Campanas n={n} />
    </div>
  );
}

/** Lanzamiento escalonado por marca: cada marca nueva pasa por presentación → problema y solución → demostración → conversión
 *  desde su propia fecha. Un producto que se agregue después entra con la fecha de hoy y arranca desde la presentación. */
function Lanzamiento({ marcas, cambiar }: { marcas: Lanzamientos; cambiar: (v: Lanzamientos) => void }) {
  const hoy = new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
  const [nueva, setNueva] = useState({ marca: "", fecha: hoy });
  const lista = Object.entries(marcas).sort(([, a], [, b]) => a.localeCompare(b));
  const quitar = (m: string) => { const c = { ...marcas }; delete c[m]; cambiar(c); };
  const agregar = () => { const m = nueva.marca.trim(); if (!m || !nueva.fecha) return; cambiar({ ...marcas, [m]: nueva.fecha }); setNueva({ marca: "", fecha: hoy }); };
  return (
    <div className="tarjeta" style={{ padding: 16, gap: 10 }}>
      <div>
        <b>Lanzamiento de marcas nuevas</b>
        <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>
          Cada marca avanza cada dos semanas desde su fecha: {ETAPAS.map((x) => x.nombre.toLowerCase()).join(" → ")}.
          Las que no estén en la lista se tratan como ya conocidas. Cuando salga un producto nuevo, agrégalo aquí.
        </p>
      </div>
      {lista.length > 0 && <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
        {lista.map(([m, fecha]) => { const e = etapaDe(fecha, hoy); return (
          <li key={m} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <b style={{ minWidth: 110 }}>{m}</b>
            <input type="date" aria-label={`Lanzamiento de ${m}`} value={fecha} onChange={(ev) => ev.target.value && cambiar({ ...marcas, [m]: ev.target.value })} />
            <span className="suave" style={{ fontSize: 14, flex: 1 }}>{fecha > hoy ? "Empieza " + fecha : `Semana ${e.semana} · etapa ${e.numero} de ${ETAPAS.length}: ${e.nombre}`}</span>
            <button type="button" className="btn" onClick={() => quitar(m)}>Ya es conocida</button>
          </li>); })}
      </ul>}
      <div style={{ display: "flex", gap: 10, alignItems: "flex-end", flexWrap: "wrap" }}>
        <label className="campo-form" style={{ flex: "1 1 180px" }}>Marca o producto nuevo
          <input value={nueva.marca} placeholder="Ej.: FactHome" onChange={(e) => setNueva({ ...nueva, marca: e.target.value })} />
        </label>
        <label className="campo-form">Se lanza el
          <input type="date" value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} />
        </label>
        <button type="button" className="btn btn-azul" disabled={!nueva.marca.trim()} onClick={agregar}>Agregar</button>
      </div>
    </div>
  );
}

type Frenos = { publicar_pausado: boolean; tope_diario: number; fotos_ia_mes: number };
/** El freno general: detiene todo lo automático, limita cuánto sale por día y cuántas fotos con IA se generan al mes. */
function Freno<T extends Frenos>({ f, setF, guardar, negocio }: { f: T; setF: (v: T) => void; guardar: (c?: Partial<T>) => Promise<void>; negocio: string }) {
  const [usadas, setUsadas] = useState<number | null>(null);
  useEffect(() => {
    const inicio = new Date(); inicio.setUTCDate(1); inicio.setUTCHours(4, 0, 0, 0);
    if (Date.now() < inicio.getTime()) inicio.setUTCMonth(inicio.getUTCMonth() - 1);
    sb().from("mk_gasto_ia").select("id", { count: "exact", head: true }).eq("negocio_id", negocio).gte("creado", inicio.toISOString())
      .then(({ count }) => setUsadas(count ?? 0));
  }, [negocio]);
  return (
    <div className="tarjeta" style={{ padding: 16, gap: 12, background: f.publicar_pausado ? "#FFF4E5" : undefined }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
        <div>
          <b>Freno</b>
          <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>
            {f.publicar_pausado ? "Nada sale solo: ni lo programado ni los reintentos. «Publicar ahora» sigue funcionando." : "Lo aprobado sale a su hora. Si algo se ve mal, pausa aquí y no sale nada más."}
          </p>
        </div>
        <button type="button" role="switch" aria-checked={!f.publicar_pausado} className={"interruptor" + (f.publicar_pausado ? "" : " on")}
          onClick={() => guardar({ publicar_pausado: !f.publicar_pausado } as Partial<T>)}><span className="perilla" />{f.publicar_pausado ? "Publicación en pausa" : "Publicando"}</button>
      </div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
        <label className="campo-form" style={{ flex: "1 1 200px" }}>Máximo de publicaciones por día
          <input type="number" min={1} max={20} value={f.tope_diario} onChange={(e) => setF({ ...f, tope_diario: Math.max(1, Math.min(20, +e.target.value || 1)) })} onBlur={() => guardar()} />
          <small className="suave">Cuenta feed, historias y Reels. Lo que pase del máximo espera y te aviso por correo.</small>
        </label>
        <label className="campo-form" style={{ flex: "1 1 200px" }}>Fotos con IA por mes
          <input type="number" min={0} max={1000} value={f.fotos_ia_mes} onChange={(e) => setF({ ...f, fotos_ia_mes: Math.max(0, Math.min(1000, +e.target.value || 0)) })} onBlur={() => guardar()} />
          <small className="suave">{usadas === null ? "Calculando…" : `Este mes van ${usadas} de ${f.fotos_ia_mes}.`} Los estilos sin foto (editorial, minimalista y pantalla real) no cuentan.</small>
        </label>
      </div>
    </div>
  );
}

type DatosEmbudo = Record<"alcance" | "interacciones" | "publicaciones" | "clics" | "comentarios" | "conversaciones" | "seguimientos" | "contactos" | "demos" | "clientes" | "web" | "web_clientes", number> & { campanas: { palabra: string; activa: boolean; material: number; contactos: number; demos: number; clientes: number }[] };

/** De quien vio la publicación a quien compró: cuántos pasan cada paso y dónde se pierden. */
function Embudo({ n }: { n: Negocio }) {
  const [dias, setDias] = useState(30), [d, setD] = useState<DatosEmbudo | null>(null), [error, setError] = useState("");
  useEffect(() => { setD(null); sb().rpc("mk_embudo", { p_negocio: n.id, p_dias: dias }).then(({ data, error }) => { if (error) setError(error.message); else setD(data as DatosEmbudo); }); }, [n.id, dias]);
  const num = (x: number) => x.toLocaleString("es-DO");
  const pasos = d ? [
    { t: "Personas alcanzadas", v: d.alcance, c: "#3D7BFF" },
    { t: "Interacciones", v: d.interacciones, c: "#60A5FA" },
    { t: "Comentarios atendidos por Valeria", v: d.comentarios, c: "#2DD4BF" },
    { t: "Conversaciones por mensaje", v: d.conversaciones, c: "#5EEAD4" },
    { t: "Dieron su WhatsApp", v: d.contactos, c: "#A3E635" },
    { t: "Agendaron demostración", v: d.demos, c: "#FBBF24" },
    { t: "Se hicieron clientes", v: d.clientes, c: "#F472B6" },
  ] : [];
  const max = Math.max(1, ...pasos.map((p) => p.v));
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
        <b style={{ fontSize: 18 }}>📈 Embudo de ventas de las redes</b>
        <div className="seg" role="radiogroup" aria-label="Período">{[7, 30, 90].map((x) => <button key={x} type="button" aria-pressed={dias === x} onClick={() => setDias(x)}>{x} días</button>)}</div>
      </div>
      {error && <p className="aviso-mk">{error}</p>}
      {!d && !error && <p className="suave">Cargando…</p>}
      {d && (
        <>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {pasos.map((p, i) => {
              const antes = i > 0 ? pasos[i - 1].v : 0;
              return (
                <div key={p.t} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 230px) 1fr 70px", gap: 10, alignItems: "center" }}>
                  <span style={{ fontSize: 14 }}>{p.t}</span>
                  <div style={{ height: 26, background: "#ffffff10", borderRadius: 8, overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.max(p.v ? 2 : 0, Math.sqrt(p.v / max) * 100)}%`, background: p.c, borderRadius: 8 }} /></div>
                  <span style={{ textAlign: "right", fontWeight: 700 }}>{num(p.v)}{i > 2 && antes > 0 ? <small className="suave" style={{ display: "block", fontWeight: 400 }}>{Math.round((p.v / antes) * 100)}%</small> : null}</span>
                </div>
              );
            })}
          </div>
          <small className="suave">{d.publicaciones} publicaciones · {num(d.clics)} clics al WhatsApp desde Facebook · {d.seguimientos} seguimientos de Valeria · Además, {d.web} prospectos de Valeria en la web ({d.web_clientes} clientes). Marca a un prospecto como «Cliente» en la pestaña Prospectos para que cuente aquí.</small>
          {d.campanas.length > 0 && (
            <div style={{ overflowX: "auto" }}>
              <table className="tabla-embudo">
                <thead><tr><th style={{ textAlign: "left" }}>Campaña</th><th>Recibieron material</th><th>WhatsApp</th><th>Demos</th><th>Clientes</th></tr></thead>
                <tbody>{d.campanas.map((k) => <tr key={k.palabra} style={{ opacity: k.activa ? 1 : 0.55 }}><td><b>{k.palabra}</b></td><td style={{ textAlign: "center" }}>{k.material}</td><td style={{ textAlign: "center" }}>{k.contactos}</td><td style={{ textAlign: "center" }}>{k.demos}</td><td style={{ textAlign: "center" }}>{k.clientes}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

type Campana = { id: string; palabra: string; sistema: string | null; meta: string; nota: string; activa: boolean; usos: number };
const METAS: Record<string, string> = { demo: "Agendar demostración", whatsapp: "Conseguir su WhatsApp", propuesta: "Enviar propuesta" };

/** «Comenta FACTPOS»: quien comenta o escribe la palabra recibe el material por privado y Valeria lo lleva a la meta. */
function Campanas({ n }: { n: Negocio }) {
  const [lista, setLista] = useState<Campana[]>([]), [nueva, setNueva] = useState({ palabra: "", sistema: "factpos", meta: "demo" }), [aviso, setAviso] = useState("");
  const cargar = useCallback(() => { sb().from("mk_campanas").select("*").eq("negocio_id", n.id).order("palabra").then(({ data }) => setLista((data ?? []) as Campana[])); }, [n.id]);
  useEffect(cargar, [cargar]);
  const cambiar = async (id: string, cambios: Partial<Campana>) => { const { error } = await sb().from("mk_campanas").update(cambios).eq("id", id); if (error) setAviso(error.message); cargar(); };
  const agregar = async () => {
    const palabra = nueva.palabra.trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Z0-9Ñ]/g, "");
    if (palabra.length < 3) { setAviso("La palabra debe tener al menos 3 letras."); return; }
    const { error } = await sb().from("mk_campanas").insert({ negocio_id: n.id, palabra, sistema: nueva.sistema || null, meta: nueva.meta });
    setAviso(error ? (error.message.includes("duplicate") ? "Esa palabra ya existe." : error.message) : ""); if (!error) setNueva({ ...nueva, palabra: "" }); cargar();
  };
  return (
    <div style={{ borderTop: "1px solid #ffffff1a", paddingTop: 18, display: "flex", flexDirection: "column", gap: 12 }}>
      <div>
        <b style={{ fontSize: 17 }}>📣 Campañas «Comenta PALABRA»</b>
        <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>Si alguien comenta o escribe la palabra, Valeria le responde en público, le manda por privado el video y la presentación, y sigue la conversación hasta la meta. El agente semanal usa estas palabras como llamado en las publicaciones.</p>
      </div>
      {lista.map((k) => (
        <div key={k.id} className="tarjeta" style={{ padding: "10px 14px", gap: 8, flexDirection: "row", alignItems: "center", flexWrap: "wrap", opacity: k.activa ? 1 : 0.55 }}>
          <b style={{ minWidth: 90, letterSpacing: 1 }}>{k.palabra}</b>
          <small className="suave" style={{ minWidth: 80 }}>{k.sistema ? ({ factpos: "FactPOS", facthome: "FactHome", fumipos: "FactServi", prezcio: "Prezcio" } as Record<string, string>)[k.sistema] : "Pregunta cuál"}</small>
          <select value={k.meta} onChange={(e) => cambiar(k.id, { meta: e.target.value })} aria-label="Meta">{Object.entries(METAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
          <small className="suave" style={{ flex: 1 }}>{k.usos} {k.usos === 1 ? "vez" : "veces"}</small>
          <button className="enlace" onClick={() => cambiar(k.id, { activa: !k.activa })}>{k.activa ? "Pausar" : "Activar"}</button>
          <button className="enlace" onClick={async () => { if (confirm(`¿Quitar la campaña ${k.palabra}?`)) { await sb().from("mk_campanas").delete().eq("id", k.id); cargar(); } }}>Quitar</button>
        </div>
      ))}
      <div className="fila-edit" style={{ flexWrap: "wrap" }}>
        <input aria-label="Palabra" placeholder="Palabra (ej. DEMO)" value={nueva.palabra} onChange={(e) => setNueva({ ...nueva, palabra: e.target.value })} style={{ maxWidth: 160 }} />
        <select aria-label="Sistema" value={nueva.sistema} onChange={(e) => setNueva({ ...nueva, sistema: e.target.value })}><option value="factpos">FactPOS</option><option value="facthome">FactHome</option><option value="fumipos">FactServi</option><option value="prezcio">Prezcio</option><option value="">Preguntar cuál</option></select>
        <select aria-label="Meta" value={nueva.meta} onChange={(e) => setNueva({ ...nueva, meta: e.target.value })}>{Object.entries(METAS).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <button className="btn btn-borde" onClick={agregar}>Agregar campaña</button>
      </div>
      {aviso && <p role="status" className="suave" style={{ margin: 0 }}>{aviso}</p>}
    </div>
  );
}

type Conv = { id: string; canal: string; nombre: string | null; mensajes: { rol: string; texto: string }[]; pausa_hasta: string | null; actualizado: string };
const CANALES: Record<string, string> = { messenger: "Messenger", instagram: "Instagram DM", "comentario-facebook": "Comentario FB", "comentario-instagram": "Comentario IG" };

/** Valeria en comentarios y mensajes de Facebook e Instagram. */
function Respuestas({ n, conectado, guardado }: { n: Negocio; conectado: boolean; guardado: () => void }) {
  const [activo, setActivo] = useState(!!n.responder), [comentarios, setComentarios] = useState(n.responder_comentarios !== false);
  const [datos, setDatos] = useState<{ url: string; token: string } | null>(null);
  const [aviso, setAviso] = useState(""), [convs, setConvs] = useState<Conv[]>([]), [diag, setDiag] = useState("");
  useEffect(() => { sb().from("mk_conversaciones").select("*").eq("negocio_id", n.id).order("actualizado", { ascending: false }).limit(15).then(({ data }) => setConvs((data ?? []) as Conv[])); }, [n.id]);
  const cambiar = async (a: boolean, c = comentarios) => {
    setActivo(a); setComentarios(c); setAviso(a ? "Activando…" : "");
    try { const r = await api<{ url: string; token: string }>("/api/marketing/meta/suscribir", { negocio: n.id, activo: a, comentarios: c }); setDatos(r); setAviso(a ? "Valeria ya responde en tu página. Falta el paso de Meta de abajo (una sola vez)." : "Valeria dejó de responder en redes."); guardado(); }
    catch (e) { setAviso((e as Error).message); api<{ url: string; token: string }>("/api/marketing/meta/suscribir", { negocio: n.id, activo: false }).then(setDatos).catch(() => {}); setActivo(false); }
  };
  const copiar = (t: string) => navigator.clipboard?.writeText(t).then(() => setAviso("Copiado."));
  return (
    <div style={{ borderTop: "1px solid #ffffff1a", paddingTop: 18, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "space-between", flexWrap: "wrap" }}>
        <div>
          <b style={{ fontSize: 17 }}>💬 Valeria responde en Facebook e Instagram</b>
          <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>Contesta los mensajes al instante y, cuando alguien comenta con interés («precio», «info»), le agradece en público y le escribe por privado. Si alguien del equipo responde a mano, ella se calla 12 horas en esa conversación. Las quejas te llegan por correo y no las responde.</p>
        </div>
        <button type="button" role="switch" aria-checked={activo} disabled={!conectado} className={"interruptor" + (activo ? " on" : "")} onClick={() => cambiar(!activo)}><span className="perilla" />{activo ? "Respondiendo" : "Apagado"}</button>
      </div>
      {activo && <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}><input type="checkbox" checked={comentarios} onChange={(e) => cambiar(true, e.target.checked)} /> También responder comentarios</label>}
      {aviso && <p role="status" className="suave" style={{ margin: 0 }}>{aviso}</p>}
      {datos && activo && (
        <details className="tarjeta" style={{ padding: 16, gap: 8 }} open>
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>Paso único en Meta (developers.facebook.com → tu app → Webhooks)</summary>
          <ol style={{ margin: "8px 0 0", paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
            <li>En <b>Page</b>, toca «Suscribirse» y pega esta URL y esta clave; marca <b>feed</b>, <b>messages</b> y <b>message_echoes</b>.</li>
            <li>En <b>Instagram</b>, la misma URL y clave; marca <b>comments</b> y <b>messages</b>.</li>
            <li>Vuelve a conectar la página aquí en Marketing para aceptar los permisos nuevos (mensajes, comentarios y métricas).</li>
          </ol>
          <div className="fila-edit"><code style={{ flex: 1, overflowWrap: "anywhere" }}>{datos.url}</code><button className="btn btn-borde" onClick={() => copiar(datos.url)}>Copiar URL</button></div>
          <div className="fila-edit"><code style={{ flex: 1, overflowWrap: "anywhere" }}>{datos.token}</code><button className="btn btn-borde" onClick={() => copiar(datos.token)}>Copiar clave</button></div>
        </details>
      )}
      <button className="enlace" style={{ alignSelf: "flex-start" }} onClick={async () => { setAviso("Configurando la app de Meta…"); try { const r = await api<{ hecho: string[]; fallo: string[]; falta_a_mano: string[] }>("/api/marketing/meta/preparar", {}); setDiag(`Listo: ${r.hecho.join(", ") || "nada"}${r.fallo.length ? `\n\nNo se pudo:\n${r.fallo.join("\n")}` : ""}\n\nFalta a mano en developers.facebook.com → Configuración de la app → Básica:\n- ${r.falta_a_mano.join("\n- ")}`); setAviso(""); } catch (e) { setAviso((e as Error).message); } }}>Preparar la app de Meta para la revisión</button>
      {activo && <button className="enlace" style={{ alignSelf: "flex-start" }} onClick={async () => { setAviso("Revisando con Meta…"); try { setDiag(JSON.stringify(await api("/api/marketing/meta/diagnostico", { negocio: n.id }), null, 2)); setAviso(""); } catch (e) { setAviso((e as Error).message); } }}>Revisar la conexión con Meta</button>}
      {diag && <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#0b0f17", padding: 12, borderRadius: 10, maxHeight: 320, overflow: "auto" }}>{diag}</pre>}
      {convs.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <b style={{ fontSize: 15 }}>Últimas conversaciones</b>
          {convs.map((c) => { const u = c.mensajes.at(-1); return (
            <div key={c.id} className="tarjeta" style={{ padding: "10px 14px", gap: 2 }}>
              <small className="suave">{CANALES[c.canal] ?? c.canal} · {c.nombre ?? "Sin nombre"} · {new Date(c.actualizado).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "short", timeStyle: "short" })}{c.pausa_hasta && new Date(c.pausa_hasta) > new Date() ? " · 🙋 la atiende una persona" : ""}</small>
              <span style={{ fontSize: 14 }}>{u ? `${u.rol === "agente" ? `${"Valeria"}: ` : ""}${u.texto.slice(0, 160)}` : ""}</span>
            </div>); })}
        </div>
      )}
    </div>
  );
}

function Perfil({ n, guardado }: { n: Negocio; guardado: () => void }) {
  const [f, setF] = useState(n);
  const [aviso, setAviso] = useState("");
  useEffect(() => setF(n), [n]);
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>La IA usa esto para escribir. Mientras más concreto y real, mejores publicaciones.</p>
      {CAMPOS.map(([k, et, ph]) => (
        <label key={k} className="campo-form">{et}
          {k === "nombre" || k === "tono" || k === "llamado" || k === "hashtags"
            ? <input value={String(f[k] ?? "")} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            : <textarea rows={3} value={String(f[k] ?? "")} placeholder={ph} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
        </label>
      ))}
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button className="btn btn-azul" onClick={async () => {
          const { id, ...datos } = f;
          const { error } = await sb().from("mk_negocios").update({ ...datos, actualizado: new Date().toISOString() }).eq("id", id);
          setAviso(error ? error.message : "Perfil guardado."); guardado();
        }}>Guardar perfil</button>
        {aviso && <span className="suave" role="status">{aviso}</span>}
      </div>
    </div>
  );
}

function Estudio({ negocio, conectado, igListo }: { negocio: Negocio; conectado: boolean; igListo: boolean }) {
  const [producto, setProducto] = useState("FactPOS");
  const [formato, setFormato] = useState("feed");
  const [tema, setTema] = useState("");
  const [texto, setTexto] = useState("");
  const [escena, setEscena] = useState("");
  const [fecha, setFecha] = useState(hoy() + "T12:30");
  const [pieza, setPieza] = useState<Pub | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [borradores, setBorradores] = useState<Pub[]>([]);
  const cargarBorradores = useCallback(async () => {
    const {data,error} = await sb().from("mk_publicaciones").select("*").eq("negocio_id",negocio.id).eq("estado","borrador").order("fecha",{ascending:false}).limit(100);
    if(error) setAviso(error.message); else setBorradores((data??[]) as Pub[]);
  },[negocio.id]);
  useEffect(()=>{void cargarBorradores();},[cargarBorradores]);
  async function recargar(id: string) {
    const { data, error } = await sb().from("mk_publicaciones").select("*").eq("id", id).eq("negocio_id",negocio.id).single();
    if (error) { setAviso(error.message); return; }
    setPieza(data as Pub);
  }
  async function crear() {
    setOcupado(true); setAviso("");
    try {
      const { data, error } = await sb().from("mk_publicaciones").insert({
        negocio_id: negocio.id, formato, fecha: desdeLocal(fecha), redes: ["facebook", "instagram"],
        tema: tema.trim(), texto: texto.trim() || tema.trim(),
        prompt_imagen: producto + ": " + escena.trim(), estado: "borrador"
      }).select().single();
      if (error) throw error;
      setPieza(data as Pub);
      setAviso("Borrador guardado correctamente.");
      void cargarBorradores();
    } catch (e) { setAviso((e as Error).message); }
    finally { setOcupado(false); }
  }
  return <div style={{ display: "grid", gap: 16 }}>
    <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
      <b>Estudio creativo</b>
      <p className="suave">Prepara piezas individuales con identidad visual por sistema. Se crean como borradores.</p>
      <div className="fila-edit">
        <label className="campo-form">Producto<select value={producto} onChange={e => setProducto(e.target.value)}>{["Onetech","FactPOS","FactHome","FactServi","Prezcio"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="campo-form">Formato<select value={formato} onChange={e => setFormato(e.target.value)}><option value="feed">Publicación cuadrada</option><option value="historia">Historia vertical</option></select></label>
        <label className="campo-form">Fecha y hora<input type="datetime-local" value={fecha} onChange={e => setFecha(e.target.value)} /></label>
      </div>
      <label className="campo-form">Titular<input maxLength={90} value={tema} onChange={e => setTema(e.target.value)} /></label>
      <label className="campo-form">{formato === "historia" ? "Frase de la historia" : "Texto de la publicación"}<textarea rows={3} value={texto} onChange={e => setTexto(e.target.value)} /></label>
      <label className="campo-form">Escena de la fotografía<textarea rows={3} value={escena} onChange={e => setEscena(e.target.value)} placeholder="Describe el negocio, las personas y la acción" /></label>
      <button type="button" className="btn btn-azul" disabled={ocupado || !tema.trim() || !escena.trim() || !fecha} onClick={crear}>{ocupado ? "Creando…" : "Crear borrador"}</button>
      {aviso && <p role="status" className="suave">{aviso}</p>}
    </div>
    <div className="tarjeta" style={{padding:16,gap:8}}><b>Borradores guardados</b><select aria-label="Recuperar borrador" value={pieza?.id??""} onChange={e=>{if(e.target.value) void recargar(e.target.value);else setPieza(null);}}><option value="">Seleccionar borrador</option>{borradores.map(b=><option key={b.id} value={b.id}>{dia(b.fecha)} · {b.tema}</option>)}</select><button type="button" className="btn btn-borde" onClick={()=>void cargarBorradores()}>Actualizar borradores</button></div>
    {pieza && <Tarjeta key={pieza.id} p={pieza} conectado={conectado} igListo={igListo} recargar={() => { void recargar(pieza.id); }} />}
  </div>;
}


/** Recursos ya generados, sin duplicar archivos ni modificar publicaciones existentes. */
type ColeccionCarrusel={id:string;producto:string;laminas:string[];imagenes:string[];fecha:string};
function Biblioteca({ negocio }: { negocio: Negocio }) {
  const [colecciones,setColecciones]=useState<ColeccionCarrusel[]>([]);
  const [errorColecciones,setErrorColecciones]=useState("");
  const cargarColecciones=useCallback(async()=>{try{const r=await api<{colecciones:ColeccionCarrusel[]}>("/api/marketing/carrusel",{accion:"listar",negocio:negocio.id});setColecciones(r.colecciones);setErrorColecciones("");}catch(e){setErrorColecciones((e as Error).message);}},[negocio.id]);
  useEffect(()=>{void cargarColecciones();},[cargarColecciones]);
  const [lista, setLista] = useState<Pub[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [formato, setFormato] = useState("todos");
  const [aviso, setAviso] = useState("");
  const [cargando, setCargando] = useState(true);
  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await sb().from("mk_publicaciones").select("*").eq("negocio_id", negocio.id).order("fecha", { ascending: false }).limit(300);
    if (error) setAviso(error.message); else { setLista((data ?? []) as Pub[]); setAviso(""); }
    setCargando(false);
  }, [negocio.id]);
  useEffect(() => { void cargar(); }, [cargar]);
  const recursos = useMemo(() => {
    const mapa = new Map<string, { url: string; p: Pub }>();
    for (const p of lista) for (const url of [p.imagen, ...(p.imagenes ?? [])]) {
      if (url && !mapa.has(url)) mapa.set(url, { url, p });
    }
    return [...mapa.values()];
  }, [lista]);
  const visibles = recursos.filter(({ url, p }) => {
    const video = /\.mp4($|\?)/i.test(url);
    return (formato === "todos" || (formato === "video" ? video : !video && (formato === "historia" ? p.formato === "historia" : p.formato !== "historia"))) &&
      (p.tema + " " + p.texto + " " + p.prompt_imagen).toLowerCase().includes(busqueda.toLowerCase());
  });
  async function reutilizar(p: Pub, url: string) {
    if (!confirm("¿Crear un nuevo borrador con este recurso? No se publicará automáticamente.")) return;
    const video = /\.mp4($|\?)/i.test(url);
    const { error } = await sb().from("mk_publicaciones").insert({
      negocio_id: negocio.id, fecha: new Date(Date.now() + 86400000).toISOString(), redes: p.redes,
      tema: p.tema, texto: p.texto, prompt_imagen: p.prompt_imagen, imagen: url, imagenes: [url],
      formato: video ? (p.formato === "historia" ? "historia" : "reel") : (p.formato === "historia" ? "historia" : "feed"), estado: "borrador"
    });
    setAviso(error ? error.message : "Borrador creado. Revísalo en Calendario antes de aprobar.");
  }
  return <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
    <b>Biblioteca multimedia</b>
    <div className="tarjeta" style={{padding:12,gap:10}}><b>Carruseles guardados</b><button type="button" className="btn btn-borde" onClick={()=>void cargarColecciones()}>Actualizar carruseles</button>{errorColecciones&&<p role="alert">{errorColecciones}</p>}{colecciones.length===0&&!errorColecciones&&<small className="suave">No hay carruseles guardados.</small>}{colecciones.filter(c=>(c.producto+" "+c.laminas.join(" ")).toLowerCase().includes(busqueda.toLowerCase())).map(c=><article key={c.id} className="tarjeta" style={{padding:12,gap:8}}><b>{c.producto} · {c.imagenes.length} láminas</b><small>{dia(c.fecha)}</small><div style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:6}}>{c.imagenes.map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={c.laminas[i]} loading="lazy" style={{width:"100%"}}/></a>)}</div><button type="button" className="btn btn-borde" onClick={()=>void descargarCarrusel(c.imagenes,c.producto).catch(e=>setErrorColecciones(e.message))}>Descargar ZIP</button></article>)}</div>
    <p className="suave">Recursos de las últimas 300 publicaciones del negocio. Reutiliza imágenes sin volver a generarlas.</p>
    <div className="fila-edit">
      <input aria-label="Buscar recursos" placeholder="Buscar por producto, tema o escena" value={busqueda} onChange={e => setBusqueda(e.target.value)} />
      <select aria-label="Formato" value={formato} onChange={e => setFormato(e.target.value)}><option value="todos">Todos</option><option value="foto">Publicaciones</option><option value="historia">Historias</option><option value="video">Videos</option></select>
      <button className="btn btn-borde" onClick={cargar} disabled={cargando}>Actualizar</button>
    </div>
    {aviso && <p role="status">{aviso}</p>}
    <small className="suave">{cargando ? "Cargando…" : visibles.length + " recursos"}</small>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 16 }}>
      {visibles.map(({url,p}) => <article key={url} className="tarjeta" style={{ padding: 12, gap: 10 }}>
        {/\.mp4($|\?)/i.test(url) ? <video src={url} controls muted preload="none" style={{ width: "100%", height: 220, objectFit: "contain" }} /> : <img src={url} alt={p.tema} loading="lazy" style={{ width: "100%", height: 220, objectFit: "contain" }} />}
        <b>{p.tema}</b>
        <a className="btn btn-borde" href={url} target="_blank" rel="noopener noreferrer">Abrir recurso</a>
        <button className="btn btn-azul" onClick={() => reutilizar(p,url)}>Reutilizar como borrador</button>
      </article>)}
    </div>
  </div>;
}


/** ZIP sin compresión: las imágenes PNG ya están comprimidas. */
async function descargarCarrusel(urls: string[], producto: string) {
  const partes: BlobPart[] = [], central: BlobPart[] = [];
  let offset = 0, tamCentral = 0;
  const crc32 = (bytes: Uint8Array) => {
    let crc = 0xffffffff;
    for (const b of bytes) { crc ^= b; for (let k=0;k<8;k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
    return (crc ^ 0xffffffff) >>> 0;
  };
  for (let i=0;i<urls.length;i++) {
    const respuesta = await fetch(urls[i]);
    if (!respuesta.ok) throw new Error("No se pudo leer la lámina "+(i+1));
    const datos = new Uint8Array(await respuesta.arrayBuffer());
    const nombre = new TextEncoder().encode(producto+"-"+String(i+1).padStart(2,"0")+".png");
    const crc = crc32(datos);
    const local = new ArrayBuffer(30), l = new DataView(local);
    l.setUint32(0,0x04034b50,true); l.setUint16(4,20,true); l.setUint16(12,33,true);
    l.setUint32(14,crc,true); l.setUint32(18,datos.length,true); l.setUint32(22,datos.length,true); l.setUint16(26,nombre.length,true);
    partes.push(local,nombre.buffer,datos.buffer);
    const cab = new ArrayBuffer(46), c = new DataView(cab);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(14,33,true);
    c.setUint32(16,crc,true); c.setUint32(20,datos.length,true); c.setUint32(24,datos.length,true); c.setUint16(28,nombre.length,true); c.setUint32(42,offset,true);
    central.push(cab,nombre.buffer); tamCentral += 46+nombre.length; offset += 30+nombre.length+datos.length;
  }
  const fin = new ArrayBuffer(22), f = new DataView(fin);
  f.setUint32(0,0x06054b50,true); f.setUint16(8,urls.length,true); f.setUint16(10,urls.length,true); f.setUint32(12,tamCentral,true); f.setUint32(16,offset,true);
  const url = URL.createObjectURL(new Blob([...partes,...central,fin],{type:"application/zip"}));
  const enlace = document.createElement("a"); enlace.href=url; enlace.download=producto+"-carrusel.zip"; document.body.appendChild(enlace); enlace.click(); enlace.remove(); setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function Carruseles({negocio}:{negocio:Negocio}) {
  const [grupo,setGrupo]=useState("");
  const [guardando,setGuardando]=useState(false);
  const [modo,setModo]=useState("tarjeta");
  const [progreso,setProgreso]=useState(0);
  const [producto, setProducto] = useState("FactPOS");
  const [laminas, setLaminas] = useState(["", "", "Solicita una demostración"]);
  const [imagenes, setImagenes] = useState<string[]>([]);
  const [descargando,setDescargando]=useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const cambiar = (l: string[]) => { setLaminas(l); setImagenes([]); };
  async function generar() {
    setOcupado(true); setAviso(""); setImagenes([]);
    const grupoNuevo=crypto.randomUUID(); setGrupo(grupoNuevo);
    try {
      if(modo==="foto") {
        setProgreso(0);
        const hechas:string[]=[];
        for(let indice=0;indice<laminas.length;indice++) {
          const r=await api<{imagenes:string[]}>("/api/marketing/carrusel",{producto,laminas,modo,indice,negocio:negocio.id,grupo:grupoNuevo});
          hechas.push(r.imagenes[0]); setImagenes([...hechas]); setProgreso(indice+1);
        }
      } else {
        const r = await api<{ imagenes: string[] }>("/api/marketing/carrusel", { producto, laminas, negocio:negocio.id, grupo:grupoNuevo });
        setImagenes(r.imagenes);
      }
    } catch (e) { setAviso((e as Error).message); }
    finally { setOcupado(false); }
  }
  return <div className="tarjeta" style={{ padding: 24, gap: 16 }}>
    <b>Carruseles comerciales</b>
    <p className="suave">Diseña de 3 a 6 láminas cuadradas con identidad de marca. Descárgalas en orden para publicar manualmente. No se programan ni se publican desde aquí.</p>
    <label className="campo-form">Producto<select disabled={ocupado} value={producto} onChange={e => { setProducto(e.target.value); setImagenes([]); }}>{["Onetech","FactPOS","FactHome","FactServi","Prezcio"].map(x => <option key={x}>{x}</option>)}</select></label>
    <label className="campo-form">Estilo<select disabled={ocupado} value={modo} onChange={e=>{setModo(e.target.value);setImagenes([]);}}><option value="tarjeta">Tarjetas corporativas (sin IA)</option><option value="foto">Fotografías comerciales IA (3 láminas)</option></select></label>
    {modo==="foto" && <p className="suave">Consume tres generaciones de imagen. Usa exactamente tres láminas.</p>}
    {laminas.map((x,i) => <div key={i} className="fila-edit">
      <label className="campo-form" style={{flex:1}}>Lámina {i+1}<input disabled={ocupado} maxLength={90} value={x} placeholder={i===0?"Gancho o problema":i===laminas.length-1?"Llamado a la acción":"Solución o beneficio"} onChange={e => cambiar(laminas.map((v,j) => j===i?e.target.value:v))} /></label>
      <button className="btn btn-borde" disabled={ocupado || i===0} onClick={() => { const l=[...laminas]; [l[i-1],l[i]]=[l[i],l[i-1]]; cambiar(l); }}>Subir</button>
      <button className="btn btn-borde" disabled={ocupado || laminas.length<=3} onClick={() => cambiar(laminas.filter((_,j)=>j!==i))}>Quitar</button>
    </div>)}
    <div className="fila-edit"><button className="btn btn-borde" disabled={ocupado || laminas.length>=(modo==="foto"?3:6)} onClick={() => cambiar([...laminas.slice(0,-1),"",laminas[laminas.length-1]])}>Añadir lámina</button>
    <button className="btn btn-azul" disabled={ocupado || (modo==="foto" && laminas.length!==3) || laminas.some(x=>!x.trim())} onClick={generar}>{ocupado?(modo==="foto"? "Generando "+progreso+"/3…":"Generando…"):"Generar carrusel"}</button></div>
    {aviso && <p role="status">{aviso}</p>}
    {imagenes.length===laminas.length && <button type="button" className="btn btn-borde" disabled={ocupado||guardando} onClick={async()=>{setGuardando(true);try{await api("/api/marketing/carrusel",{accion:"guardar",negocio:negocio.id,grupo,producto,laminas});setAviso("Carrusel guardado en Biblioteca.");}catch(e){setAviso((e as Error).message);}finally{setGuardando(false);}}}>{guardando?"Guardando…":"Guardar carrusel en biblioteca"}</button>}
    {imagenes.length===laminas.length && <button type="button" className="btn btn-azul" disabled={ocupado||descargando} onClick={async()=>{setDescargando(true);setAviso("");try{await descargarCarrusel(imagenes,producto);}catch(e){setAviso(e instanceof Error?e.message:String(e));}finally{setDescargando(false);}}}>{descargando?"Preparando ZIP…":"Descargar carrusel completo (ZIP)"}</button>}
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:16}}>
      {imagenes.map((url,i)=><div key={i} className="tarjeta" style={{padding:12,gap:8}}><small className="suave">Lámina {i+1} de {laminas.length}</small><img src={url} alt={laminas[i]} style={{width:"100%",borderRadius:8}}/><a className="btn btn-borde" href={url} download={producto+"-carrusel-"+(i+1)+".png"}>Descargar lámina {i+1}</a></div>)}
    </div>
  </div>;
}


function PlanCampana({ negocio }: { negocio: Negocio }) {
  const [producto, setProducto] = useState("FactPOS");
  const [objetivo, setObjetivo] = useState("Solicitudes de demostración");
  const [publico, setPublico] = useState("");
  const [desde, setDesde] = useState(hoy());
  const [duracion, setDuracion] = useState(7);
  const [cantidad, setCantidad] = useState(5);
  const [historias, setHistorias] = useState(3);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [resultado, setResultado] = useState<Pub[]>([]);
  async function generar() {
    setOcupado(true); setAviso(""); setResultado([]);
    try {
      const r = await api<{ publicaciones: Pub[] }>("/api/marketing/plan", {
        negocio: negocio.id, desde, duracion, cantidad, historias, enfoque: "campana",
        indicaciones: "Producto exclusivo: " + producto + ". Objetivo: " + objetivo + ". Público: " + (publico.trim() || negocio.publico) + ". Mantén una narrativa progresiva y un llamado a la acción coherente. No anuncies descuentos no autorizados."
      });
      setResultado(r.publicaciones);
      setAviso("Borradores creados. Revisa y aprueba en Calendario.");
    } catch (e) { setAviso((e as Error).message); }
    finally { setOcupado(false); }
  }
  return <div className="tarjeta" style={{padding:24,gap:14}}>
    <b>Planificador de campañas</b>
    <p className="suave">Crea una secuencia comercial coordinada. Las piezas se guardan como borradores, no se publican automáticamente.</p>
    <label className="campo-form">Producto<select disabled={ocupado} value={producto} onChange={e=>setProducto(e.target.value)}>{["Onetech","FactPOS","FactHome","FactServi","Prezcio"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="campo-form">Objetivo<select disabled={ocupado} value={objetivo} onChange={e=>setObjetivo(e.target.value)}>{["Solicitudes de demostración","Conversaciones por WhatsApp","Reconocimiento de marca","Educación del cliente","Ventas"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label className="campo-form">Público específico<textarea disabled={ocupado} rows={2} value={publico} onChange={e=>setPublico(e.target.value)} placeholder="Opcional: supermercados, mueblerías, empresas de servicios…" /></label>
    <div className="fila-edit">
      <label className="campo-form">Inicio<input disabled={ocupado} type="date" value={desde} min={hoy()} onChange={e=>setDesde(e.target.value)} /></label>
      <label className="campo-form">Duración<select disabled={ocupado} value={duracion} onChange={e=>setDuracion(Number(e.target.value))}>{[3,7,14,21,30].map(x=><option key={x} value={x}>{x} días</option>)}</select></label>
      <label className="campo-form">Publicaciones<select disabled={ocupado} value={cantidad} onChange={e=>setCantidad(Number(e.target.value))}>{[0,3,5,7,10,14].map(x=><option key={x}>{x}</option>)}</select></label>
      <label className="campo-form">Historias<select disabled={ocupado} value={historias} onChange={e=>setHistorias(Number(e.target.value))}>{[0,3,5,7,10,14].map(x=><option key={x}>{x}</option>)}</select></label>
    </div>
    <button className="btn btn-azul" disabled={ocupado || !desde || desde<hoy() || cantidad+historias===0} onClick={generar}>{ocupado?"Planificando…":"Generar campaña"}</button>
    {aviso && <p role="status">{aviso}</p>}
    {[...resultado].sort((a,b)=>a.fecha.localeCompare(b.fecha)).map(p=><div key={p.id} className="tarjeta" style={{padding:12,gap:4}}><small className="suave">{dia(p.fecha)} · {hora(p.fecha)} · {p.formato}</small><b>{p.tema}</b><span>{p.texto}</span></div>)}
  </div>;
}


function Analiticas({ negocio }: { negocio: Negocio }) {
  const [dias,setDias]=useState(30);
  const [lista,setLista]=useState<Pub[]>([]);
  const [embudo,setEmbudo]=useState<DatosEmbudo|null>(null);
  const [error,setError]=useState("");
  const [cargando,setCargando]=useState(true);
  const [orden,setOrden]=useState("alcance");
  useEffect(()=>{
    let activo=true;
    async function cargar(){
      setCargando(true);setError("");setLista([]);setEmbudo(null);
      try {
        const inicio=new Date(Date.now()-dias*86400000).toISOString();
        const fin=new Date().toISOString();
        const filas:Pub[]=[];
        for(let offset=0;;offset+=500){
          const {data,error}=await sb().from("mk_publicaciones").select("*").eq("negocio_id",negocio.id).eq("estado","publicada").gte("fecha",inicio).lte("fecha",fin).order("fecha",{ascending:false}).order("id").range(offset,offset+499);
          if(error) throw error;
          filas.push(...((data??[]) as Pub[]));
          if(!data || data.length<500) break;
        }
        const e=await sb().rpc("mk_embudo",{p_negocio:negocio.id,p_dias:dias});
        if(!activo)return;
        setLista(filas);
        if(e.error)setError("Embudo: "+e.error.message);else setEmbudo(e.data as DatosEmbudo);
      }catch(e){if(activo)setError((e as Error).message);}
      finally{if(activo)setCargando(false);}
    }
    void cargar();return()=>{activo=false;};
  },[negocio.id,dias]);
  const valor=(p:Pub,k:string)=>k==="clics"?(p.clics??0):k==="interacciones"?["reacciones","comentarios","guardados","compartidos"].reduce((a,x)=>a+(p.metricas?.[x]??0),0):(p.metricas?.[k]??0);
  const total=(l:Pub[],k:string)=>l.reduce((a,p)=>a+valor(p,k),0);
  const marca=(p:Pub)=>{
    const texto=[p.tema,p.prompt_imagen,p.texto].join(" ");
    const marcas=["FactPOS","FactHome","FactServi","Prezcio"].filter(x=>new RegExp(x,"i").test(texto));
    return marcas.length===1?marcas[0]:marcas.length>1?"Varios sistemas":"Onetech / sin clasificar";
  };
  const grupos=["FactPOS","FactHome","FactServi","Prezcio","Varios sistemas","Onetech / sin clasificar"].map(n=>({n,l:lista.filter(p=>marca(p)===n)}));
  const formatos=["feed","historia","reel"].map(n=>({n,l:lista.filter(p=>(p.formato??"feed")===n)}));
  const num=(x:number)=>x.toLocaleString("es-DO");
  const cobertura=lista.filter(p=>(p.metricas?.alcance??0)>0).length;
  const ranking=[...lista].sort((a,b)=>valor(b,orden)-valor(a,orden)).slice(0,10);
  function tabla(titulo:string,grupos:{n:string;l:Pub[]}[]){
    return <div style={{overflowX:"auto"}}><b>{titulo}</b><table className="tabla-embudo"><thead><tr><th>Grupo</th><th>Piezas</th><th>Alcance acumulado</th><th>Interacciones</th><th>Clics</th></tr></thead><tbody>{grupos.map(({n,l})=><tr key={n}><td>{n}</td><td>{l.length}</td><td>{l.some(p=>typeof p.metricas?.alcance==="number")?num(total(l,"alcance")):"—"}</td><td>{l.some(p=>p.metricas)?num(total(l,"interacciones")):"—"}</td><td>{num(total(l,"clics"))}</td></tr>)}</tbody></table></div>;
  }
  return <div className="tarjeta" style={{padding:24,gap:18}}>
    <div className="fila-edit"><b>Marketing Analytics</b><div className="seg">{[7,30,90].map(x=><button key={x} aria-pressed={dias===x} onClick={()=>setDias(x)}>{x} días</button>)}</div></div>
    {error&&<p role="alert">{error}</p>}
    {cargando?<p className="suave">Cargando métricas…</p>:<>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12}}>
        {[["Publicaciones",num(lista.length)],["Alcance acumulado",cobertura?num(total(lista,"alcance")):"Sin datos"],["Interacciones",lista.some(p=>p.metricas)?num(total(lista,"interacciones")):"Sin datos"],["Clics a WhatsApp",num(total(lista,"clics"))],["Contactos (embudo)",embudo?num(embudo.contactos):"—"],["Demostraciones (embudo)",embudo?num(embudo.demos):"—"],["Clientes (embudo)",embudo?num(embudo.clientes):"—"]].map(([n,v])=><div key={n} className="tarjeta" style={{padding:14,gap:4}}><small className="suave">{n}</small><b style={{fontSize:24}}>{v}</b></div>)}
      </div>
      <small className="suave">Alcance positivo registrado en {cobertura} de {lista.length} piezas; un cero puede indicar falta de datos. El alcance acumulado puede contar a una persona varias veces. Interacciones = reacciones, comentarios, guardados y compartidos disponibles. Los clientes del embudo no equivalen a ventas atribuidas a una publicación.</small>
      {tabla("Rendimiento por producto (clasificación por texto)",grupos)}
      {tabla("Rendimiento por formato",formatos)}
      <div className="fila-edit"><b>Publicaciones destacadas</b><select aria-label="Ordenar por" value={orden} onChange={e=>setOrden(e.target.value)}><option value="alcance">Alcance</option><option value="interacciones">Interacciones</option><option value="clics">Clics</option></select></div>
      {ranking.map(p=><div key={p.id} className="tarjeta" style={{padding:12,gap:4}}><b>{p.tema}</b><small className="suave">{dia(p.fecha)} · {marca(p)} · {orden==="clics"||p.metricas?num(valor(p,orden)):"Sin datos"}</small></div>)}
      {!lista.length&&<p className="suave">No hay publicaciones registradas en este período.</p>}
    </>}
  </div>;
}
