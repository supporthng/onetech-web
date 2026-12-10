import { generateText, Output } from "ai";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MODELO_TEXTO, conRespaldo } from "@/lib/marketing";
import { GUIA_MARKETING } from "@/lib/marketing-guia";
import { guiaLanzamiento, type Lanzamientos } from "@/lib/marketing-etapas";
import { conUso } from "@/lib/gasto-ia";

const SITIO = "https://www.onetechrd.com";

const Pieza = z.object({
  tema: z.string().describe("El gancho: frase corta y potente, máximo 8 palabras; va escrita en grande en la imagen"),
  texto: z.string().describe("Feed y reel: texto final de 40 a 120 palabras, con saltos de línea, un llamado a la acción y 4 a 7 hashtags. Historia: SOLO la frase de la imagen, máximo 14 palabras, sin hashtags"),
  prompt_imagen: z.string().describe("Descripción en inglés de una foto que acompañe la pieza, sin texto dentro de la imagen"),
  gancho: z.enum(["pregunta", "dato", "error_comun", "historia", "lista", "reto", "beneficio"]),
  escena_problema: z.string().describe("SOLO reel (si no, vacío): escena 2 del video, el problema en máximo 9 palabras"),
  escena_solucion: z.string().describe("SOLO reel (si no, vacío): escena 3, cómo lo resuelve el sistema nombrándolo, máximo 10 palabras"),
  escena_llamado: z.string().describe("SOLO reel (si no, vacío): escena 4, el llamado en máximo 7 palabras"),
});

export type Crear = { idea: string; formato?: "feed" | "historia" | "reel"; fecha?: string | null; aprobar?: boolean };

/** Fecha por defecto: mañana a las 12:30 (hora de RD), el horario principal de la guía. */
function manana1230() {
  const rd = new Date(Date.now() - 4 * 3600_000 + 86400_000).toISOString().slice(0, 10);
  return new Date(`${rd}T12:30:00-04:00`).toISOString();
}

/**
 * Valeria crea una pieza a partir de una idea (desde la app o el chat): escribe el gancho y el texto con el perfil de la
 * marca, la guía de marketing y la etapa de lanzamiento de cada marca, le pone la imagen de la marca y la deja en el
 * calendario (en borrador, salvo que se pida aprobarla). Usa la sesión del dueño: lo protege la RLS.
 */
export async function crearPublicacion(sb: SupabaseClient, c: Crear) {
  const idea = c.idea.trim().slice(0, 800);
  if (idea.length < 4) throw new Error("Cuéntame la idea con un poco más de detalle.");
  const formato = c.formato ?? "feed";
  const { data: n, error: e1 } = await sb.from("mk_negocios").select("id,nombre,descripcion,publico,tono,productos,llamado,hashtags,evitar,lanzamientos").order("creado").limit(1).maybeSingle();
  if (e1 || !n) throw new Error(e1?.message ?? "No hay negocio de marketing configurado.");
  const fecha = c.fecha ? new Date(c.fecha) : new Date(manana1230());
  if (isNaN(fecha.getTime())) throw new Error("La fecha no es válida.");
  const semana = new Date(fecha.getTime() - 4 * 3600_000).toISOString().slice(0, 10);

  const { output } = await conRespaldo((model) => generateText({
    model,
    output: Output.object({ schema: Pieza }),
    providerOptions: conUso("crear", { groq: { structuredOutputs: true } }),
    system: "Eres Valeria, la community manager de Onetech en República Dominicana. Escribes con energía, en español dominicano natural: gancho fuerte al inicio, frases cortas y directo al beneficio. Nunca inventas testimonios, cifras, clientes, precios ni ofertas: usas solo los datos del negocio.",
    prompt: `Crea UNA pieza de formato «${formato}» para Facebook e Instagram con esta idea del dueño:
«${idea}»

${guiaLanzamiento(n.lanzamientos as Lanzamientos | null, semana)}

${GUIA_MARKETING}

NEGOCIO: ${n.nombre}
QUÉ HACE: ${n.descripcion}
PÚBLICO: ${n.publico}
TONO: ${n.tono}
PRODUCTOS Y PRECIOS: ${n.productos}
LLAMADO A LA ACCIÓN: ${n.llamado}
HASHTAGS BASE: ${n.hashtags}
EVITAR: ${n.evitar}
${formato === "historia" ? "Es una HISTORIA: el texto es solo la frase de la imagen (máximo 14 palabras, con gancho)." : formato === "reel" ? "Es un REEL de 4 escenas (30 segundos): el tema es el gancho de la escena 1 (máximo 9 palabras); llena escena_problema, escena_solucion y escena_llamado; el texto es la descripción con el tip completo, el llamado y los hashtags." : ""}`,
  }), MODELO_TEXTO);

  const id = randomUUID();
  const imagen = formato === "reel" ? `${SITIO}/api/marketing/reel/${id}.mp4` : `${SITIO}/api/marketing/img/${id}.png`;
  const fila = { id, negocio_id: n.id, fecha: fecha.toISOString(), redes: ["facebook", "instagram"], formato, tema: output.tema.trim(), texto: output.texto.trim(),
    prompt_imagen: output.prompt_imagen, gancho: output.gancho, imagen, estado: c.aprobar ? "aprobada" : "borrador",
    guion: formato === "reel" && output.escena_problema.trim() ? { problema: output.escena_problema.trim(), solucion: output.escena_solucion.trim(), llamado: output.escena_llamado.trim() } : null };
  const { data, error } = await sb.from("mk_publicaciones").insert(fila).select("id,fecha,estado,formato,tema,texto,imagen,redes,error,clics,metricas").single();
  if (error) throw new Error(error.message);
  return data;
}
