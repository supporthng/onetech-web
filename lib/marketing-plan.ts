import { generateText, Output } from "ai";
import { z } from "zod";
import { modeloTexto } from "@/lib/marketing";
import { festivosEntre } from "@/lib/festivos";

export const Plan = z.object({
  publicaciones: z.array(z.object({
    dia: z.number().int().min(0).max(30).describe("Días después de la fecha de inicio (0 = el mismo día)"),
    hora: z.string().describe("Hora local de República Dominicana, formato HH:MM"),
    formato: z.enum(["feed", "historia"]).describe("feed = publicación normal; historia = historia vertical"),
    redes: z.array(z.enum(["facebook", "instagram"])).min(1),
    tema: z.string().describe("El gancho: frase corta y potente, máximo 8 palabras; va escrita en grande en la imagen"),
    texto: z.string().describe("Feed: texto final con llamado a la acción y hashtags. Historia: SOLO la frase que va escrita en la imagen, máximo 14 palabras, sin hashtags"),
    prompt_imagen: z.string().describe("Descripción en inglés de la imagen a generar, sin texto escrito dentro de la imagen"),
  })),
});

/** Contenido que engancha sin vender: lo que hace que la gente comente, guarde y comparta. */
export const VALOR = "Contenido de valor = tips prácticos para dueños de negocio (caja, inventario, ventas, seguridad, tecnología), errores comunes y cómo evitarlos, mensajes que motivan a emprendedores, preguntas que invitan a comentar, listas de 3 cosas, mitos y verdades. El tema es el GANCHO: una frase corta y potente que va escrita en la imagen (ej.: «Lo que no se mide, no crece», «3 señales de que ya necesitas un sistema», «Tu contraseña no puede ser 1234»). El texto empieza con ese gancho, da el tip en pocas líneas con emojis como viñetas y cierra con una pregunta o un «guárdalo y compártelo». Nunca inventes estadísticas ni casos.";

/** Qué tanto se habla de la empresa y qué tanto de los sistemas. */
export const ENFOQUE: Record<string, string> = {
  mezcla: `ENFOQUE: la mayoría (dos de cada tres) es CONTENIDO DE VALOR de Onetech, no anuncios; el resto habla de un sistema (FactPOS, FumiPOS o Prezcio) con un beneficio concreto. ${VALOR}`,
  marca: `ENFOQUE: todas son CONTENIDO DE VALOR de Onetech; los sistemas solo de pasada, si acaso. ${VALOR}`,
  productos: "ENFOQUE: todas sobre los SISTEMAS: FactPOS, FumiPOS y Prezcio, repartidos.",
};

export type Perfil = { id: string; nombre: string; descripcion: string; publico: string; tono: string; productos: string; llamado: string; hashtags: string; evitar: string; estilo_imagen: string };
export type Fila = { negocio_id: string; fecha: string; redes: string[]; formato: "feed" | "historia"; tema: string; texto: string; prompt_imagen: string; estado: string };

/** La IA arma el plan de la semana y lo devuelve listo para guardar (sin guardarlo). */
export async function planear(p: Perfil, o: { desde: string; cantidad: number; historias: number; enfoque?: string; indicaciones?: string; previas: string[] }): Promise<{ filas: Fila[]; fin: string }> {
  const { desde, enfoque = "mezcla", indicaciones = "" } = o;
  const n = Math.max(0, Math.min(14, o.cantidad)), nh = Math.max(0, Math.min(14, o.historias));
  const cantidad = n, historias = nh;
  const dias = Math.max(cantidad, historias, 7);
  const fin = new Date(new Date(`${desde}T12:00:00Z`).getTime() + (dias - 1) * 86400000).toISOString().slice(0, 10);
  const fiestas = festivosEntre(desde, fin);
  const previas = o.previas.map((tema) => ({ tema }));
  const r = await generateText({
      model: modeloTexto(),
      output: Output.object({ schema: Plan }),
      providerOptions: { groq: { structuredOutputs: true } },
      system: "Eres el community manager de una empresa en República Dominicana. Escribes con energía y personalidad, en español dominicano: frases cortas, un gancho fuerte al inicio que detenga el scroll, y siempre directo al beneficio (más ventas, menos errores, más control, tiempo libre). Nada genérico ni neutral; evita frases vacías como «hecho en RD», «soluciones innovadoras» o «calidad y servicio». Nunca inventas testimonios, cifras, premios ni clientes. Usas solo los datos del negocio que te dan.",
      prompt: `Crea ${n} publicaciones del feed (formato "feed") y ${nh} historias (formato "historia") para Facebook e Instagram, repartidas en los próximos ${Math.max(n, nh, 7)} días a partir de ${desde}.

NEGOCIO: ${p.nombre}
QUÉ HACE: ${p.descripcion}
PÚBLICO: ${p.publico}
TONO: ${p.tono}
PRODUCTOS Y PRECIOS: ${p.productos}
LLAMADO A LA ACCIÓN: ${p.llamado}
HASHTAGS BASE: ${p.hashtags}
EVITAR: ${p.evitar}
ESTILO DE IMAGEN: ${p.estilo_imagen}
TEMAS YA USADOS (no repetir): ${(previas ?? []).map((x) => x.tema).join("; ") || "ninguno"}
INDICACIONES DE ESTA SEMANA: ${indicaciones || "ninguna"}
${fiestas.length ? `FECHAS ESPECIALES EN ESTOS DÍAS (la felicitación ya se crea aparte; ese día no publiques venta dura, mejor algo alusivo o cercano): ${fiestas.map((f) => `${f.nombre} (${f.fecha})`).join(", ")}` : ""}

${ENFOQUE[enfoque] ?? ENFOQUE.mezcla}
Mezcla contenido que educa, que muestra el producto o el servicio en uso y que invita a contactar. Textos de 40 a 120 palabras, con saltos de línea, un llamado a la acción y 4 a 7 hashtags al final. Horas entre 11:30 y 20:30. Instagram siempre lleva imagen.
HISTORIAS: una sola idea que se entiende en 3 segundos (un dato, una pregunta que pica, un antes/después, una oferta o un "¿sabías que…?"); el texto es la frase de la imagen, de máximo 14 palabras, con gancho; en tema pon un resumen de 3 a 6 palabras; horas distintas a las del feed (mañana temprano o noche); van en Facebook e Instagram.`
  });
  const base = new Date(`${desde}T00:00:00-04:00`);
  const filas = r.output.publicaciones.map((x): Fila => {
    const [h, m] = (x.hora.match(/^(\d{1,2}):(\d{2})/)?.slice(1) ?? ["12", "00"]).map(Number);
    const f = new Date(base.getTime() + x.dia * 86400000 + (h * 60 + m) * 60000);
    return { negocio_id: p.id, fecha: f.toISOString(), redes: x.redes, formato: x.formato === "historia" ? "historia" : "feed", tema: x.tema, texto: x.texto, prompt_imagen: x.prompt_imagen, estado: "borrador" };
  });
  return { filas, fin };
}
