/**
 * Guía de marketing de Onetech (la que el dueño le dio a Valeria): mezcla de contenido, embudo, estructura de los reels,
 * horarios a probar y qué medir. La usan el planificador y el chat del equipo. Sin código de servidor.
 */

/** Tipo de contenido y hora sugerida de cada día (0 = domingo). Se combina con la marca del día. */
export const TIPO_DIA: { tipo: string; hora: string }[] = [
  { tipo: "presencia de marca (historias)", hora: "19:00" },
  { tipo: "consejo educativo", hora: "08:30" },
  { tipo: "presentación del producto", hora: "12:30" },
  { tipo: "reel demostrativo", hora: "18:30" },
  { tipo: "beneficios del producto", hora: "12:30" },
  { tipo: "testimonios y casos de éxito (solo si hay testimonios reales; si no, demostración)", hora: "17:00" },
  { tipo: "ofertas comerciales (solo autorizadas y si la etapa de la marca lo permite)", hora: "10:00" },
];

/** Horarios de partida mientras no haya resultados propios (hora de RD). Son hipótesis para probar, no reglas. */
export const HORAS_GUIA = "12:30 (horario principal), 18:30 (reels y videos) y 8:30 (contenido para dueños y empresas). Franjas buenas: 7:00–9:00, 12:00–14:00 y 18:00–21:00. Lo importante (lanzamientos, demostraciones) de martes a jueves. Publica 15 a 30 minutos antes del pico, no todo a la misma hora";

export const GUIA_MARKETING = `GUÍA DE MARKETING DE ONETECH (síguela):
- MEZCLA de la semana: 40 % educativo (consejos que el dueño de negocio usa hoy), 25 % demostrativo (el sistema o el equipo funcionando), 20 % confianza y marca (quiénes somos, soporte, instalaciones, testimonios reales), 15 % comercial (planes, precios autorizados, demostración).
- Vende la SOLUCIÓN, no las características: empieza por lo que gana el negocio («¿Sabes cuánto gana de verdad tu negocio cada día?») y después cómo lo resuelve el sistema.
- EMBUDO: atraer (reels y temas que enganchan) → interés (educación) → confianza (demostraciones y testimonios) → conversión (WhatsApp, demo, cotización) → fidelización (soporte, consejos para clientes). Cada semana toca todas las etapas, con más peso donde esté cada marca en su lanzamiento.
- REEL de 30 segundos: 0–3 s gancho (una pregunta que duela, por ejemplo «¿Todavía cuentas el inventario a mano?»); 3–8 s el problema (errores, pérdidas, falta de control); 8–23 s la solución funcionando; 23–30 s el llamado (pide tu demostración por WhatsApp). Nada de introducciones con el logo.
- FORMATO: poco texto en la imagen, fondo limpio y un solo llamado a la acción claro. Ortografía cuidada.
- ARMA CADA DÍA COMO UNA SECUENCIA, no pieza por pieza: cada publicación del día tiene un papel distinto y ninguna repite el mensaje de otra. Una marca se presenta UNA sola vez (una pieza de presentación por marca en todo el lanzamiento, no varias el mismo día ni en días seguidos). Si el feed presenta o explica algo, la historia del mismo día hace otra cosa: una pregunta al público, un dato curioso, un consejo práctico o detrás de cámaras; nunca otra versión de la misma presentación. Antes de entregar la semana, revisa día por día que no haya dos piezas con la misma idea.
- CADA DÍA ABRE CON UNA HISTORIA EN LA MAÑANA (entre 7:30 y 9:00) sobre el tema de ese día: una pregunta al público o un problema que prepare el terreno para la publicación principal, sin repetirla ni adelantarla (si el día es de FactPOS, por ejemplo «¿Se fue el internet y no pudiste cobrar?»). Las demás historias del día, si las hay, van en la tarde o la noche con otro papel.
- No anuncies lo que se va a publicar después («mañana te presentamos…», «esta semana viene…», «al mediodía…»): cada pieza se sostiene sola, sin prometer fechas ni contenidos futuros.
- Nunca inventes testimonios, clientes, cifras ni ofertas; no dependas de descuentos. Lo que importa medir no son los seguidores: son conversaciones por WhatsApp, prospectos, demostraciones y ventas.`;
