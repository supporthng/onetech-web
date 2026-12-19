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

/** Dictado continuo: escucha hasta que la persona toca parar (aunque haga pausas para pensar) y va entregando el texto.
 *  Al parar entrega el texto completo con final = true. El iPhone corta el reconocimiento tras un silencio:
 *  cuando pasa, se vuelve a encender solo y se suma lo dicho antes. */
export function useDictado(alTexto: (texto: string, final: boolean) => void) {
  const [escuchando, setEscuchando] = useState(false);
  const [error, setError] = useState("");
  const rec = useRef<Reconocedor | null>(null);
  const sesion = useRef({ activo: false, base: "", actual: "", inicio: 0 });
  const cb = useRef(alTexto); cb.current = alTexto;
  const [disponible, setDisponible] = useState(false);
  useEffect(() => { const w = window as ConReconocedor; setDisponible(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition)); }, []);

  const unir = (a: string, b: string) => [a.trim(), b.trim()].filter(Boolean).join(" ");
  /** Termina y entrega el texto completo (final). */
  const terminar = useCallback(() => {
    const s = sesion.current;
    if (!s.activo) return;
    s.activo = false;
    const r = rec.current; rec.current = null;
    if (r) { r.onend = null; r.onresult = null; r.onerror = null; try { r.stop(); } catch {} }
    setEscuchando(false);
    const total = unir(s.base, s.actual);
    s.base = ""; s.actual = "";
    cb.current(total, true);
  }, []);

  const arrancar = useCallback(() => {
    const w = window as ConReconocedor;
    const Clase = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    const s = sesion.current;
    if (!Clase || !s.activo) return;
    const r = new Clase();
    r.lang = "es-DO"; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => {
      // Se rearma con todos los resultados de esta vuelta: así no se repiten frases (Safari reenvía las finales).
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      s.actual = t;
      cb.current(unir(s.base, t), false);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") { setError("Permite el micrófono para hablarle a Valeria."); terminar(); }
      // «no-speech» y «aborted» son pausas: se sigue escuchando.
    };
    r.onend = () => {
      if (rec.current !== r) return;
      s.base = unir(s.base, s.actual); s.actual = "";
      // Tope de 5 minutos por si quedó encendido sin querer.
      if (!s.activo || Date.now() - s.inicio > 5 * 60_000) { terminar(); return; }
      try { arrancar(); } catch { terminar(); }
    };
    rec.current = r;
    try { r.start(); } catch { setError("Toca el micrófono para seguir hablando."); terminar(); }
  }, [terminar]);

  const empezar = useCallback(() => {
    const w = window as ConReconocedor;
    if (!(w.SpeechRecognition ?? w.webkitSpeechRecognition)) { setError("Este navegador no reconoce la voz. Usa Chrome en Android o Safari en iPhone."); return; }
    hablar(""); // si Valeria está hablando, se calla para escuchar
    sesion.current = { activo: true, base: "", actual: "", inicio: Date.now() };
    setError(""); setEscuchando(true);
    arrancar();
  }, [arrancar]);

  useEffect(() => () => { sesion.current.activo = false; const r = rec.current; rec.current = null; if (r) { r.onend = null; try { r.stop(); } catch {} } }, []);
  return { escuchando, empezar, parar: terminar, error, disponible };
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
