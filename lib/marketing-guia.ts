/**
 * Guía de marketing de Onetech (la que el dueño le dio a Valeria): mezcla de contenido, embudo, estructura de los reels,
 * horarios a probar y qué medir. La usan el planificador y el chat del equipo. Sin código de servidor.
 */

/** Tipo de contenido y hora sugerida de cada día (0 = domingo). Se combina con la marca del día. */
export const TIPO_DIA: { tipo: string; hora: string }[] = [
  { tipo: "presencia de marca (historias)", hora: "19:00" },
  { tipo: "consejo educativo", hora: "08:30" },
  { tipo: "el dolor del cliente y la solución con sus funciones (e-CF incluida si la tiene)", hora: "12:30" },
  { tipo: "reel demostrativo", hora: "18:30" },
  { tipo: "facturación electrónica e-CF o beneficios ante el dolor del cliente", hora: "12:30" },
  { tipo: "testimonios y casos de éxito (solo si hay testimonios reales; si no, demostración)", hora: "17:00" },
  { tipo: "ofertas comerciales (solo autorizadas y si la etapa de la marca lo permite)", hora: "10:00" },
];

/** Horarios de partida mientras no haya resultados propios (hora de RD). Son hipótesis para probar, no reglas. */
export const HORAS_GUIA = "12:30 (horario principal), 18:30 (reels y videos) y 8:30 (contenido para dueños y empresas). Franjas buenas: 7:00–9:00, 12:00–14:00 y 18:00–21:00. Lo importante (lanzamientos, demostraciones) de martes a jueves. Publica 15 a 30 minutos antes del pico, no todo a la misma hora";

export const GUIA_MARKETING = `GUÍA DE MARKETING DE ONETECH (síguela):
- MEZCLA de la semana: 40 % educativo (consejos que el dueño de negocio usa hoy), 25 % demostrativo (el sistema o el equipo funcionando), 20 % confianza y marca (quiénes somos, soporte, instalaciones, testimonios reales), 15 % comercial (planes, precios autorizados, demostración).
- Vende la SOLUCIÓN, no las características: empieza por el problema que vive el negocio («¿Sabes cuánto gana de verdad tu negocio cada día?») y después cómo lo resuelve el sistema.
- TODO VA INTEGRADO, no en piezas sueltas: cada día combina la secuencia del día, la necesidad (dolor → consecuencia → solución), las funciones concretas del sistema y, cuando la marca la tiene, la facturación electrónica. Ninguna regla de esta guía es una pieza aparte; todas se aplican juntas en cada publicación:
  · Historia de la mañana: el dolor como pregunta («¿Todavía cuadras la caja a mano?»).
  · Publicación principal: la debilidad en palabras del dueño → lo que le cuesta → la solución con 2 o 3 funciones concretas del sistema → «Facturación electrónica e-CF incluida» si la marca la tiene → un solo llamado (WhatsApp o demostración). Las presentaciones de marca también empiezan por el dolor, no por «somos…».
  · Historia o reel de la tarde: la prueba (el sistema funcionando, un consejo práctico o una pregunta), con otro ángulo del mismo dolor.
- FACTURACIÓN ELECTRÓNICA (e-CF), EJE DE TODA LA COMUNICACIÓN: es obligatoria por la Ley 32-23 y hoy es lo que más preocupa al comerciante dominicano. FactPOS, FactHome y FactServi la tienen disponible ya (e-CF firmada en el negocio, con el padrón de la DGII); Prezcio no factura. Cada semana al menos 2 piezas tratan el e-CF de frente (qué es, qué cambia, cómo se emite con el sistema, qué pasa si no te preparas) y toda pieza principal de FactPOS, FactHome o FactServi lo menciona como función disponible. Fechas, plazos, prórrogas y multas: solo los que vengan de una noticia o fuente oficial reciente, citando la fuente; si no hay dato confirmado, no des fechas («la DGII anunciará el nuevo plazo; prepárate desde ya»). Nunca asustes con multas inventadas.
- CREA LA NECESIDAD (dolor → consecuencia → solución): el dueño no compra un sistema si no siente que le falta. La mayoría de las piezas empiezan por una DEBILIDAD real de trabajar sin sistema, la ponen en palabras del dueño y en su día a día, muestran lo que le cuesta (dinero que se pierde sin darse cuenta, tiempo, estrés, multas, clientes que se van) y luego presentan la FORTALEZA del sistema que lo resuelve. Primero que se reconozca en el problema; después la solución. Sin miedo exagerado ni burlas: empatía de quien conoce el negocio.
  Debilidades de cada marca (úsalas, rótalas y no repitas la misma dos veces seguidas):
  · FactPOS (colmados, licorerías, minimarkets, supermercados): cuadre de caja que no da y no sabes por qué; faltantes y robo hormiga de mercancía o efectivo; inventario contado a mano y productos que se acaban sin avisar; fiao anotado en cuadernos que se pierden; no saber cuánto ganas de verdad cada día; la facturación electrónica e-CF obligatoria y no saber por dónde empezar; se va el internet y no puedes cobrar. Solución: caja rápida que factura incluso sin internet, inventario al día, cuadre exacto, cuentas por cobrar y e-CF lista para la DGII.
  · FactHome (mueblerías y tiendas de electrodomésticos que venden a crédito): cuotas atrasadas que nadie persigue a tiempo; no saber quién debe ni cuánto; contratos y abonos en papel; mora que se pierde; cobradores sin control. Solución: cada venta a crédito con sus cuotas, mora y clientes atrasados a la vista, rutas de cobro y app del cobrador, sin libretas.
  · FactServi (fumigadoras y empresas de servicios a domicilio): servicios que se olvidan y clientes que se van con otro; rutas desordenadas que gastan combustible y tiempo; técnicos sin control de lo que hicieron; facturas y agenda en libretas. Solución: clientes con su frecuencia y servicios recurrentes, rutas y agenda del día por técnico en su celular aunque no haya señal.
  · Prezcio (supermercados y tiendas): el cliente no encuentra el precio y se va sin comprar o reclama en caja; etiquetas viejas y precios distintos entre el anaquel y la caja; el personal pierde tiempo respondiendo «¿cuánto cuesta?». Solución: verificador de precios donde el cliente consulta solo y el precio es siempre el mismo de la caja.
  Puedes describir el riesgo de forma general («cada faltante que no ves es dinero que se va»), pero nunca inventes porcentajes, montos ni estadísticas.
- EMBUDO: atraer (reels y temas que enganchan) → interés (educación) → confianza (demostraciones y testimonios) → conversión (WhatsApp, demo, cotización) → fidelización (soporte, consejos para clientes). Cada semana toca todas las etapas, con más peso donde esté cada marca en su lanzamiento.
- REEL de 30 segundos: 0–3 s gancho (una pregunta que duela, por ejemplo «¿Todavía cuentas el inventario a mano?»); 3–8 s el problema (errores, pérdidas, falta de control); 8–23 s la solución funcionando; 23–30 s el llamado (pide tu demostración por WhatsApp). Nada de introducciones con el logo.
- FORMATO: poco texto en la imagen, fondo limpio y un solo llamado a la acción claro. Ortografía cuidada.
- ARMA CADA DÍA COMO UNA SECUENCIA, no pieza por pieza: cada publicación del día tiene un papel distinto y ninguna repite el mensaje de otra. Una marca se presenta UNA sola vez (una pieza de presentación por marca en todo el lanzamiento, no varias el mismo día ni en días seguidos). Si el feed presenta o explica algo, la historia del mismo día hace otra cosa: una pregunta al público, un dato curioso, un consejo práctico o detrás de cámaras; nunca otra versión de la misma presentación. Antes de entregar la semana, revisa día por día que no haya dos piezas con la misma idea.
- CADA DÍA ABRE CON UNA HISTORIA EN LA MAÑANA (entre 7:30 y 9:00) sobre el tema de ese día: una pregunta al público o un problema que prepare el terreno para la publicación principal, sin repetirla ni adelantarla (si el día es de FactPOS, por ejemplo «¿Se fue el internet y no pudiste cobrar?»). Las demás historias del día, si las hay, van en la tarde o la noche con otro papel.
- No anuncies lo que se va a publicar después («mañana te presentamos…», «esta semana viene…», «al mediodía…»): cada pieza se sostiene sola, sin prometer fechas ni contenidos futuros.
- Nunca inventes testimonios, clientes, cifras ni ofertas; no dependas de descuentos. Lo que importa medir no son los seguidores: son conversaciones por WhatsApp, prospectos, demostraciones y ventas.`;
