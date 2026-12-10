import type { JSONValue } from "ai";

/** Para qué usa Valeria la IA. Cada llamada lleva su etiqueta en Vercel AI Gateway y así el gasto se puede desglosar. */
export const USOS_IA = {
  "chat-clientes": "Chat con clientes",
  "chat-equipo": "Chat con el equipo",
  planificacion: "Planificación semanal",
  crear: "Crear piezas",
  redactar: "Reescribir textos",
  comentarios: "Responder comentarios",
  noticias: "Buscar noticias",
  festivos: "Saludos de días festivos",
  "foto-ia": "Fotos con IA",
  imagen: "Imágenes de publicaciones",
  carrusel: "Carruseles",
  video: "Videos con IA",
} as const;
export type UsoIa = keyof typeof USOS_IA;

/** Opciones del proveedor con la etiqueta del uso, sumadas a las que ya tenga la llamada (por ejemplo, las de Groq). */
export function conUso(uso: UsoIa, otras: Record<string, Record<string, JSONValue>> = {}): Record<string, Record<string, JSONValue>> {
  return { ...otras, gateway: { tags: [`valeria:${uso}`] } };
}

/** Nombre amable de un modelo para el desglose. */
export function nombreModelo(m: string) {
  const s = m.toLowerCase();
  if (s.includes("claude")) return "Texto (Claude)";
  if (s.includes("gpt-image")) return "Fotos (GPT Image)";
  if (s.includes("flux")) return "Imágenes (Flux)";
  if (s.includes("veo")) return "Video (Veo)";
  if (s.includes("gpt-oss")) return "Texto (GPT-OSS)";
  return m;
}
