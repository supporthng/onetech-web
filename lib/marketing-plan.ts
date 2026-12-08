import { generateText, Output } from "ai";
import { z } from "zod";
import { modeloTexto } from "@/lib/marketing";
import { festivosEntre } from "@/lib/festivos";

export const Plan = z.object({
  publicaciones: z.array(z.object({
    dia: z.number().int().min(0).max(30).describe("Días después de la fecha de inicio (0 = el mismo día)"),
    hora: z.string().describe("Hora local de República Dominicana, formato HH:MM"),
    formato: z.enum(["feed", "historia", "reel"]).describe("feed = publicación normal; historia = historia vertical; reel = video corto de un tip"),
    laminas: z.array(z.string().max(90)).max(6).optional().describe("Solo para feed educativo o demostrativo: 3 a 6 titulares distintos y ordenados; vacío para fotografía individual"),
    redes: z.array(z.enum(["facebook", "instagram"])).min(1),
    tema: z.string().describe("El gancho: frase corta y potente, máximo 8 palabras; va escrita en grande en la imagen"),
    texto: z.string().describe("Feed: texto final con llamado a la acción y hashtags. Historia: SOLO la frase que va escrita en la imagen, máximo 14 palabras, sin hashtags"),
    prompt_imagen: z.string().describe("Descripción en inglés de la fotografía, producto principal, escena y composición; el titular en español se añade por separado"),
  })),
});

/** Contenido que engancha sin vender: lo que hace que la gente comente, guarde y comparta. */
export const VALOR = "Contenido de valor = tips prácticos para dueños de negocio (caja, inventario, ventas, seguridad, tecnología), errores comunes y cómo evitarlos, mensajes que motivan a emprendedores, preguntas que invitan a comentar, listas de 3 cosas, mitos y verdades. El tema es el GANCHO: una frase corta y potente que va escrita en la imagen (ej.: «Lo que no se mide, no crece», «3 señales de que ya necesitas un sistema», «Tu contraseña no puede ser 1234»). El texto empieza con ese gancho, da el tip en pocas líneas con emojis como viñetas y cierra con una pregunta o un «guárdalo y compártelo». Nunca inventes estadísticas ni casos.";

/** Qué tanto se habla de la empresa y qué tanto de los sistemas. */
export const ENFOQUE: Record<string, string> = {
  mezcla: `ENFOQUE: la mayoría (dos de cada tres) es CONTENIDO DE VALOR de Onetech, no anuncios; el resto habla de un sistema (FactPOS, FactHome, FumiPOS o Prezcio) con un beneficio concreto. ${VALOR}`,
  marca: `ENFOQUE: todas son CONTENIDO DE VALOR de Onetech; los sistemas solo de pasada, si acaso. ${VALOR}`,
  productos: "ENFOQUE: todas sobre los SISTEMAS: FactPOS, FactHome, FumiPOS y Prezcio, repartidos.",
  estrategia: `ENFOQUE (estrategia de contenido): que no parezca un catálogo de ventas. Reparte el contenido así: 30 % educación y consejos, 25 % beneficios de los sistemas, 20 % problemas y soluciones, 15 % ventas y promociones, 10 % marca e innovación. Cada publicación vende la SOLUCIÓN a un problema concreto, no el software: en vez de «FactPOS tiene control de inventario», «¿Sabes cuánto dinero tienes parado en mercancía que no se vende?». ${VALOR}`,
};

/** Tema de cada día de la semana (0 = domingo) para el enfoque «estrategia». */
export const DIAS_ESTRATEGIA = [
  "Marca Onetech e innovación",
  "FactPOS (supermercados, minimarkets y licorerías)",
  "Consejos empresariales y tecnología",
  "FactHome (mueblerías y tiendas por departamento)",
  "FumiPOS (fumigadoras y empresas de servicios)",
  "Prezcio (verificadores de precios)",
  "Equipos tecnológicos y servicios de Onetech",
];
const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export type Perfil = { id: string; nombre: string; descripcion: string; publico: string; tono: string; productos: string; llamado: string; hashtags: string; evitar: string; estilo_imagen: string };
export type Fila = { laminas?: string[]; negocio_id: string; fecha: string; redes: string[]; formato: "feed" | "historia" | "reel"; tema: string; texto: string; prompt_imagen: string; estado: string };

/** La IA arma el plan de la semana y lo devuelve listo para guardar (sin guardarlo). */
export async function planear(p: Perfil, o: { desde: string; cantidad: number; historias: number; enfoque?: string; indicaciones?: string; previas: string[]; aprendido?: string; reels?: number; campanas?: { palabra: string; sistema: string | null }[]; horas?: string; duracion?: number; sugerirCarruseles?: boolean }): Promise<{ filas: Fila[]; fin: string }> {
  const { desde, enfoque = "mezcla", indicaciones = "" } = o;
  const n = Math.max(0, Math.min(14, o.cantidad)), nh = Math.max(0, Math.min(14, o.historias)), nr = Math.max(0, Math.min(7, o.reels ?? 0));
  const cantidad = n, historias = nh;
  const dias = o.duracion ?? Math.max(cantidad, historias, 7);
  const fin = new Date(new Date(`${desde}T12:00:00Z`).getTime() + (dias - 1) * 86400000).toISOString().slice(0, 10);
  const fiestas = festivosEntre(desde, fin);
  const previas = o.previas.map((tema) => ({ tema }));
  const inicio = new Date(`${desde}T12:00:00Z`).getUTCDay();
  const calendario = enfoque === "estrategia"
    ? `CALENDARIO (el tema de cada día manda; dia = días después del inicio):\n${Array.from({ length: dias }, (_, i) => `dia ${i} (${NOMBRE_DIA[(inicio + i) % 7]}): ${DIAS_ESTRATEGIA[(inicio + i) % 7]}`).join("\n")}`
    : "";
  const r = await generateText({
      model: modeloTexto(),
      output: Output.object({ schema: Plan }),
      providerOptions: { groq: { structuredOutputs: true } },
      system: "Eres el community manager de una empresa en República Dominicana. Escribes con energía y personalidad, en español dominicano: frases cortas, un gancho fuerte al inicio que detenga el scroll, y siempre directo al beneficio (más ventas, menos errores, más control, tiempo libre). Nada genérico ni neutral; evita frases vacías como «hecho en RD», «soluciones innovadoras» o «calidad y servicio». Nunca inventas testimonios, cifras, premios ni clientes. Usas solo los datos del negocio que te dan.",
      prompt: `Crea ${n} publicaciones del feed (formato "feed"), ${nh} historias (formato "historia") y ${nr} reels (formato "reel") para Facebook e Instagram, repartidas en los próximos ${dias} días a partir de ${desde}.

NEGOCIO: ${p.nombre}
QUÉ HACE: ${p.descripcion}
PÚBLICO: ${p.publico}
TONO: ${p.tono}
PRODUCTOS Y PRECIOS: ${p.productos}
LLAMADO A LA ACCIÓN: ${p.llamado}
HASHTAGS BASE: ${p.hashtags}
EVITAR: ${p.evitar}
ESTILO DE IMAGEN: ${p.estilo_imagen}
DIRECCIÓN VISUAL: fotografía comercial dominicana realista, cálida, alegre y dinámica. Identifica explícitamente el sistema principal en prompt_imagen cuando corresponda. FactPOS: #0E1B26, #2DD4BF, #60A5FA, #A3E635, #FBBF24; FactHome: #231B16, #E9A23B, #B44D27, #F7F0E6; FumiPOS: #0B2530, #5EEAD4, #2DD4BF, #0F766E; Prezcio: #0B1F33, #1D4470, #FFD23F, #FFB81C. Onetech: #3D7BFF. No mezcles marcas. Feed: fotografía cuadrada con espacio inferior para titular. Historia: fotografía vertical 9:16, sujeto en zona central superior, espacio inferior para texto, una sola idea y llamado breve. No inventes logotipos ni interfaces reales.
TEMAS YA USADOS (no repetir): ${(previas ?? []).map((x) => x.tema).join("; ") || "ninguno"}
${o.duracion ? `CAMPAÑA: todos los contenidos deben seguir un mismo producto y objetivo indicado abajo. Construye una secuencia de descubrimiento, problema, solución, demostración y llamada a la acción. Distribuye las piezas a lo largo de los ${dias} días; dia debe estar entre 0 y ${dias - 1}. No inventes ofertas ni testimonios.` : ""}
INDICACIONES DE ESTA SEMANA: ${indicaciones || "ninguna"}
${o.campanas?.some((k) => k.sistema) ? `CAMPAÑAS «COMENTA»: en 2 o 3 publicaciones o reels de producto, termina el texto con un llamado a comentar una palabra para recibir el material por mensaje privado, por ejemplo «Comenta ${o.campanas.find((k) => k.sistema)!.palabra} y te envío el video y la presentación por mensaje 📩». Palabras disponibles: ${o.campanas.filter((k) => k.sistema).map((k) => `${k.palabra} (${k.sistema})`).join(", ")}. Usa la palabra del producto del que habla la publicación, en mayúsculas.` : ""}
${o.horas ? `MEJORES HORAS SEGÚN LOS RESULTADOS: ${o.horas}. Programa la mayoría de las publicaciones en esas franjas.` : ""}
${o.aprendido ? `LO QUE APRENDIMOS DE LAS ÚLTIMAS SEMANAS (haz más de lo que funcionó, con temas nuevos; evita lo que no funcionó):\n${o.aprendido}` : ""}
${fiestas.length ? `FECHAS ESPECIALES EN ESTOS DÍAS (la felicitación ya se crea aparte; ese día no publiques venta dura, mejor algo alusivo o cercano): ${fiestas.map((f) => `${f.nombre} (${f.fecha})`).join(", ")}` : ""}

${o.duracion ? "ENFOQUE: exclusivamente el producto y objetivo de la campaña; no repartir entre sistemas." : ENFOQUE[enfoque] ?? ENFOQUE.mezcla}
${calendario}
${o.sugerirCarruseles ? "FORMATOS CREATIVOS: elige como máximo un feed para carrusel si explica pasos, beneficios o problemas y soluciones. Mantén formato feed y proporciona 3 a 6 titulares breves en laminas: gancho, desarrollo y cierre comercial. No aumentes la cantidad de publicaciones. Para los demás formatos omite laminas." : "Omite laminas."}
Mezcla contenido que educa, que muestra el producto o el servicio en uso y que invita a contactar. Textos de 40 a 120 palabras, con saltos de línea, un llamado a la acción y 4 a 7 hashtags al final. Horas entre 11:30 y 20:30. Instagram siempre lleva imagen.
REELS: un tip de valor o un mensaje que engancha; el tema es el gancho que va escrito en grande en el video (máximo 9 palabras, que dé ganas de quedarse: una promesa, un número, una pregunta); el texto es la descripción con el tip completo, un llamado a la acción y hashtags; horas de 12:00 a 13:00 o de 19:00 a 21:00; en Facebook e Instagram.
HISTORIAS: una sola idea que se entiende en 3 segundos (un dato, una pregunta que pica, un antes/después, una oferta o un "¿sabías que…?"); el texto es la frase de la imagen, de máximo 14 palabras, con gancho; en tema pon un resumen de 3 a 6 palabras; horas distintas a las del feed (preferir 08:00, 12:30 o 18:00 cuando no coincidan con el feed); van en Facebook e Instagram.`
  });
  const base = new Date(`${desde}T00:00:00-04:00`);
  const esperados = { feed: n, historia: nh, reel: nr };
  if (Object.entries(esperados).some(([formato, total]) => r.output.publicaciones.filter(x => x.formato === formato).length !== total)) throw new Error("El plan no contiene las cantidades solicitadas. Intenta nuevamente.");
  const filas = r.output.publicaciones.map((x): Fila => {
    const [h, m] = (x.hora.match(/^(\d{1,2}):(\d{2})/)?.slice(1) ?? ["12", "00"]).map(Number);
    const f = new Date(base.getTime() + Math.min(x.dia, dias - 1) * 86400000 + (h <= 23 && m <= 59 ? h * 60 + m : 720) * 60000);
    const laminas = o.sugerirCarruseles && x.formato === "feed" ? (x.laminas ?? []).map(t=>t.trim()).filter(Boolean) : [];
    return { ...(laminas.length >= 3 && new Set(laminas).size === laminas.length ? {laminas} : {}), negocio_id: p.id, fecha: f.toISOString(), redes: x.redes, formato: x.formato === "historia" ? "historia" : x.formato === "reel" ? "reel" : "feed", tema: x.tema, texto: x.texto, prompt_imagen: x.prompt_imagen, estado: "borrador" };
  });
  let elegido = false;
  for (const f of filas) { if (f.laminas) { if (elegido) delete f.laminas; else elegido = true; } }
  return { filas, fin };
}
