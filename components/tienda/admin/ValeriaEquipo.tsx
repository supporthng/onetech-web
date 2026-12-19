"use client";
import { useEffect, useRef, useState } from "react";
import { sb } from "@/lib/sesion";
import { hablar, useDictado } from "@/components/valeria-app/voz";

type M = { rol: "usuario" | "agente"; texto: string };
const SUGERENCIAS_VENTAS = ["¿A quién tengo que llamar hoy?", "¿Qué prospectos calientes hay?", "Redacta un WhatsApp de seguimiento para un prospecto de FactPOS", "¿Qué cotizaciones están pendientes?"];
const SUGERENCIAS = ["¿Qué prospectos entraron esta semana?", "Resúmeme la cotización #502", "Redacta un WhatsApp de seguimiento para un prospecto de FactHome", "¿Qué se publica en redes los próximos días?"];
const CLAVE = "onetech-valeria-equipo";

/** Burbuja de Valeria para el equipo, dentro del portal. Con «completa», ocupa la pantalla (app de Valeria). */
export default function ValeriaEquipo({ completa = false, ventas = false }: { completa?: boolean; ventas?: boolean }) {
  const [abierta, setAbierta] = useState(completa);
  const [msgs, setMsgs] = useState<M[]>([]);
  const [texto, setTexto] = useState("");
  const [pensando, setPensando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  // Voz: hablarle con el micrófono y, si se activa, que lea sus respuestas.
  const [conVoz, setConVoz] = useState(false);
  useEffect(() => { try { setConVoz(localStorage.getItem("valeria-voz") === "1"); } catch {} }, []);
  // Habla todo lo que necesites (con pausas); al tocar ■ o Enviar, se manda completo.
  const dictado = useDictado((t, final) => { setTexto(t); if (final && t.trim()) enviar(t, true); });

  useEffect(() => { try { const g = sessionStorage.getItem(CLAVE); if (g) setMsgs(JSON.parse(g)); } catch {} }, []);
  useEffect(() => { try { sessionStorage.setItem(CLAVE, JSON.stringify(msgs.slice(-30))); } catch {} fin.current?.scrollIntoView({ block: "end" }); }, [msgs, abierta]);

  async function enviar(t: string, porVoz = false) {
    const limpio = t.trim();
    if (!limpio || pensando) return;
    const nuevos: M[] = [...msgs, { rol: "usuario", texto: limpio }];
    setMsgs(nuevos); setTexto(""); setPensando(true);
    try {
      const { data } = await sb().auth.getSession();
      const r = await fetch("/api/portal/valeria", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify({ mensajes: nuevos }) });
      const d = await r.json().catch(() => ({}));
      const resp = d.texto || d.error || "No pude responder ahora.";
      setMsgs([...nuevos, { rol: "agente", texto: resp }]);
      if (conVoz || porVoz) hablar(resp);
    } catch { setMsgs([...nuevos, { rol: "agente", texto: "Sin conexión. Intenta de nuevo." }]); }
    setPensando(false);
  }

  return (
    <>
      {abierta && (
        <div className={"ve-panel" + (completa ? " ve-completa" : "")} role={completa ? "region" : "dialog"} aria-label="Valeria para el equipo">
          <div className="ve-cabeza">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/api/valeria/avatar" alt="" width={36} height={36} />
            <span style={{ flex: 1 }}><b>Valeria</b><small>Asistente del equipo · lee los datos del portal</small></span>
            <button type="button" className="ve-mini" aria-pressed={conVoz} title={conVoz ? "Valeria lee sus respuestas" : "Valeria no habla"}
              onClick={() => { const v = !conVoz; setConVoz(v); if (!v) hablar(""); try { localStorage.setItem("valeria-voz", v ? "1" : "0"); } catch {} }}>{conVoz ? "🔊" : "🔈"}</button>
            {msgs.length > 0 && <button type="button" className="ve-mini" onClick={() => { setMsgs([]); hablar(""); }}>Nueva</button>}
            {!completa && <button type="button" className="ve-mini" onClick={() => setAbierta(false)} aria-label="Cerrar">×</button>}
          </div>
          <div className="ve-cuerpo">
            {msgs.length === 0 && (
              <div className="ve-sugerencias">
                <p>Pregúntame por prospectos, cotizaciones, pedidos, precios o pídeme redactar un mensaje.</p>
                {(ventas ? SUGERENCIAS_VENTAS : SUGERENCIAS).map((s) => <button key={s} type="button" onClick={() => enviar(s)}>{s}</button>)}
              </div>
            )}
            {msgs.map((m, i) => <div key={i} className={`ve-msg ${m.rol}`}>{m.texto}</div>)}
            {pensando && <div className="ve-msg agente ve-pensando">Valeria está buscando…</div>}
            <div ref={fin} />
          </div>
          {dictado.error && <small style={{ color: "#FF8A80", padding: "0 14px" }}>{dictado.error}</small>}
          <form className="ve-form" onSubmit={(e) => { e.preventDefault(); if (dictado.escuchando) dictado.parar(); else enviar(texto); }}>
            {dictado.disponible && (
              <button type="button" className={"ve-mic" + (dictado.escuchando ? " activo" : "")} onClick={dictado.escuchando ? dictado.parar : dictado.empezar}
                aria-label={dictado.escuchando ? "Terminar y enviar" : "Hablarle a Valeria"} disabled={pensando}>{dictado.escuchando ? "■" : "🎤"}</button>
            )}
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={1} placeholder={dictado.escuchando ? "Te escucho… toca ■ cuando termines" : "Escribe o habla a Valeria…"} aria-label="Mensaje para Valeria"
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (dictado.escuchando) dictado.parar(); else enviar(texto); } }} />
            <button type="submit" className="btn btn-azul" disabled={pensando || (!texto.trim() && !dictado.escuchando)}>Enviar</button>
          </form>
        </div>
      )}
      {!abierta && (
        <button type="button" className="ve-burbuja" onClick={() => setAbierta(true)} aria-label="Abrir Valeria">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/valeria/avatar" alt="" width={44} height={44} /><span>Valeria</span>
        </button>
      )}
    </>
  );
}
