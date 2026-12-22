import { generateText, Output } from "ai";
import { z } from "zod";
import { modelosLargos } from "@/lib/marketing";
import { festivosEntre } from "@/lib/festivos";
import { GUIA_MARKETING, HORAS_GUIA, TIPO_DIA } from "@/lib/marketing-guia";
import { guiaLanzamiento, type Lanzamientos } from "@/lib/marketing-etapas";
import { conUso } from "@/lib/gasto-ia";

export const Plan = z.object({
  publicaciones: z.array(z.object({
    dia: z.number().int().min(0).max(30).describe("Días después de la fecha de inicio (0 = el mismo día)"),
    hora: z.string().describe("Hora local de República Dominicana, formato HH:MM"),
    formato: z.enum(["feed", "carrusel", "historia", "reel"]).describe("feed = publicación de una sola imagen; carrusel = publicación del feed de 5 láminas; historia = historia vertical; reel = video corto de un tip"),
    redes: z.array(z.enum(["facebook", "instagram"])).min(1),
    tema: z.string().describe("El gancho: frase corta y potente, máximo 8 palabras; va escrita en grande en la imagen"),
    texto: z.string().describe("Feed: texto final con llamado a la acción y hashtags. Historia: SOLO la frase que va escrita en la imagen, máximo 14 palabras, sin hashtags"),
    prompt_imagen: z.string().describe("Descripción en inglés de la imagen a generar, sin texto escrito dentro de la imagen. Las personas son dominicanas jóvenes (22 a 40 años), de todos los tonos de piel del país (blancos, indios, mulatos y negros), variando entre publicaciones; no pongas edades mayores salvo que la escena lo pida"),
    gancho: z.enum(["pregunta", "dato", "error_comun", "historia", "lista", "reto", "beneficio"]).describe("Estilo del gancho (prueba A/B): pregunta que pica, dato o número, error común, mini historia, lista de 3, reto o pregunta para comentar, beneficio directo"),
    escena_problema: z.string().describe("SOLO reels (en lo demás, vacío): escena 2 del video, el problema del dueño de negocio en máximo 9 palabras, por ejemplo «Cuadres que no cuadran y mercancía que se pierde»"),
    escena_solucion: z.string().describe("SOLO reels (en lo demás, vacío): escena 3, cómo lo resuelve el sistema nombrándolo, máximo 10 palabras, por ejemplo «FactPOS cuadra tu caja solo, en segundos»"),
    escena_llamado: z.string().describe("SOLO reels (en lo demás, vacío): escena 4, el llamado en máximo 7 palabras, por ejemplo «Pide tu demo gratis por WhatsApp»"),
    laminas: z.array(z.object({
      titulo: z.string().describe("Lo que va en grande en la lámina, máximo 9 palabras"),
      texto: z.string().describe("Frase de apoyo debajo, máximo 22 palabras"),
    })).describe("SOLO carruseles (en lo demás, lista vacía): 5 láminas en orden: 1 portada con el gancho que obliga a deslizar; 2 el problema en palabras del dueño; 3 lo que le cuesta; 4 la solución con 2 o 3 funciones concretas del sistema; 5 el llamado (escríbenos por WhatsApp o pide tu demostración). Si la marca tiene e-CF, la lámina 4 lo menciona"),
    testimonio: z.boolean().describe("true solo en la publicación hecha con el testimonio real que te dieron"),
  })),
});

/** Estilos de gancho que se prueban semana a semana (A/B) para quedarse con los que más funcionan. */
export const GANCHOS = ["pregunta", "dato", "error_comun", "historia", "lista", "reto", "beneficio"] as const;

/** Contenido que engancha sin vender: lo que hace que la gente comente, guarde y comparta. */
export const VALOR = "Contenido de valor = tips prácticos para dueños de negocio (caja, inventario, ventas, seguridad, tecnología), errores comunes y cómo evitarlos, mensajes que motivan a emprendedores, preguntas que invitan a comentar, listas de 3 cosas, mitos y verdades. El tema es el GANCHO: una frase corta y potente que va escrita en la imagen (ej.: «Lo que no se mide, no crece», «3 señales de que ya necesitas un sistema», «Tu contraseña no puede ser 1234»). El texto empieza con ese gancho, da el tip en pocas líneas con emojis como viñetas y cierra con una pregunta o un «guárdalo y compártelo». Nunca inventes estadísticas ni casos.";

/** Qué tanto se habla de la empresa y qué tanto de los sistemas. */
export const ENFOQUE: Record<string, string> = {
  mezcla: `ENFOQUE: la mayoría (dos de cada tres) es CONTENIDO DE VALOR de Onetech, no anuncios; el resto habla de un sistema (FactPOS, FactHome, FactServi o Prezcio) con un beneficio concreto. ${VALOR}`,
  marca: `ENFOQUE: todas son CONTENIDO DE VALOR de Onetech; los sistemas solo de pasada, si acaso. ${VALOR}`,
  productos: "ENFOQUE: todas sobre los SISTEMAS: FactPOS, FactHome, FactServi y Prezcio, repartidos.",
  estrategia: `ENFOQUE (estrategia de contenido): que no parezca un catálogo de ventas. Reparte el contenido como dice la GUÍA DE MARKETING: 40 % educativo, 25 % demostrativo, 20 % confianza y marca, 15 % comercial. Cada publicación vende la SOLUCIÓN a un problema concreto, no el software: en vez de «FactPOS tiene control de inventario», «¿Sabes cuánto dinero tienes parado en mercancía que no se vende?». ${VALOR}`,
};

/** Tema de cada día de la semana (0 = domingo) para el enfoque «estrategia». */
export const DIAS_ESTRATEGIA = [
  "Marca Onetech e innovación",
  "FactPOS (supermercados, minimarkets y licorerías)",
  "Consejos empresariales y tecnología",
  "FactHome (mueblerías y tiendas por departamento)",
  "FactServi (fumigadoras y empresas de servicios)",
  "Prezcio (verificadores de precios)",
  "Equipos tecnológicos y servicios de Onetech",
];
const NOMBRE_DIA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export type Perfil = { id: string; nombre: string; descripcion: string; publico: string; tono: string; productos: string; llamado: string; hashtags: string; evitar: string; estilo_imagen: string;
  /** Fecha de lanzamiento de cada marca nueva (marca → AAAA-MM-DD); las que no están se tratan como conocidas. */
  lanzamientos?: Lanzamientos | null };
export type Guion = { problema: string; solucion: string; llamado: string };
/** Un carrusel se guarda como publicación del feed con sus láminas en guion. */
export type GuionCarrusel = { laminas: { titulo: string; texto: string }[] };
export type Fila = { negocio_id: string; fecha: string; redes: string[]; formato: "feed" | "historia" | "reel"; tema: string; texto: string; prompt_imagen: string; estado: string; gancho?: string | null; testimonio_id?: string | null; guion?: Guion | GuionCarrusel | null };
export type Testimonio = { id: string; nombre: string; negocio: string | null; sistema: string | null; estrellas: number; texto: string };

/** La IA arma el plan de la semana y lo devuelve listo para guardar (sin guardarlo). */
export async function planear(p: Perfil, o: { desde: string; cantidad: number; historias: number; enfoque?: string; indicaciones?: string; previas: string[]; aprendido?: string; reels?: number; carruseles?: number; campanas?: { palabra: string; sistema: string | null }[]; horas?: string; ganchos?: string; noticias?: string; testimonio?: Testimonio | null }): Promise<{ filas: Fila[]; fin: string }> {
  const { desde, enfoque = "mezcla", indicaciones = "" } = o;
  // Del feed, «carruseles» van en láminas y el resto con una sola imagen. Las historias pueden ser varias al día.
  const total = Math.max(0, Math.min(14, o.cantidad));
  const nc = Math.max(0, Math.min(total, o.carruseles ?? 0)), n = total - nc;
  const nh = Math.max(0, Math.min(28, o.historias)), nr = Math.max(0, Math.min(7, o.reels ?? 0));
  const dias = Math.max(total, 7);
  const fin = new Date(new Date(`${desde}T12:00:00Z`).getTime() + (dias - 1) * 86400000).toISOString().slice(0, 10);
  const fiestas = festivosEntre(desde, fin);
  const previas = o.previas.map((tema) => ({ tema }));
  const inicio = new Date(`${desde}T12:00:00Z`).getUTCDay();
  const calendario = enfoque === "estrategia"
    ? `CALENDARIO (el tema de cada día manda; dia = días después del inicio):\n${Array.from({ length: dias }, (_, i) => `dia ${i} (${NOMBRE_DIA[(inicio + i) % 7]}): ${DIAS_ESTRATEGIA[(inicio + i) % 7]} · tipo sugerido: ${TIPO_DIA[(inicio + i) % 7].tipo}, a las ${TIPO_DIA[(inicio + i) % 7].hora}`).join("\n")}`
    : "";
  const cuerpo = `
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
${o.campanas?.some((k) => k.sistema) ? `CAMPAÑAS «COMENTA»: en 2 o 3 publicaciones o reels de producto, termina el texto con un llamado a comentar una palabra para recibir el material por mensaje privado, por ejemplo «Comenta ${o.campanas.find((k) => k.sistema)!.palabra} y te envío el video y la presentación por mensaje 📩». Palabras disponibles: ${o.campanas.filter((k) => k.sistema).map((k) => `${k.palabra} (${k.sistema})`).join(", ")}. Usa la palabra del producto del que habla la publicación, en mayúsculas.` : ""}
HORARIOS DE LA GUÍA (puntos de partida para probar; si abajo hay horas según los resultados, mandan esas): ${HORAS_GUIA}.
${o.horas ? `MEJORES HORAS SEGÚN LOS RESULTADOS: ${o.horas}. Programa la mayoría de las publicaciones en esas franjas.` : ""}
${o.aprendido ? `LO QUE APRENDIMOS DE LAS ÚLTIMAS SEMANAS (haz más de lo que funcionó, con temas nuevos; evita lo que no funcionó):\n${o.aprendido}` : ""}
PRUEBA A/B DE GANCHOS: cada publicación lleva un estilo de gancho (campo gancho). ${o.ganchos ? `Resultados por estilo (mejor primero): ${o.ganchos}. Usa los 2 mejores en unas 2 de cada 3 publicaciones y prueba otros estilos en el resto.` : "Aún no hay resultados: reparte estilos distintos entre las publicaciones para empezar a medir."}
${o.noticias ? `NOTICIA DE ACTUALIDAD (con su fuente): ${o.noticias}\nHaz UNA publicación del feed sobre esto (preferible el día de consejos): qué pasó en 1 línea, qué significa para el dueño de negocio y qué hacer; menciona la fuente al final («Fuente: …»). No inventes datos que no estén aquí.` : ""}
${o.testimonio ? `TESTIMONIO REAL DE UN CLIENTE (con permiso para publicarlo): «${o.testimonio.texto}» — ${o.testimonio.nombre}${o.testimonio.negocio ? `, ${o.testimonio.negocio}` : ""}${o.testimonio.sistema ? ` (usa ${o.testimonio.sistema})` : ""}, ${o.testimonio.estrellas} de 5 estrellas.\nHaz UNA publicación del feed con este testimonio: cita sus palabras TAL CUAL entre comillas, con su nombre y negocio, y pon testimonio = true en esa publicación (en todas las demás, false). El tema (gancho de la imagen) puede ser una frase corta tomada de sus palabras.` : "No hay testimonio esta semana: testimonio = false en todas."}
${fiestas.length ? `FECHAS ESPECIALES EN ESTOS DÍAS (la felicitación ya se crea aparte; ese día no publiques venta dura, mejor algo alusivo o cercano): ${fiestas.map((f) => `${f.nombre} (${f.fecha})`).join(", ")}` : ""}

${ENFOQUE[enfoque] ?? ENFOQUE.mezcla}
${calendario}
${GUIA_MARKETING}
Máximo 2 publicaciones del feed con el título en forma de pregunta por semana; las demás, frases con fuerza (afirmaciones, beneficios, datos). El WhatsApp es 809-835-5499. Nunca cites noticias de años anteriores. Textos de 40 a 120 palabras, con saltos de línea, un llamado a la acción y 4 a 7 hashtags al final. Horas del feed entre 8:00 y 20:30. Instagram siempre lleva imagen.
${nc ? `CARRUSELES: publicación del feed de 5 láminas (llena laminas; en lo demás, lista vacía). Es el formato principal: úsalo para la historia completa dolor → costo → solución → e-CF → llamado. El tema es el gancho de la portada; el texto es la descripción con un llamado y hashtags. Una sola imagen (formato "feed") queda para mensajes rápidos: una fecha, un dato, una oferta autorizada o un testimonio. Nunca dos publicaciones del feed el mismo día.
` : ""}REELS: video de 4 escenas con la estructura de 30 segundos de la guía (llena escena_problema, escena_solucion y escena_llamado; en feed e historias déjalas vacías); el tema es el gancho que va escrito en grande en el video (máximo 9 palabras, que dé ganas de quedarse: una promesa, un número, una pregunta); el texto es la descripción con el tip completo, un llamado a la acción y hashtags; horas de 12:00 a 13:00 o de 19:00 a 21:00; en Facebook e Instagram.
HISTORIAS: una sola idea que se entiende en 3 segundos (un dato, una pregunta que pica, un antes/después, una oferta o un "¿sabías que…?"); el texto es la frase de la imagen, de máximo 14 palabras, con gancho; en tema pon un resumen de 3 a 6 palabras; horas distintas a las del feed; van en Facebook e Instagram.${nh > 7 ? ` Reparte unas ${Math.round(nh / 7)} por día, cada una con otro ángulo del tema del día: mañana (7:00 a 9:00) el dolor como pregunta; tarde (15:00 a 17:00) la prueba o un consejo práctico; noche (20:00 a 21:30) una pregunta para responder o un dato del e-CF. No repitas la frase del feed.` : " Mañana temprano o noche."}`;
  const lanzamiento = guiaLanzamiento(p.lanzamientos, desde);
  // El modelo a veces entrega menos de lo pedido: se le vuelve a pedir lo que falte (hasta 2 vueltas más), sin repetir temas ni horas.
  const hechas: z.infer<typeof Plan>["publicaciones"] = [];
  const cuantas = (fmt: string) => hechas.filter((x) => x.formato === fmt).length;
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    const faltan = { feed: n - cuantas("feed"), carrusel: nc - cuantas("carrusel"), historia: nh - cuantas("historia"), reel: nr - cuantas("reel") };
    if (faltan.feed <= 0 && faltan.carrusel <= 0 && faltan.historia <= 0 && faltan.reel <= 0) break;
    const pedir = (model: Parameters<typeof generateText>[0]["model"]) => generateText({
      model,
      output: Output.object({ schema: Plan }),
      providerOptions: conUso("planificacion", { groq: { structuredOutputs: true } }),
      maxRetries: 1,
      system: "Eres el community manager de una empresa en República Dominicana. Escribes con energía y personalidad, en español dominicano: frases cortas, un gancho fuerte al inicio que detenga el scroll, y siempre directo al beneficio (más ventas, menos errores, más control, tiempo libre). Nada genérico ni neutral; evita frases vacías como «hecho en RD», «soluciones innovadoras» o «calidad y servicio». Nunca inventas testimonios, cifras, premios ni clientes. Usas solo los datos del negocio que te dan.",
      prompt: `${lanzamiento ? `${lanzamiento}\n\n` : ""}Crea exactamente ${Math.max(0, faltan.carrusel)} carruseles (formato "carrusel"), ${Math.max(0, faltan.feed)} publicaciones del feed de una sola imagen (formato "feed"), ${Math.max(0, faltan.historia)} historias (formato "historia") y ${Math.max(0, faltan.reel)} reels (formato "reel") para Facebook e Instagram, repartidas en los próximos ${dias} días a partir de ${desde}. La lista debe traer esa cantidad exacta de cada formato.
${hechas.length ? `YA ESTÁN HECHAS (no repitas sus temas ni sus horas): ${hechas.map((x) => `${x.formato} día ${x.dia} ${x.hora}: ${x.tema}`).join("; ")}\n` : ""}
${cuerpo}`
    });
    // Si Groq falla (por ejemplo, el límite de 8,000 tokens por minuto del plan gratis), se usa el modelo principal.
    // Gemini y Groq (gratis) primero; el Gateway (con saldo) solo si los dos fallan.
    let r: Awaited<ReturnType<typeof pedir>> | null = null;
    const fallos: string[] = [];
    for (const m of modelosLargos()) {
      try { r = await pedir(m); break; }
      catch (e) { const nombre = typeof m === "string" ? m : `${m.provider}/${m.modelId}`; fallos.push(`${nombre}: ${((e as Error).message ?? "").slice(0, 180)}`); console.warn("Plan: modelo falló", fallos.at(-1)); }
    }
    // Si todo falla se dice qué falló en cada uno (gratis y con saldo), no solo el último.
    if (!r && vuelta === 0) throw new Error(fallos.length ? fallos.join(" | ") : "No hay IA disponible: falta GOOGLE_GENERATIVE_AI_API_KEY o GROQ_API_KEY.");
    if (!r) break;
    for (const x of r.output.publicaciones) {
      const f = x.formato === "historia" ? "historia" : x.formato === "reel" ? "reel" : x.formato === "carrusel" && x.laminas?.length >= 3 ? "carrusel" : "feed";
      if (f === "feed" && x.formato === "carrusel") x.formato = "feed";
      if (faltan[f] > 0) { hechas.push(x); faltan[f]--; }
    }
  }
  const base = new Date(`${desde}T00:00:00-04:00`);
  const filas = hechas.map((x): Fila => {
    const [h, m] = (x.hora.match(/^(\d{1,2}):(\d{2})/)?.slice(1) ?? ["12", "00"]).map(Number);
    const f = new Date(base.getTime() + x.dia * 86400000 + (h * 60 + m) * 60000);
    return { negocio_id: p.id, fecha: f.toISOString(), redes: x.redes, formato: x.formato === "historia" ? "historia" : x.formato === "reel" ? "reel" : "feed", tema: x.tema, texto: x.texto, prompt_imagen: x.prompt_imagen, estado: "borrador", gancho: x.gancho ?? null, testimonio_id: x.testimonio && o.testimonio ? o.testimonio.id : null,
      guion: x.formato === "reel" && x.escena_problema?.trim() ? { problema: x.escena_problema.trim(), solucion: x.escena_solucion.trim(), llamado: x.escena_llamado.trim() }
        : x.formato === "carrusel" ? { laminas: x.laminas.slice(0, 10).map((l) => ({ titulo: l.titulo.trim(), texto: l.texto.trim() })) } : null };
  });
  return { filas, fin };
}
