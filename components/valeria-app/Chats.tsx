"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { sb } from "@/lib/sesion";

type Msj = { rol: string; texto: string; humano?: string };
type Chat = { id: string; usuario: string; nombre: string | null; mensajes: Msj[] | null; pausa_hasta: string | null; actualizado: string };

const api = async <T,>(cuerpo: unknown): Promise<T> => {
  const { data } = await sb().auth.getSession();
  const r = await fetch("/api/marketing/chats", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "No se pudo completar.");
  return d as T;
};
const pausado = (c: Chat) => !!c.pausa_hasta && new Date(c.pausa_hasta) > new Date();
const hora = (s: string) => new Date(s).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "short", timeStyle: "short" });
const quien = (c: Chat) => c.nombre || (/^\d{8,15}$/.test(c.usuario) ? `+${c.usuario}` : "Cliente de WhatsApp");
/** Se puede escribir libre solo dentro de las 24 horas desde el último mensaje del cliente. */
const ventanaAbierta = (c: Chat) => Date.now() - new Date(c.actualizado).getTime() < 24 * 3600_000;

/** Chats de WhatsApp: lo que Valeria habla con los clientes, y el equipo puede contestar o tomar el control. */
export default function Chats() {
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(() => api<{ chats: Chat[] }>({ accion: "lista" }).then((d) => { setChats(d.chats); setError(""); }).catch((e) => setError((e as Error).message)), []);
  useEffect(() => { cargar(); const t = setInterval(cargar, 15000); return () => clearInterval(t); }, [cargar]);

  const chat = chats?.find((c) => c.id === abierto);
  if (chat) return <Conversacion chat={chat} volver={() => setAbierto(null)} recargar={cargar} />;
  return (
    <div className="va-seccion" style={{ display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0 }}>Chats de WhatsApp</h2>
      <small className="suave">Valeria contesta sola. Entra a un chat para leerlo, escribir tú o tomar el control.</small>
      {error && <small style={{ color: "#FF8A80" }}>{error}</small>}
      {!chats && <small className="suave">Cargando…</small>}
      {chats?.length === 0 && <small className="suave">Todavía nadie ha escrito al WhatsApp.</small>}
      {chats?.map((c) => {
        const u = c.mensajes?.at(-1);
        return (
          <button key={c.id} type="button" className="tarjeta" onClick={() => setAbierto(c.id)} style={{ textAlign: "left", font: "inherit", color: "inherit", cursor: "pointer", padding: "12px 14px", display: "grid", gap: 4 }}>
            <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
              <b>🟢 {quien(c)}</b><small className="suave">{hora(c.actualizado)}</small>
            </span>
            <small className="suave" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {u ? `${u.rol === "agente" ? (u.humano ? `${u.humano}: ` : "Valeria: ") : ""}${u.texto}` : ""}
            </small>
            {pausado(c) && <small style={{ color: "#FBBF24" }}>✋ Lo atiende el equipo · Valeria en pausa</small>}
          </button>
        );
      })}
    </div>
  );
}

function Conversacion({ chat, volver, recargar }: { chat: Chat; volver: () => void; recargar: () => void }) {
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { fin.current?.scrollIntoView({ block: "end" }); }, [chat.mensajes?.length]);
  const enviar = async () => {
    if (!texto.trim()) return;
    setEnviando(true); setAviso("");
    try { await api({ accion: "enviar", id: chat.id, texto }); setTexto(""); recargar(); }
    catch (e) { setAviso((e as Error).message); }
    setEnviando(false);
  };
  const pausa = async (horas: number) => {
    try { await api({ accion: "pausa", id: chat.id, horas }); recargar(); setAviso(horas ? `Valeria en pausa ${horas} h en este chat.` : "Valeria vuelve a contestar este chat."); }
    catch (e) { setAviso((e as Error).message); }
  };
  const p = pausado(chat);
  return (
    <div className="va-seccion" style={{ display: "grid", gap: 10, paddingBottom: 150 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" className="ve-mini" onClick={volver}>‹ Chats</button>
        <b style={{ flex: 1 }}>{quien(chat)}</b>
        {p ? <button type="button" className="ve-mini" onClick={() => pausa(0)}>🤖 Devolver a Valeria</button>
          : <button type="button" className="ve-mini" onClick={() => pausa(12)}>✋ Tomar el control</button>}
      </div>
      {p && <small style={{ color: "#FBBF24" }}>Valeria no contesta este chat hasta {hora(chat.pausa_hasta!)}.</small>}
      <div style={{ display: "grid", gap: 8 }}>
        {(chat.mensajes ?? []).map((m, i) => {
          const cliente = m.rol === "usuario";
          return (
            <div key={i} style={{ justifySelf: cliente ? "start" : "end", maxWidth: "85%", background: cliente ? "rgba(255,255,255,.07)" : m.humano ? "#1E7A3C" : "#1559B5", color: "#fff", borderRadius: 14, padding: "8px 12px", whiteSpace: "pre-wrap", fontSize: 15 }}>
              {!cliente && <small style={{ display: "block", opacity: .75, fontSize: 11 }}>{m.humano ?? "Valeria"}</small>}
              {m.texto}
            </div>
          );
        })}
        <div ref={fin} />
      </div>
      <div style={{ position: "fixed", left: 0, right: 0, bottom: "calc(64px + env(safe-area-inset-bottom))", padding: 10, background: "rgba(11,20,48,.97)", borderTop: "1px solid rgba(255,255,255,.08)", display: "grid", gap: 6 }}>
        {aviso && <small style={{ color: "#FBBF24" }}>{aviso}</small>}
        {!ventanaAbierta(chat) && <small className="suave">Pasaron más de 24 h desde su último mensaje: WhatsApp solo deja escribirle con una plantilla.</small>}
        <div style={{ display: "flex", gap: 8 }}>
          <textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={2} placeholder="Escribe tu respuesta…" style={{ flex: 1, resize: "none", borderRadius: 12, padding: 10, font: "inherit", background: "#0b0f17", color: "#fff", border: "1px solid rgba(255,255,255,.12)" }} />
          <button type="button" className="btn btn-azul" disabled={enviando || !texto.trim()} onClick={enviar}>{enviando ? "…" : "Enviar"}</button>
        </div>
        <small className="suave">Al contestar tú, Valeria se pausa 4 horas en este chat.</small>
      </div>
    </div>
  );
}
