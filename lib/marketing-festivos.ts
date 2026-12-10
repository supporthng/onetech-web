import { generateText, Output } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { conRespaldo } from "@/lib/marketing";
import { festivosEntre } from "@/lib/festivos";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";
import { conUso } from "@/lib/gasto-ia";

const Saludos = z.object({ saludos: z.array(z.object({ id: z.string(), frase: z.string().describe("Frase corta para la imagen, máximo 10 palabras"), texto: z.string().describe("Texto de la publicación") })) });

/** Crea los borradores de felicitación (con Valeria) de las fechas especiales entre dos días que aún no tengan uno. */
export async function crearFestivos(sb: SupabaseClient, negocio: string, desde: string, hasta: string, nombre = "Onetech") {
  const { data: ya } = await sb.from("mk_publicaciones").select("festivo, fecha").eq("negocio_id", negocio).not("festivo", "is", null);
  const filas = await filasFestivos(negocio, desde, hasta, nombre, (ya ?? []).map((x) => `${x.festivo}:${String(x.fecha).slice(0, 4)}`));
  if (!filas.length) return [];
  const { data, error } = await sb.from("mk_publicaciones").insert(filas).select();
  if (error) throw error;
  return data ?? [];
}

/** Las felicitaciones que faltan entre dos días, listas para guardar. «hechos» = ["navidad:2026", …]. */
export async function filasFestivos(negocio: string, desde: string, hasta: string, nombre: string, hechos: string[]) {
  const faltan = festivosEntre(desde, hasta).filter((f) => !hechos.includes(`${f.id}:${f.fecha.slice(0, 4)}`));
  if (!faltan.length) return [];
  let escritos: z.infer<typeof Saludos>["saludos"] = [];
  try {
    const r = await conRespaldo((model) => generateText({
      model,
      output: Output.object({ schema: Saludos }),
      providerOptions: conUso("festivos", { groq: { structuredOutputs: true } }),
      system: `Eres el community manager de ${nombre} en República Dominicana. ${NOMBRE_AGENTE} es la asistente virtual de la marca y es quien felicita: habla en primera persona, cálida, cercana y alegre, en español dominicano. Nada de vender en estas fechas: solo felicitar, conectar y dejar una sonrisa. Nunca inventas cifras ni clientes.`,
      prompt: `Escribe una felicitación para cada fecha especial. Texto de 30 a 70 palabras, firmado como "— ${NOMBRE_AGENTE} y el equipo de ${nombre}", con una pregunta o invitación a comentar para enganchar, y 3 a 5 hashtags (incluye #${nombre}). La frase es para la imagen, debajo del saludo.\n\n${faltan.map((f) => `- id: ${f.id} · ${f.nombre} (${f.fecha}) · idea: ${f.idea}`).join("\n")}`,
    }));
    escritos = r.output.saludos;
  } catch { /* sin IA: un texto sencillo */ }
  const filas = faltan.map((f) => {
    const e = escritos.find((x) => x.id === f.id);
    return {
      negocio_id: negocio, festivo: f.id, formato: "feed", estado: "borrador", redes: ["facebook", "instagram"],
      fecha: new Date(`${f.fecha}T09:00:00-04:00`).toISOString(),
      tema: f.saludo,
      texto: e?.texto ?? `${f.saludo} 🎉\nDe parte de ${NOMBRE_AGENTE} y todo el equipo de ${nombre}, les deseamos un día lleno de alegría junto a los suyos.\n¿Cómo lo celebran ustedes? 👇\n\n#${nombre} #RepúblicaDominicana`,
      prompt_imagen: e?.frase ?? "",
    };
  });
  return filas;
}
