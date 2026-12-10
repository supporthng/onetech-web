"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";

type Mensaje = { rol: "usuario" | "agente"; texto: string; acciones?: { tipo: string; texto: string; url: string }[] };
const CLAVE = "onetech-agente";
const SALUDO: Mensaje = { rol: "agente", texto: `¡Hola! 👋 Soy **${NOMBRE_AGENTE}**, la asistente virtual de Onetech. Te ayudo con FactPOS, FactServi, Prezcio y nuestros equipos: precios, planes o una demostración. ¿Qué tipo de negocio tienes?` };
const SUGERENCIAS = ["¿Qué es FactPOS?", "¿Cuánto cuesta?", "Quiero una demostración", "Hablar con una persona"];

/** Texto con **negritas**, enlaces y saltos de línea, sin HTML del modelo. */
function Texto({ t }: { t: string }) {
  return (
    <>
      {t.split("\n").map((linea, i) => (
        <span key={i} style={{ display: "block", minHeight: linea ? undefined : 8 }}>
          {linea.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g).map((p, j) =>
            p.startsWith("**") && p.endsWith("**") ? <b key={j}>{p.slice(2, -2)}</b>
              : /^https?:\/\//.test(p) ? <a key={j} href={p} target="_blank" rel="noopener">{p.replace(/^https?:\/\/(www\.)?/, "")}</a>
                : p.replace(/^[-*] /, "• "))}
        </span>
      ))}
    </>
  );
}

export default function AgenteChat() {
  const ruta = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([SALUDO]);
  const [prospecto, setProspecto] = useState<string | null>(null);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { const g = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null"); if (g?.mensajes?.length) { setMensajes(g.mensajes); setProspecto(g.prospecto ?? null); } } catch { /* sin almacenamiento */ }
  }, []);
  useEffect(() => {
    try { sessionStorage.setItem(CLAVE, JSON.stringify({ mensajes: mensajes.slice(-30), prospecto })); } catch { /* sin almacenamiento */ }
    fin.current?.scrollIntoView({ block: "end" });
  }, [mensajes, prospecto, abierto]);

  if (ruta?.startsWith("/admin") || ruta?.startsWith("/marketing") || ruta?.startsWith("/cuenta")) return null;

  async function enviar(t: string) {
    const limpio = t.trim();
    if (!limpio || ocupado) return;
    const lista = [...mensajes, { rol: "usuario" as const, texto: limpio }];
    setMensajes(lista); setTexto(""); setOcupado(true);
    try {
      const r = await fetch("/api/agente", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensajes: lista.filter((m) => m !== SALUDO).map(({ rol, texto }) => ({ rol, texto })), pagina: ruta, prospecto }) });
      const d = await r.json();
      if (d.prospecto) setProspecto(d.prospecto);
      // Como una persona en el chat: cada párrafo llega como un mensaje, con «escribiendo…» entre uno y otro.
      const partes = String(d.texto ?? "No pude responder. Intente de nuevo.").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
      const grupos = partes.length > 3 ? [partes.slice(0, partes.length - 2).join("\n\n"), ...partes.slice(-2)] : partes;
      for (let i = 0; i < grupos.length; i++) {
        if (i > 0) await new Promise((r) => setTimeout(r, Math.min(1800, 500 + grupos[i].length * 12)));
        const ultimo = i === grupos.length - 1;
        setMensajes((m) => [...m, { rol: "agente", texto: grupos[i], acciones: ultimo ? d.acciones : undefined }]);
      }
    } catch {
      setMensajes((m) => [...m, { rol: "agente", texto: "Se perdió la conexión. Intente de nuevo o escríbanos por WhatsApp." }]);
    }
    setOcupado(false);
  }

  return (
    <>
      {!abierto && (
        <button type="button" className="agente-boton" onClick={() => setAbierto(true)} aria-label={`Hablar con ${NOMBRE_AGENTE}, la asistente virtual`}>
          <img className="agente-avatar" src="/api/valeria/avatar" alt="" aria-hidden /><span>Pregúntale a {NOMBRE_AGENTE}</span>
        </button>
      )}
      {abierto && (
        <div className="agente-panel" role="dialog" aria-label={`Chat con ${NOMBRE_AGENTE}`}>
          <div className="agente-cabeza">
            <img className="agente-avatar" src="/api/valeria/avatar" alt="" aria-hidden />
            <span style={{ flex: 1 }}><b>{NOMBRE_AGENTE}</b><small>Asistente virtual de Onetech · IA</small></span>
            {mensajes.length > 1 && <button type="button" className="agente-x" title="Empezar de nuevo" onClick={() => { setMensajes([SALUDO]); setProspecto(null); }}>↺</button>}
            <button type="button" className="agente-x" aria-label="Cerrar" onClick={() => setAbierto(false)}>✕</button>
          </div>
          <div className="agente-cuerpo" aria-live="polite">
            {mensajes.map((m, i) => (
              <div key={i} className={`agente-msg ${m.rol}`}>
                <Texto t={m.texto} />
                {m.acciones?.map((a, j) => <a key={j} className="agente-accion" href={a.url} target="_blank" rel="noopener">{a.tipo === "whatsapp" ? "💬 " : ""}{a.texto}</a>)}
              </div>
            ))}
            {ocupado && <div className="agente-msg agente"><span className="agente-puntos"><i /><i /><i /></span></div>}
            {mensajes.length === 1 && (
              <div className="agente-sugerencias">{SUGERENCIAS.map((s) => <button key={s} type="button" onClick={() => enviar(s)}>{s}</button>)}</div>
            )}
            <div ref={fin} />
          </div>
          <form className="agente-pie" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escriba su pregunta…" maxLength={1000} aria-label="Mensaje" />
            <button type="submit" disabled={ocupado || !texto.trim()} aria-label="Enviar">➤</button>
          </form>
          <small className="agente-aviso">Respuestas generadas con IA. Para comprar o cotizar, le atiende una persona.</small>
        </div>
      )}
    </>
  );
}
