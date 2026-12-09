"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Reconocimiento de voz del propio navegador (Chrome en Android, Safari en iPhone): gratis y sin claves. */
type Reconocedor = {
  lang: string; continuous: boolean; interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null;
  start: () => void; stop: () => void;
};
type ConReconocedor = Window & { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor };

/** Dictado: mientras escucha va entregando el texto; al terminar, el texto final. */
export function useDictado(alTexto: (texto: string, final: boolean) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState("");
  const rec = useRef<Reconocedor | null>(null);
  const cb = useRef(alTexto); cb.current = alTexto;
  const [disponible, setDisponible] = useState(false);
  useEffect(() => { const w = window as ConReconocedor; setDisponible(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition)); }, []);

  const parar = useCallback(() => { rec.current?.stop(); }, []);
  const empezar = useCallback(() => {
    const w = window as ConReconocedor;
    const Clase = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Clase) { setError("Este navegador no reconoce la voz. Usa Chrome en Android o Safari en iPhone."); return; }
    hablar(""); // si Valeria está hablando, se calla para escuchar
    const r = new Clase();
    r.lang = "es-DO"; r.continuous = false; r.interimResults = true;
    let texto = "";
    r.onresult = (e) => {
      let parcial = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) texto += t; else parcial += t;
      }
      cb.current((texto + parcial).trim(), false);
    };
    r.onerror = (e) => setError(e.error === "not-allowed" || e.error === "service-not-allowed" ? "Permite el micrófono para hablarle a Valeria." : e.error === "no-speech" ? "No te escuché. Toca el micrófono y habla." : "");
    r.onend = () => { setEscuchando(false); rec.current = null; if (texto.trim()) cb.current(texto.trim(), true); };
    rec.current = r; setError(""); setEscuchando(true);
    try { r.start(); } catch { setEscuchando(false); }
  }, []);
  useEffect(() => () => rec.current?.stop(), []);
  return { escuchando, empezar, parar, error, disponible };
}

/** Valeria lee en voz alta (voz en español del teléfono). Texto vacío = callarse. */
export function hablar(texto: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const limpio = texto.replace(/https?:\/\/\S+/g, "").replace(/[*_#>`]/g, "").replace(/\p{Extended_Pictographic}/gu, "").trim();
  if (!limpio) return;
  const voces = window.speechSynthesis.getVoices();
  // Una voz femenina en español si la hay (preferencia: República Dominicana, Latinoamérica, España).
  const voz = ["es-DO", "es-US", "es-MX", "es-419", "es-CO", "es-ES", "es"].map((l) => voces.filter((v) => v.lang.replace("_", "-").startsWith(l)))
    .map((vs) => vs.find((v) => /paulina|m[oó]nica|helena|sabina|female|mujer|google español de estados unidos/i.test(v.name)) ?? vs[0]).find(Boolean);
  // Frases cortas: el iPhone corta las lecturas largas.
  for (const frase of limpio.match(/[^.!?¿¡\n]+[.!?]*|\n+/g) ?? [limpio]) {
    if (!frase.trim()) continue;
    const u = new SpeechSynthesisUtterance(frase.trim());
    u.lang = voz?.lang ?? "es-US"; if (voz) u.voice = voz; u.rate = 1.03;
    window.speechSynthesis.speak(u);
  }
}
