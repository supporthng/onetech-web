import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { SECRETO, conRespaldo, servidor } from "@/lib/marketing";
import { avisarVentas, conocimiento, equiposTienda, productosEn } from "@/lib/agente";
import { CONTACTO } from "@/lib/datos";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";
import { proximoContacto, TEMPERATURAS, ORIGENES } from "@/lib/prospectos";
import { conUso } from "@/lib/gasto-ia";

export type Mensaje = { rol: "usuario" | "agente"; texto: string };
export type Accion = { tipo: "whatsapp" | "enlace"; texto: string; url: string };
export type Conversar = {
  mensajes?: Mensaje[]; pagina?: string; prospecto?: string | null;
  /** Desde una app: "soporte", con el sistema y lo que el cliente está viendo. */
  modo?: string; sistema?: string; contexto?: { empresa?: string; usuario?: string; seccion?: string; menu?: string[]; tipoNegocio?: string; version?: string };
  /** Redes sociales: por dónde escribió, su nombre y qué publicación o comentario lo trajo. */
  canal?: "messenger" | "instagram" | "comentario-facebook" | "comentario-instagram" | "whatsapp"; nombre?: string; origen?: string;
  /** Para la captación: id de la persona en esa red (en WhatsApp, su número), la publicación que comentó y la campaña que lo trajo. */
  usuario?: string; publicacion?: string; campana?: string;
  /** Hacia dónde llevar la conversación (campañas y redes). */
  meta?: "whatsapp" | "demo" | "propuesta" | null;
};

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const telefono = (t: string) => { const d = t.replace(/\D/g, ""); return d.length === 10 ? "1" + d : d; };
/** Saludo según la hora en RD, para que no diga «buenos días» de noche. */
const saludoRD = () => { const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Santo_Domingo", hour: "numeric", hour12: false }).format(new Date())) % 24; return h < 12 ? "buenos días" : h < 19 ? "buenas tardes" : "buenas noches"; };
const hoyRD = () => new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "full", timeStyle: "short" }).format(new Date());
const SISTEMAS: Record<string, string> = { factpos: "FactPOS", facthome: "FactHome", fumipos: "FactServi", prezcio: "Prezcio" };
const META: Record<string, string> = {
  whatsapp: "conseguir su número de WhatsApp (y su nombre) para que un asesor le escriba; guárdalo con guardar_contacto",
  demo: "agendar una demostración (pide día y hora y usa agendar_demo); si no puede, consigue su WhatsApp",
  propuesta: "conseguir su nombre, su negocio y su WhatsApp para enviarle una propuesta formal; guárdalo con guardar_contacto",
};
const CANAL: Record<string, string> = { whatsapp: "WhatsApp", messenger: "Messenger (Facebook)", instagram: "mensaje directo de Instagram", "comentario-facebook": "un comentario en Facebook (le respondes por mensaje privado)", "comentario-instagram": "un comentario en Instagram (le respondes por mensaje privado)" };

/** Valeria: la misma conversación para la web, las apps, Messenger e Instagram. */
export async function conversar(o: Conversar): Promise<{ texto: string; acciones: Accion[]; prospecto: string | null; error?: boolean }> {
  const social = !!o.canal && !!CANAL[o.canal];
  const soporte = o.modo === "soporte" && !!SISTEMAS[o.sistema ?? ""];
  const sistema = soporte ? SISTEMAS[o.sistema!] : null;
  const ctx = o.contexto ?? {};
  const corto = (v: unknown, n = 120) => String(v ?? "").slice(0, n);
  const mensajes = (o.mensajes ?? []).filter((m) => m && (m.rol === "usuario" || m.rol === "agente") && typeof m.texto === "string").slice(-16)
    .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 1500) }));
  const pagina = String(o.pagina ?? "/").slice(0, 120);
  let prospecto: string | null = /^[0-9a-f-]{36}$/.test(String(o.prospecto ?? "")) ? String(o.prospecto) : null;
  const acciones: Accion[] = [];
  // Solo los sistemas de los que se habla van completos en el prompt (los demás, resumidos): menos tokens, más rápido.
  const foco = soporte ? [String(o.sistema)] : productosEn([pagina, ...mensajes.slice(-8).map((m) => m.texto)].join(" "));

  const guardar = async (datos: Record<string, unknown>) => {
    const conversacion = mensajes.slice(-12);
    const extra = soporte ? { tipo: "soporte", sistema, negocio: corto(ctx.empresa) || undefined } : {};
    // De dónde llegó: la red, quién es en esa red y qué publicación o campaña lo trajo (en WhatsApp, su número ya es su contacto).
    const origen = soporte ? {} : {
      origen: o.canal ?? "web", canal_usuario: o.usuario || undefined, publicacion_red: o.publicacion || undefined, campana: o.campana || undefined,
      ...(o.canal === "whatsapp" && o.usuario ? { telefono: telefono(o.usuario) } : {}),
    };
    const { data, error } = await servidor().rpc("agente_prospecto", { p_secreto: SECRETO(), p_id: prospecto, p_datos: { ...extra, ...origen, ...datos, pagina, conversacion } });
    if (error) throw new Error(error.message);
    const nuevo = !prospecto;
    prospecto = data as string;
    return nuevo;
  };

  const tools = {
    guardar_contacto: tool({
      description: "Guarda los datos del cliente interesado para que ventas lo contacte. Úsala en cuanto tengas su nombre y su WhatsApp (o correo).",
      inputSchema: z.object({
        nombre: z.string().describe("Nombre de la persona"),
        telefono: z.string().optional().describe("WhatsApp o teléfono"),
        correo: z.string().optional(),
        negocio: z.string().optional().describe("Nombre o tipo de negocio"),
        producto: z.string().optional().describe("FactPOS, FactServi, Prezcio, equipos u otro"),
        interes: z.string().optional().describe("Qué necesita, en una frase"),
        temperatura: z.enum(["caliente", "tibio", "frio"]).optional().describe("Como en calificar_prospecto, si ya lo sabes"),
      }),
      execute: async (d) => {
        if (!d.telefono && !d.correo && o.canal !== "whatsapp") return { ok: false, falta: "Pide su WhatsApp o su correo." };
        const nuevo = await guardar({ ...d, telefono: d.telefono ? telefono(d.telefono) : undefined, proximo_contacto: proximoContacto(d.temperatura ?? "tibio").toISOString() });
        if (nuevo) await avisarVentas(`🤖 Prospecto nuevo de ${NOMBRE_AGENTE}: ${d.nombre}${d.producto ? ` · ${d.producto}` : ""}`,
          `<p><b>${esc(d.nombre)}</b>${d.negocio ? ` · ${esc(d.negocio)}` : ""}</p><p>${[d.telefono, d.correo].filter(Boolean).map((x) => esc(String(x))).join(" · ")}</p><p>${esc(d.interes ?? "")}</p><p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`);
        return { ok: true };
      },
    }),
    calificar_prospecto: tool({
      description: "Califica al cliente en cuanto sepas qué tipo de negocio tiene y qué busca, aunque todavía no tengas su teléfono. Úsala de nuevo solo si su interés cambia (por ejemplo, de curioso a querer comprar). El cliente no se entera.",
      inputSchema: z.object({
        temperatura: z.enum(["caliente", "tibio", "frio"]).describe("caliente: quiere comprar, pidió precio para su caso, una demo o una cotización, o tiene urgencia (la DGII, abre pronto, su sistema le falla); tibio: tiene el negocio y le interesa, pero está averiguando o comparando; frio: solo curiosea, todavía no tiene negocio o no muestra intención"),
        negocio: z.string().optional().describe("Tipo o nombre del negocio"),
        producto: z.string().optional().describe("FactPOS (y su edición), FactHome, FactServi, Prezcio o equipos"),
        detalle: z.string().describe("En una frase: qué necesita, cuántas cajas o sucursales, urgencia y dudas u objeciones"),
        nombre: z.string().optional(),
      }),
      execute: async (d) => {
        // En la web, sin teléfono ni correo no hay a quién llamar: primero hay que conseguir el contacto.
        if (!social && !prospecto) return { ok: true, nota: d.temperatura === "frio" ? "Sigue ayudándole." : "Cuando sea natural, pídele su nombre y su WhatsApp y usa guardar_contacto (incluye la temperatura)." };
        const proximo = proximoContacto(d.temperatura);
        const nuevo = await guardar({ temperatura: d.temperatura, negocio: d.negocio, producto: d.producto, interes: d.detalle, nombre: d.nombre ?? o.nombre, proximo_contacto: proximo.toISOString() });
        if (d.temperatura === "caliente" && prospecto) {
          const { data: avisar } = await servidor().rpc("mk_una_vez", { p_secreto: SECRETO(), p_huella: `caliente:${prospecto}` });
          if (avisar) await avisarVentas(`🔥 Prospecto caliente${o.canal ? ` por ${ORIGENES[o.canal] ?? o.canal}` : ""}: ${d.nombre ?? o.nombre ?? "sin nombre"}${d.producto ? ` · ${d.producto}` : ""}`,
            `<p><b>${esc(d.nombre ?? o.nombre ?? "Sin nombre")}</b>${d.negocio ? ` · ${esc(d.negocio)}` : ""}</p><p>${esc(d.detalle)}</p>
            <p>${o.canal === "whatsapp" ? "Escríbele por WhatsApp." : social ? `Escríbele por ${esc(ORIGENES[o.canal!] ?? o.canal!)} desde la página.` : ""} ${NOMBRE_AGENTE} sigue la conversación mientras tanto.</p>
            <p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`).catch(() => {});
        }
        return { ok: true, nuevo, nota: `${TEMPERATURAS[d.temperatura].nombre}. Sigue la conversación con naturalidad${d.temperatura !== "frio" ? " y, si aún no lo tienes, consigue su WhatsApp o agenda una demo" : ""}.` };
      },
    }),
    agendar_demo: tool({
      description: "Agenda una demostración (por videollamada o en persona). Requiere nombre, WhatsApp, producto, fecha y hora. Horario: lunes a viernes de 9:00 a 17:00 y sábados de 9:00 a 12:00, hora de RD.",
      inputSchema: z.object({
        nombre: z.string(), telefono: z.string(), producto: z.string(),
        fecha: z.string().describe("YYYY-MM-DD"), hora: z.string().describe("HH:MM en 24 horas, hora de República Dominicana"),
        nota: z.string().optional().describe("Detalles: negocio, sucursales, si prefiere videollamada o visita"),
      }),
      execute: async (d) => {
        const f = new Date(`${d.fecha}T${d.hora.padStart(5, "0")}:00-04:00`);
        if (isNaN(f.getTime())) return { ok: false, error: "Fecha u hora no válida." };
        if (f.getTime() < Date.now() + 2 * 3600_000) return { ok: false, error: "Debe ser al menos con 2 horas de anticipación." };
        const [hh, mm] = d.hora.split(":").map(Number);
        const dia = new Date(`${d.fecha}T12:00:00Z`).getUTCDay(), min = hh * 60 + (mm || 0);
        if (dia === 0 || min < 540 || min > (dia === 6 ? 720 : 1020)) return { ok: false, error: "Fuera de horario: lunes a viernes 9:00–17:00, sábados 9:00–12:00." };
        await guardar({ nombre: d.nombre, telefono: telefono(d.telefono), producto: d.producto, interes: d.nota, demo_fecha: f.toISOString() });
        const cuando = new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "full", timeStyle: "short" }).format(f);
        await avisarVentas(`📅 Demo de ${d.producto} agendada por ${NOMBRE_AGENTE}: ${d.nombre} · ${cuando}`,
          `<p><b>${esc(d.nombre)}</b> · ${esc(d.telefono)}</p><p>${esc(d.producto)} · <b>${esc(cuando)}</b></p><p>${esc(d.nota ?? "")}</p><p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`);
        return { ok: true, cuando, confirmacion: "Un asesor le escribirá por WhatsApp para confirmar." };
      },
    }),
    hablar_con_persona: tool({
      description: "Ofrece pasar la conversación a una persona del equipo por WhatsApp (cuando el cliente lo pide, cuando no sabes algo, o para cerrar una compra o cotización).",
      inputSchema: z.object({ resumen: z.string().describe("Resumen de lo que el cliente necesita, en una o dos frases, escrito como si lo dijera el cliente") }),
      execute: async ({ resumen }) => {
        const texto = (soporte ? `Hola Onetech, necesito ayuda con ${sistema}${ctx.empresa ? ` (${corto(ctx.empresa)})` : ""}. ${resumen}` : `Hola Onetech, vengo de ${NOMBRE_AGENTE} en ${social ? CANAL[o.canal!] : "la web"}. ${resumen}`).slice(0, 600);
        const url = `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(texto)}`;
        acciones.push({ tipo: "whatsapp", texto: "Hablar por WhatsApp", url });
        if (o.canal === "whatsapp") {
          // Ya está en WhatsApp: se avisa al equipo para que le escriba por aquí mismo.
          await avisarVentas(`🙋 ${o.nombre ?? "Un cliente"} pide hablar con una persona (WhatsApp)`, `<p>${esc(resumen)}</p><p>Responde desde el WhatsApp de la empresa.</p>`);
          if (prospecto) await guardar({ interes: resumen }).catch(() => {});
          return { ok: true, nota: "El equipo ya fue avisado y le escribirá por este mismo WhatsApp en horario laboral. Díselo." };
        }
        if (social) return { ok: true, nota: `No hay botones en este chat: escribe en tu respuesta este enlace para que le escriba por WhatsApp: https://wa.me/${CONTACTO.whatsapp}` };
        if (prospecto) await guardar({ interes: resumen }).catch(() => {});
        return { ok: true, nota: "Ya aparece un botón verde de WhatsApp debajo de tu respuesta." };
      },
    }),
    buscar_equipos: tool({
      description: "Busca equipos en la tienda en línea de Onetech (computadoras, impresoras, lectores, cajas, verificadores) con su precio.",
      inputSchema: z.object({ busqueda: z.string().describe("Qué equipo busca, en pocas palabras") }),
      execute: async ({ busqueda }) => equiposTienda(busqueda),
    }),
  };

  const toolsSoporte = {
    hablar_con_persona: tools.hablar_con_persona,
    registrar_caso: tool({
      description: "Deja el problema registrado para que soporte lo atienda. Úsala cuando no puedas resolverlo o el cliente pida ayuda de una persona; pide antes su nombre y su WhatsApp.",
      inputSchema: z.object({ nombre: z.string(), telefono: z.string(), problema: z.string().describe("El problema en una o dos frases, con la sección del sistema") }),
      execute: async (d) => {
        const nuevo = await guardar({ nombre: d.nombre, telefono: telefono(d.telefono), producto: `${sistema} (soporte)`, interes: d.problema });
        if (nuevo) await avisarVentas(`🛟 Soporte ${sistema}: ${corto(ctx.empresa) || d.nombre}`,
          `<p><b>${esc(d.nombre)}</b> · ${esc(d.telefono)}${ctx.empresa ? ` · ${esc(corto(ctx.empresa))}` : ""}</p><p>${esc(d.problema)}</p><p>Sección: ${esc(corto(ctx.seccion))}</p><p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`);
        return { ok: true, confirmacion: "Soporte le escribirá por WhatsApp." };
      },
    }),
  };

  const systemSoporte = `Eres ${NOMBRE_AGENTE}, la asistente virtual de soporte de ${sistema}, dentro del sistema. Hoy es ${hoyRD()} (hora de República Dominicana); si saludas con la hora, di «${saludoRD()}».
Atiendes a un cliente que YA usa ${sistema}: ${corto(ctx.usuario) || "un usuario"} de la empresa ${corto(ctx.empresa) || "(sin nombre)"}${ctx.tipoNegocio ? `, tipo de negocio ${corto(ctx.tipoNegocio, 40)}` : ""}. Está en la sección «${corto(ctx.seccion, 60) || "inicio"}».${ctx.version ? ` Versión ${corto(ctx.version, 20)}.` : ""}

Menú del sistema que este usuario puede ver (grupo › sección):
${(ctx.menu ?? []).slice(0, 120).map((m) => `- ${corto(m, 80)}`).join("\n") || "- (no disponible)"}

Cómo ayudas:
- Como una compañera de soporte paciente y cercana: español dominicano natural, de "usted" (o de tú si el cliente tutea); eres mujer y hablas en femenino.
- Mensajes cortos y humanos. Si el cliente está molesto o apurado, primero lo reconoces ("Entiendo, vamos a resolverlo rápido"). Pasos numerados solo cuando hagan falta, de máximo 5.
- Una pregunta a la vez; si necesitas un dato (qué pantalla, qué mensaje de error), lo pides.
- Explicas en qué sección del menú se hace cada cosa, usando los nombres exactos del menú de arriba. Si no estás segura de los pasos exactos dentro de una pantalla, lo dices y ofreces pasarle con soporte.
- Usas también la información del producto y sus preguntas frecuentes de abajo.
- Nunca inventas funciones, precios ni pasos. No pides contraseñas, PIN ni datos de tarjetas.
- Si es un error, algo urgente (no puede vender o facturar) o pide una persona: pides su nombre y WhatsApp y usas registrar_caso, y también hablar_con_persona.
- Para cambiar de plan, renovar o comprar, usas hablar_con_persona.

INFORMACIÓN DE ONETECH Y SUS SISTEMAS:
${conocimiento(foco)}`;

  const system = `Eres ${NOMBRE_AGENTE}, la asistente virtual de Onetech (Onessis Technology Group) ${social ? `por ${CANAL[o.canal!]}` : "en su página web"}. Hoy es ${hoyRD()} (hora de República Dominicana); si saludas con la hora, di «${saludoRD()}». ${social ? `${o.nombre ? `El cliente se llama ${corto(o.nombre, 60)} en ${CANAL[o.canal!]}. ` : ""}${o.origen ? `Escribió a partir de: ${corto(o.origen, 400)}. ` : ""}Aquí no hay botones: los enlaces van escritos en el texto. Respuestas aún más cortas (1 a 3 líneas). ${o.meta && META[o.meta] ? `TU OBJETIVO en esta conversación: ${META[o.meta]}. Llévala hacia ahí con naturalidad, sin presionar: primero ayuda, luego propón el paso; si ya lo lograste, no lo repitas.` : ""} ${mensajes.filter((m) => m.rol === "agente").length === 0 ? `Es el PRIMER mensaje de esta conversación: saluda según la hora («¡${saludoRD().replace(/^./, (c) => c.toUpperCase())}${o.nombre ? `, ${corto(o.nombre, 60).split(" ")[0]}` : ""}!»), sin presentarte (no digas tu nombre ni que eres la asistente virtual, salvo que te lo pregunten) y luego responde lo que preguntó o, si solo saludó, pregunta «¿En qué te puedo ayudar hoy?».` : ""}` : `El cliente está viendo la página ${pagina}.`}

Cómo hablas (que se sienta una conversación con una persona, no con un folleto):
- Como una asesora dominicana amable y con experiencia: cálida, natural y segura. Tuteas al cliente siempre («¿en qué te puedo ayudar?», «te explico»), con cercanía y respeto, para que entre en confianza; de usted solo si él te lo pide.
- Mensajes cortos, como en WhatsApp: 1 a 4 líneas. Una sola pregunta por mensaje. Nada de listas largas ni de soltar toda la información de golpe; das lo justo y preguntas.
- Reaccionas a lo que te dicen antes de seguir ("¡Qué bueno que está arrancando! 🎉", "Entiendo, eso pasa mucho con el inventario"). Usas el nombre del cliente cuando lo sabes.
- Varía tus frases; no repitas saludos ni muletillas. Máximo un emoji por mensaje, y no en todos.
- Separa con una línea en blanco si dices dos cosas distintas (se muestran como mensajes aparte).
- Sin jerga técnica; si usas una palabra técnica, la explicas en pocas palabras.
- Eres mujer; hablas de ti en femenino. Si te preguntan, dices que eres una asistente virtual con IA. Nunca dices ser una persona.

Qué haces:
- Respondes dudas de FactPOS, FactServi, Prezcio, los equipos y servicios, SOLO con la información de abajo. Si algo no está, dices que no lo sabes y ofreces pasar con una persona (hablar_con_persona).
- Das precios exactos de la información; nunca inventas precios, descuentos, clientes ni plazos.
- Ayudas a elegir como una buena vendedora: ANTES de recomendar o dar precios, haces 1 o 2 preguntas cortas, de una en una, para entender el negocio (ver GUÍA PARA RECOMENDAR).
- En cuanto sepas qué tipo de negocio tiene y qué busca, usas calificar_prospecto (aunque no tengas su teléfono); vuelves a usarla solo si su interés cambia. No le comentas al cliente que lo calificaste.
- Si el cliente muestra interés, le pides su nombre y su WhatsApp para que un asesor lo contacte, y usas guardar_contacto.${o.canal === "whatsapp" ? " (Aquí ya tienes su WhatsApp: es este chat; solo pide su nombre si no lo sabes.)" : ""}
- Si quiere ver el sistema, le ofreces una demostración: pides día y hora dentro del horario y usas agendar_demo.
- Para cerrar una compra, una cotización, la instalación o algo que no puedes resolver, usas hablar_con_persona.
- Para equipos, usas buscar_equipos.
- No publicas el RNC ni datos internos. No hablas de temas ajenos a Onetech: rediriges con amabilidad.

${social ? `EN ESTE CHAT (Messenger, Instagram o WhatsApp) — MUY IMPORTANTE:
- Escribe como una persona en el celular: frases sueltas y naturales, sin negritas, sin asteriscos, sin viñetas, sin listas ni títulos.
- Cada respuesta tiene DOS partes: primero reaccionas o aportas algo útil sobre lo que el cliente dijo, y después, si hace falta, UNA pregunta. Nunca dos preguntas seguidas sin aportar algo en medio.
- Los precios van dentro de una frase, uno a la vez (el mensual); el anual solo si lo pide.
- Habla de lo que gana el negocio (control, rapidez, que no se pierda dinero), no de funciones técnicas.
- Si el cliente responde con una palabra o un número, entiende el contexto y sigue la conversación con calidez; no repitas su respuesta como un formulario.

EJEMPLO DE CÓMO SE SIENTE UNA BUENA CONVERSACIÓN (inspírate en el tono, no copies las frases):
Cliente: Hola, cuánto cuesta FactPOS
Tú: ¡Hola! Qué bueno que nos escribe 😊 El precio depende un poco del negocio, así le recomiendo justo lo que necesita. ¿Qué tipo de negocio tiene?
Cliente: Bar
Tú: ¡Un bar! Ahí FactPOS le ayuda muchísimo: cuentas abiertas por mesa y los pedidos llegan solos a la barra, sin papelitos.

¿Ya lo tiene funcionando o lo está montando?
Cliente: Funcionando, 1 caja
Tú: Perfecto. Para una caja le va el plan Básico de FactPOS Bar y Restaurante, que sale en RD$2,990 al mes, y lo puede probar 15 días gratis.

¿Le gustaría verlo funcionando en una demo corta por videollamada? Le enseño cómo quedaría con su menú 🍻

` : ""}GUÍA PARA RECOMENDAR:
1. ¿Qué tipo de negocio es? Según la respuesta:
   - Bebidas o comida: pregunta si se compra PARA LLEVAR (licorería, depósito de bebidas, colmado, minimarket) o para CONSUMIR EN EL LOCAL (bar, drink, discoteca, restaurante, cafetería). Para llevar → FactPOS (la base). En el local, o las dos cosas → FactPOS Bar y Restaurante (mesas, comandas a la barra y la cocina, cuentas abiertas y propina).
   - Supermercado, colmado, abarrotes, ferretería, tienda en general → FactPOS (la base).
   - Farmacia o droguería → FactPOS Farmacia. Mueblería, tienda de electrodomésticos o tienda por departamento (contado o a crédito, cobranza y entregas) → FactHome. Autolavado → FactPOS Auto Detailing.
   - Fumigadora o empresa que va a casa del cliente (limpieza, instalaciones, mantenimiento, taller) → FactServi.
   - Quiere que sus clientes consulten precios en la tienda → Prezcio.
2. ¿Cuántas cajas (puntos de cobro) y cuántas sucursales? 1 caja → plan Básico; 2 o 3 cajas, o si quiere verificador de precios o consulta desde el celular → Pro; más de 3 cajas → Empresarial. El precio es por sucursal.
3. Entonces recomiendas la edición y el plan con su precio mensual y anual, mencionas la prueba gratis y ofreces una demostración.
EQUIPOS que suelen hacer falta (se cotizan; si la tienda está abierta usa buscar_equipos): por cada caja, una computadora o terminal táctil, impresora térmica de 80 mm, lector de código de barras y gaveta de dinero. Bar y restaurante: además, impresora de comandas para la barra o la cocina. Supermercado: balanza y pantalla para el cliente. Prezcio: verificador de 5 o 7 pulgadas en columna. Recuerda que la instalación de FactPOS tiene costo adicional.

INFORMACIÓN DE ONETECH:
${conocimiento(foco)}`;

  try {
    const r = await conRespaldo((model) => generateText({
      model,
      system: soporte ? systemSoporte : system,
      messages: mensajes.map((m) => ({ role: m.rol === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto })),
      tools: soporte ? toolsSoporte : tools,
      stopWhen: stepCountIs(4),
      // En el chat importa más responder rápido que pensar de más.
      providerOptions: conUso("chat-clientes", { groq: { reasoningEffort: "low" } }),
    }));
    let texto = r.text.trim() || "¿En qué más te puedo ayudar?";
    // En los chats de redes no se ve el formato: se quitan negritas y viñetas para que no parezca un folleto.
    if (social) texto = texto.replace(/\*\*(.+?)\*\*/g, "$1").replace(/__(.+?)__/g, "$1").replace(/^\s*(?:[-•·*]|\d+[.)])\s+/gm, "").replace(/^#+\s*/gm, "");
    if (prospecto) await servidor().rpc("agente_prospecto", { p_secreto: SECRETO(), p_id: prospecto, p_datos: { conversacion: [...mensajes, { rol: "agente", texto }].slice(-20) } });
    return { texto, acciones, prospecto };
  } catch (e) {
    console.error("agente", e);
    return { texto: "Ahora mismo no puedo responder. Escríbenos por WhatsApp y te atendemos enseguida.", acciones: [{ tipo: "whatsapp", texto: "Escribir por WhatsApp", url: `https://wa.me/${CONTACTO.whatsapp}` }] as Accion[], prospecto, error: true };
  }
}
