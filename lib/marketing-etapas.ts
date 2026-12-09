/**
 * Lanzamiento escalonado de marcas nuevas, por marca: cada producto (y Onetech misma) tiene su fecha de lanzamiento
 * y pasa por las mismas etapas desde ese día: presentación → problema y solución → demostración → conversión.
 * Cada etapa dura dos semanas, salvo la última. Un producto que se agregue después arranca desde la presentación.
 * Sin código de servidor: lo usan el planificador y el panel del portal.
 */
export const ETAPAS = [
  { nombre: "Presentación", guia: "Casi nadie la conoce todavía. Sus publicaciones la presentan: qué es, para qué tipo de negocio es y qué problema resuelve, en pocas palabras. Pon el nombre en el tema (por ejemplo «Te presentamos FactPOS» o «¿Qué es Prezcio?») y su dominio en el texto. Una marca por publicación. Nada de venta dura, precios, ofertas ni urgencia; el llamado es suave: síguenos para conocer más, visita el sitio o escríbenos si te interesa." },
  { nombre: "Problema y solución", guia: "Ya se presentó. Sus publicaciones cuentan un problema real del día a día del tipo de negocio al que va dirigida y cómo lo resuelve, nombrándola siempre. Mezcla consejos prácticos y contenido educativo. Precios solo si aportan; el llamado es pedir información o una demostración." },
  { nombre: "Demostración", guia: "Sus publicaciones la muestran funcionando: una función concreta por publicación (qué hace, en qué pantalla, qué tiempo o error ahorra) y Reels cortos tipo tutorial. El llamado es agendar una demostración gratis." },
  { nombre: "Conversión", guia: "Ya es conocida: mezcla demostraciones, planes y precios autorizados, el pago anual (12 meses por el precio de 11), testimonios reales si los hay y llamados directos a cotizar. De vez en cuando vuelve a presentarla para quien llega nuevo." },
] as const;

export type Lanzamientos = Record<string, string>;

/** Etapa de una marca lanzada el día «inicio», para la semana que empieza en «desde». */
export function etapaDe(inicio: string, desde: string) {
  const semanas = Math.max(0, Math.floor((new Date(`${desde}T12:00:00Z`).getTime() - new Date(`${inicio}T12:00:00Z`).getTime()) / (7 * 86400000)));
  const i = Math.min(ETAPAS.length - 1, Math.floor(semanas / 2));
  return { numero: i + 1, semana: semanas + 1, ...ETAPAS[i] };
}

/** Instrucciones para el planificador según la etapa de cada marca (vacío si no hay marcas en lanzamiento). */
export function guiaLanzamiento(lanzamientos: Lanzamientos | null | undefined, desde: string) {
  const finSemana = new Date(new Date(`${desde}T12:00:00Z`).getTime() + 6 * 86400000).toISOString().slice(0, 10);
  // Solo las que ya se lanzaron o se lanzan dentro de esta semana; las de más adelante todavía no se nombran.
  const marcas = Object.entries(lanzamientos ?? {}).filter(([, f]) => /^\d{4}-\d{2}-\d{2}$/.test(f) && f <= finSemana);
  if (!marcas.length) return "";
  const porEtapa = new Map<number, string[]>();
  for (const [m, f] of marcas) {
    const e = etapaDe(f, desde);
    porEtapa.set(e.numero, [...(porEtapa.get(e.numero) ?? []), `${m} (semana ${e.semana})`]);
  }
  const lineas = [...porEtapa].sort(([a], [b]) => a - b).map(([n, ms]) => `• Etapa ${n} · ${ETAPAS[n - 1].nombre.toUpperCase()}: ${ms.join(", ")}.\n  ${ETAPAS[n - 1].guia}`);
  const nuevas = porEtapa.get(1);
  return `LANZAMIENTO ESCALONADO POR MARCA (cada marca va en su propia etapa; las que no aparecen aquí ya son conocidas):
${lineas.join("\n")}
${nuevas ? `Cada marca en presentación lleva esta semana al menos una publicación propia que la presente. ` : ""}No mezcles en una misma publicación el tono de una marca que se está presentando con la venta de otra. Estas etapas mandan sobre el resto de las instrucciones: si algo de abajo pide vender más fuerte de lo que la etapa de esa marca permite, sigue la etapa.`;
}
