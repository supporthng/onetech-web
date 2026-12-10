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
      <Interruptor />
      <Notificaciones />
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

/** Valeria contesta WhatsApp o lo atiende el equipo (solo el dueño lo cambia). */
function Interruptor() {
  const [c, setC] = useState<{ valeria: boolean; puede: boolean } | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => { api<{ valeria: boolean; puede: boolean }>({ accion: "config" }).then(setC).catch((e) => setAviso((e as Error).message)); }, []);
  if (!c) return aviso ? <small style={{ color: "#FF8A80" }}>{aviso}</small> : null;
  const cambiar = async () => {
    if (c.valeria && !confirm("¿Apagar a Valeria en WhatsApp? Los mensajes te llegarán a ti y a tu equipo para contestar.")) return;
    try { setC(await api({ accion: "valeria", activo: !c.valeria })); setAviso(""); } catch (e) { setAviso((e as Error).message); }
  };
  return (
    <div className="tarjeta" style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ flex: 1 }}>
        <b>{c.valeria ? "🤖 Valeria contesta" : "🙋 Contesta el equipo"}</b>
        <small className="suave" style={{ display: "block" }}>{c.valeria ? "Responde sola; entra a un chat para escribir tú o tomar el control." : "Valeria no responde: cada mensaje te llega como notificación para contestar aquí."}</small>
        {aviso && <small style={{ color: "#FF8A80", display: "block" }}>{aviso}</small>}
      </span>
      {c.puede && <button type="button" className="ve-mini" onClick={cambiar}>{c.valeria ? "Apagar" : "Encender"}</button>}
    </div>
  );
}

const base64AUint8 = (b64: string) => {
  const p = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (ch) => ch.charCodeAt(0));
};
const apiPush = async <T,>(cuerpo: unknown): Promise<T> => {
  const { data } = await sb().auth.getSession();
  const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error ?? "No se pudo completar.");
  return d as T;
};

/** Activa las notificaciones de WhatsApp en este teléfono (en iPhone, con la app agregada a la pantalla de inicio). */
function Notificaciones() {
  const [estado, setEstado] = useState<"cargando" | "no" | "activas" | "inactivas" | "iphone" | "bloqueadas">("cargando");
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        const ios = /iPhone|iPad/.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone;
        setEstado(ios ? "iphone" : "no"); return;
      }
      if (Notification.permission === "denied") { setEstado("bloqueadas"); return; }
      const reg = await navigator.serviceWorker.register("/valeria-sw.js");
      setEstado((await reg.pushManager.getSubscription()) ? "activas" : "inactivas");
    })().catch(() => setEstado("no"));
  }, []);
  const activar = async () => {
    setAviso("Activando…");
    try {
      if ((await Notification.requestPermission()) !== "granted") { setEstado("bloqueadas"); setAviso(""); return; }
      const reg = await navigator.serviceWorker.register("/valeria-sw.js");
      await navigator.serviceWorker.ready;
      const { clave } = await apiPush<{ clave: string }>({ accion: "clave" });
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(clave) });
      await apiPush({ accion: "activar", sub: sub.toJSON() });
      setEstado("activas"); setAviso("Listo: te llegó una notificación de prueba.");
    } catch (e) { setAviso((e as Error).message); }
  };
  const desactivar = async () => {
    const reg = await navigator.serviceWorker.getRegistration("/valeria-sw.js");
    const sub = await reg?.pushManager.getSubscription();
    if (sub) { await apiPush({ accion: "desactivar", sub: sub.toJSON() }).catch(() => {}); await sub.unsubscribe(); }
    setEstado("inactivas"); setAviso("");
  };
  if (estado === "cargando") return null;
  return (
    <div className="tarjeta" style={{ padding: "12px 14px", display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ flex: 1 }}>
        <b>🔔 Notificaciones {estado === "activas" ? "activadas" : ""}</b>
        <small className="suave" style={{ display: "block" }}>
          {estado === "activas" && "En este teléfono te avisamos de los chats nuevos y, si atiende el equipo, de cada mensaje."}
          {estado === "inactivas" && "Actívalas para que te avise cuando escriban al WhatsApp."}
          {estado === "iphone" && "En iPhone: toca Compartir › «Agregar a pantalla de inicio», abre Valeria desde ese ícono y vuelve aquí."}
          {estado === "bloqueadas" && "Están bloqueadas: permítelas en los ajustes del teléfono para esta app y recarga."}
          {estado === "no" && "Este navegador no permite notificaciones."}
        </small>
        {aviso && <small style={{ display: "block", color: "#FBBF24" }}>{aviso}</small>}
      </span>
      {estado === "inactivas" && <button type="button" className="ve-mini" onClick={activar}>Activar</button>}
      {estado === "activas" && <button type="button" className="ve-mini" onClick={desactivar}>Quitar</button>}
    </div>
  );
}
