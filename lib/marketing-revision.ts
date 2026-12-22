/**
 * Revisión automática del plan antes de guardarlo. La IA gratis se equivoca más: número viejo, noticias viejas,
 * multas inventadas o dos piezas del feed el mismo día. Lo que se puede arreglar se arregla; lo demás queda en borrador
 * (no sale solo) y se avisa en el correo de la semana.
 */
type Pieza = { fecha: string; formato: string; tema: string; texto: string; estado: string; festivo?: string | null };

const TEL_VIEJO = /\b(?:\+?1[\s.-]?)?\(?809\)?[\s.-]?723[\s.-]?0340\b/g;
const TEL_NUEVO = "809-835-5499";
const diaRD = (iso: string) => new Date(new Date(iso).getTime() - 4 * 3600000).toISOString().slice(0, 10);

export function revisarPlan<T extends Pieza>(filas: T[], hoy = new Date()): { filas: T[]; notas: string[] } {
  const notas: string[] = [];
  const anio = hoy.getUTCFullYear();
  const aBorrador = (f: T, motivo: string) => { if (f.estado !== "borrador") { f.estado = "borrador"; notas.push(`«${f.tema}» quedó en borrador: ${motivo}.`); } };
  for (const f of filas) {
    // 1. El WhatsApp viejo se cambia por el nuevo.
    if (TEL_VIEJO.test(f.texto)) { f.texto = f.texto.replace(TEL_VIEJO, TEL_NUEVO); notas.push(`«${f.tema}»: cambié el WhatsApp viejo por ${TEL_NUEVO}.`); }
    TEL_VIEJO.lastIndex = 0;
    // 2. Noticias o fuentes viejas (de antes del año pasado: una de noviembre sigue sirviendo en enero).
    const anios = [...f.texto.matchAll(/(?:\/|\b)(20\d\d)(?:\/|\b)/g)].map((m) => Number(m[1]));
    if (/fuente|https?:\/\//i.test(f.texto) && anios.some((a) => a >= 2015 && a < anio - 1)) aBorrador(f, "cita una noticia o fuente de hace más de un año");
    // 3. Multas o sanciones sin fuente.
    else if (/\b(multa|multas|sanci[oó]n|sanciones|sancionar[áa]?)\b/i.test(`${f.tema} ${f.texto}`) && !/fuente/i.test(f.texto)) aBorrador(f, "habla de multas o sanciones sin fuente");
  }
  // 4. Una sola pieza del feed por día (las fechas especiales no cuentan).
  const porDia = new Map<string, T[]>();
  for (const f of filas) if (f.formato === "feed" && !f.festivo && f.estado !== "borrador") porDia.set(diaRD(f.fecha), [...(porDia.get(diaRD(f.fecha)) ?? []), f]);
  for (const [, del] of porDia) for (const f of del.slice(1)) aBorrador(f, "ya hay otra publicación del feed ese día");
  // 5. Temas repetidos.
  const vistos = new Set<string>();
  for (const f of filas) {
    const k = f.tema.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "").trim();
    if (vistos.has(k) && f.formato !== "historia") aBorrador(f, "repite el tema de otra pieza"); else vistos.add(k);
  }
  // 6. Muchas preguntas en el feed: solo se avisa.
  const preguntas = filas.filter((f) => f.formato !== "historia" && f.tema.trim().endsWith("?")).length;
  if (preguntas > 2) notas.push(`Hay ${preguntas} publicaciones del feed con título en pregunta (lo ideal es 2 como máximo).`);
  return { filas, notas };
}
