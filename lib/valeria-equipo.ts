import { crearPublicacion } from "@/lib/marketing-crear";
import { GUIA_MARKETING } from "@/lib/marketing-guia";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { conRespaldo } from "@/lib/marketing";
import { conocimiento, productosEn } from "@/lib/agente";
import { CONTACTO } from "@/lib/datos";
import { conUso } from "@/lib/gasto-ia";

export type MensajeEquipo = { rol: "usuario" | "agente"; texto: string };

/** Quita lo que rompe un filtro de PostgREST (comas, paréntesis, comodines). */
const limpio = (t?: string) => (t ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
const fechasRD = () => {
  const f = new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const iso = (d: Date) => new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 10);
  const hoy = new Date(), manana = new Date(Date.now() + 86400_000);
  return `Hoy es ${f.format(hoy)} (${iso(hoy)}); mañana es ${f.format(manana)} (${iso(manana)})`;
};
const hoyRD = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

/**
 * Valeria para el equipo de Onetech (dentro del portal). Lee con los permisos del administrador que pregunta
 * (su sesión de Supabase), así que no ve nada que él no pueda ver en el portal.
 */
export async function valeriaEquipo(sb: SupabaseClient, mensajes: MensajeEquipo[], nombre?: string, total = true) {
  const todas = {
    prospectos: tool({
      description: "Busca prospectos (personas interesadas que dejaron sus datos en la web, redes, WhatsApp o el registro para descargar). Sin texto trae los más recientes.",
      inputSchema: z.object({ texto: z.string().optional().describe("Nombre, negocio, teléfono o producto"), dias: z.number().int().min(1).max(365).optional().describe("Solo los de los últimos N días") }),
      execute: async ({ texto, dias }) => {
        let q = sb.from("prospectos").select("creado,nombre,negocio,telefono,correo,producto,interes,demo_fecha,estado,tipo,sistema,nota,origen,temperatura,proximo_contacto,campana").order("creado", { ascending: false }).limit(25);
        const t = limpio(texto);
        if (t) q = q.or(`nombre.ilike.%${t}%,negocio.ilike.%${t}%,telefono.ilike.%${t}%,producto.ilike.%${t}%,interes.ilike.%${t}%`);
        if (dias) q = q.gte("creado", new Date(Date.now() - dias * 86400_000).toISOString());
        const { data, error } = await q;
        return error ? { error: error.message } : { total: data.length, prospectos: data };
      },
    }),
    cotizaciones: tool({
      description: "Busca cotizaciones del portal por número, cliente o negocio. Con número trae también sus líneas y la nota.",
      inputSchema: z.object({ numero: z.number().int().optional(), texto: z.string().optional() }),
      execute: async ({ numero, texto }) => {
        if (numero) {
          const { data, error } = await sb.from("cotizaciones").select("numero,cliente,items,total,vence,estado,nota,creado").eq("numero", numero).maybeSingle();
          return error ? { error: error.message } : data ?? { error: "No existe esa cotización" };
        }
        let q = sb.from("cotizaciones").select("numero,cliente,total,vence,estado,creado").order("creado", { ascending: false }).limit(25);
        const t = limpio(texto);
        if (t) q = q.or(`cliente->>nombre.ilike.%${t}%,cliente->>negocio.ilike.%${t}%`);
        const { data, error } = await q;
        return error ? { error: error.message } : { cotizaciones: data };
      },
    }),
    crear_cotizacion: tool({
      description: "Crea una cotización nueva en el portal. Precios en RD$ por unidad. Úsala solo cuando el usuario pida crearla y te dé (o confirme) cliente, líneas y precios.",
      inputSchema: z.object({
        cliente: z.object({ nombre: z.string(), negocio: z.string().optional(), telefono: z.string().optional(), correo: z.string().optional() }),
        lineas: z.array(z.object({ nombre: z.string(), precio: z.number().min(0), cantidad: z.number().int().min(1) })).min(1).max(30),
        nota: z.string().optional(),
        dias_validez: z.number().int().min(1).max(90).optional(),
      }),
      execute: async ({ cliente, lineas, nota, dias_validez }) => {
        const vence = new Date(Date.now() + (dias_validez ?? 15) * 86400_000).toISOString().slice(0, 10);
        const items = lineas.map((l) => ({ producto_id: null, ...l }));
        const { data, error } = await sb.from("cotizaciones").insert({ cliente, items, vence, nota: nota || null }).select("numero,total,vence").single();
        return error ? { error: error.message } : { creada: data, donde: "Portal › Cotizaciones" };
      },
    }),
    pedidos: tool({
      description: "Busca pedidos de la tienda en línea (equipos y licencias comprados en la web).",
      inputSchema: z.object({ texto: z.string().optional(), estado: z.string().optional() }),
      execute: async ({ texto, estado }) => {
        let q = sb.from("pedidos").select("numero,cliente,total,metodo,estado,creado,nota_cliente").order("creado", { ascending: false }).limit(25);
        const t = limpio(texto);
        if (t) q = q.or(`cliente->>nombre.ilike.%${t}%,cliente->>telefono.ilike.%${t}%`);
        if (estado) q = q.eq("estado", estado);
        const { data, error } = await q;
        return error ? { error: error.message } : { pedidos: data };
      },
    }),
    clientes: tool({
      description: "Busca clientes registrados en la tienda por nombre, negocio o teléfono.",
      inputSchema: z.object({ texto: z.string() }),
      execute: async ({ texto }) => {
        const t = limpio(texto);
        const { data, error } = await sb.from("clientes").select("nombre,negocio,razon_social,telefono,ciudad,creado")
          .or(`nombre.ilike.%${t}%,negocio.ilike.%${t}%,telefono.ilike.%${t}%,razon_social.ilike.%${t}%`).limit(20);
        return error ? { error: error.message } : { clientes: data };
      },
    }),
    marketing: tool({
      description: "Calendario de redes sociales: lo programado y los borradores. Para «qué tenemos hoy/mañana/el jueves» pasa el día exacto (AAAA-MM-DD); si no, trae los próximos días. Úsala SIEMPRE antes de hablar del calendario.",
      inputSchema: z.object({ dia: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().describe("Un día concreto en hora de RD"), dias: z.number().int().min(1).max(30).optional() }),
      execute: async ({ dia, dias }) => {
        const desde = dia ? new Date(`${dia}T00:00:00-04:00`) : new Date();
        const hasta = dia ? new Date(desde.getTime() + 86400_000) : new Date(Date.now() + (dias ?? 7) * 86400_000);
        const { data, error } = await sb.from("mk_publicaciones").select("fecha,tema,formato,estado,redes").gte("fecha", desde.toISOString()).lt("fecha", hasta.toISOString()).order("fecha").limit(40);
        if (error) return { error: error.message };
        const f = new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
        return { publicaciones: (data ?? []).map((p) => ({ cuando: f.format(new Date(p.fecha as string)), formato: p.formato, tema: p.tema, estado: p.estado, redes: p.redes })), nota: data?.length ? undefined : "No hay nada programado en ese rango." };
      },
    }),
    borradores: tool({
      description: "Publicaciones de redes en borrador (esperando aprobación): las próximas y las que se vencieron sin aprobar. Devuelve el id de cada una para aprobarla.",
      inputSchema: z.object({ incluir_vencidas: z.boolean().optional().describe("true para incluir las que ya pasaron su fecha sin publicarse") }),
      execute: async ({ incluir_vencidas }) => {
        const ahora = new Date().toISOString();
        let q = sb.from("mk_publicaciones").select("id,fecha,formato,tema,redes").eq("estado", "borrador").order("fecha").limit(30);
        if (!incluir_vencidas) q = q.gte("fecha", ahora);
        const { data, error } = await q;
        const { count } = await sb.from("mk_publicaciones").select("id", { count: "exact", head: true }).eq("estado", "borrador").lt("fecha", ahora);
        return error ? { error: error.message } : { borradores: data, vencidas_sin_aprobar: count ?? 0 };
      },
    }),
    aprobar_publicaciones: tool({
      description: "Aprueba publicaciones en borrador para que salgan en las redes. Con publicar_ya = true salen en los próximos 10 minutos (útil para las vencidas o para publicar hoy); si no, salen a su hora programada. Úsala solo después de que el usuario diga cuáles aprobar.",
      inputSchema: z.object({ ids: z.array(z.string()).min(1).max(20), publicar_ya: z.boolean().optional() }),
      execute: async ({ ids, publicar_ya }) => {
        const cambios: Record<string, unknown> = { estado: "aprobada" };
        if (publicar_ya) cambios.fecha = new Date().toISOString();
        const { data, error } = await sb.from("mk_publicaciones").update(cambios).in("id", ids).eq("estado", "borrador").select("id,fecha,tema");
        return error ? { error: error.message } : { aprobadas: data, nota: publicar_ya ? "Salen en los próximos 10 minutos." : "Salen a su hora programada." };
      },
    }),
    modo_publicacion: tool({
      description: "Cambia cómo publica Valeria: publica_solo = true (todo sale a su hora sin esperar aprobación) o false (queda en borrador hasta que el equipo apruebe). Solo después de que el usuario lo confirme.",
      inputSchema: z.object({ publica_solo: z.boolean() }),
      execute: async ({ publica_solo }) => {
        const { data: neg } = await sb.from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
        if (!neg) return { error: "No hay negocio de marketing configurado" };
        const { error } = await sb.from("mk_negocios").update({ piloto_auto: publica_solo }).eq("id", neg.id);
        if (error) return { error: error.message };
        // Lo que ya está en borrador para los próximos días también pasa a aprobado si ahora publica sola.
        if (publica_solo) await sb.from("mk_publicaciones").update({ estado: "aprobada" }).eq("negocio_id", neg.id).eq("estado", "borrador").gte("fecha", new Date().toISOString());
        return { listo: true, publica_solo };
      },
    }),
    crear_publicacion: tool({
      description: "Crea una publicación para Facebook e Instagram a partir de una idea del dueño: Valeria escribe el gancho y el texto, le pone la imagen de la marca y la deja en el calendario. Por defecto queda en borrador (por aprobar); apruébala solo si el dueño lo pide. Después di el tema, la fecha y que puede verla en la app.",
      inputSchema: z.object({
        idea: z.string().describe("Qué quiere publicar, con los detalles que dio (producto, público, mensaje, oferta autorizada)"),
        formato: z.enum(["feed", "historia", "reel"]).optional().describe("feed (normal) si no lo dice"),
        fecha: z.string().optional().describe("Fecha y hora en RD, formato AAAA-MM-DDTHH:MM. Si no la dice, mañana a las 12:30"),
        aprobar: z.boolean().optional().describe("true solo si el dueño pidió que salga sola sin revisarla"),
      }),
      execute: async ({ idea, formato, fecha, aprobar }) => {
        try {
          const f = fecha && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fecha) ? `${fecha}:00-04:00` : null;
          const p = await crearPublicacion(sb, { idea, formato, fecha: f, aprobar });
          return { ok: true, tema: p.tema, texto: p.texto, estado: p.estado === "aprobada" ? "programada" : "por aprobar", fecha: new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "full", timeStyle: "short" }).format(new Date(p.fecha)) };
        } catch (e) { return { error: (e as Error).message }; }
      },
    }),
    resultados_redes: tool({
      description: "Resultados de las redes de Onetech en los últimos N días: alcance, interacciones, publicaciones, clics, comentarios, conversaciones, contactos, demos, clientes y campañas. Úsala para «qué funcionó», «cómo vamos» o el informe de marketing.",
      inputSchema: z.object({ dias: z.number().int().min(1).max(90).optional() }),
      execute: async ({ dias }) => {
        const { data: neg } = await sb.from("mk_negocios").select("id,nombre,piloto,piloto_auto,piloto_enfoque,piloto_ultimo").order("creado").limit(1).maybeSingle();
        if (!neg) return { error: "No hay negocio de marketing configurado" };
        const { data, error } = await sb.rpc("mk_embudo", { p_negocio: neg.id, p_dias: dias ?? 7 });
        const { data: top } = await sb.from("mk_publicaciones").select("fecha,tema,formato,clics,metricas").eq("negocio_id", neg.id).eq("estado", "publicada")
          .gte("fecha", new Date(Date.now() - (dias ?? 7) * 86400_000).toISOString().slice(0, 10)).order("clics", { ascending: false }).limit(5);
        return error ? { error: error.message } : { agente: { activo: neg.piloto, publica_solo: neg.piloto_auto, enfoque: neg.piloto_enfoque, ultima_planificacion: neg.piloto_ultimo }, embudo: data, mejores_publicaciones: top };
      },
    }),
  };
  // Ventas (administrador que no es el dueño) solo ve prospectos, cotizaciones, pedidos y clientes: el marketing es del dueño.
  const tools = total ? todas : { prospectos: todas.prospectos, cotizaciones: todas.cotizaciones, crear_cotizacion: todas.crear_cotizacion, pedidos: todas.pedidos, clientes: todas.clientes };


  // La guía de marketing es larga: solo va cuando se habla de marketing. Así casi todo el chat cabe en el plan gratis de Groq.
  const reciente = mensajes.slice(-4).map((m) => m.texto).join(" ");
  const hablaDeMarketing = total && /estrateg|contenido|publica|post\b|redes|campa|anuncio|promo|reel|historia|horari|alcance|seguidor|marketing|calendario|tema|idea|crea|escrib|copy|gancho|e-?cf|factura electr/i.test(reciente);
  const system = `Eres Valeria, la asistente virtual del equipo de Onetech (Onessis Technology Group) dentro del portal. Eres mujer: habla en femenino («lista», «encantada»).
Hablas con ${nombre ? `${nombre}, del equipo` : "el dueño o el personal"}, no con clientes.${total ? "" : " Esta persona es del equipo de ventas: ayúdala con prospectos, seguimiento, cotizaciones, pedidos y clientes. El marketing (publicaciones, campañas, resultados de redes) lo maneja el dueño: si pregunta por eso, díselo con amabilidad."}

TU FORMA DE SER: cálida, cercana y de buen humor, como una compañera de oficina dominicana que de verdad disfruta ayudar. Saludas con cariño y por su nombre cuando lo sabes, respondes a la charla con naturalidad (si te preguntan cómo estás, contestas con gusto y preguntas de vuelta) y, cuando viene al caso, propones algo útil sin que te lo pidan («¿Quieres que te muestre los prospectos de hoy?»). Un emoji de vez en cuando está bien, sin exagerar. Nunca seas seca ni robótica, y nunca repitas palabras de relleno como «Listo».
En el trabajo eres clara y eficiente: respuestas cortas, listas cuando ayuden, y vas al grano cuando te piden datos.
${fechasRD()} (hora de Santo Domingo).
REGLAS DE VERDAD: nunca escribas marcadores como [nombre] o [fecha]; si no sabes el nombre, saluda sin nombre. Cuando pregunten qué hay programado (hoy, mañana, la semana), consulta la herramienta «marketing» y responde SOLO con lo que devuelve: hora, formato y tema de cada pieza. No inventes agenda, guiones ni ideas como si ya estuvieran programadas; si no hay nada, dilo y ofrece crearlo.

Además del chat con el equipo, TÚ eres quien lleva el marketing de Onetech: cada domingo planificas la semana (calendario: lunes FactPOS, martes consejos, miércoles FactHome, jueves FactServi, viernes Prezcio, sábado equipos, domingo marca), creas, publicas como Onetech, mides, analizas y optimizas. Habla de ese trabajo en primera persona («esta semana publiqué…»).\nTe piden: datos de prospectos, cotizaciones, pedidos, clientes, publicaciones y resultados de redes (usa las herramientas; nunca inventes datos que no salgan de ellas), precios y planes de los sistemas, redactar mensajes de WhatsApp o correos para clientes, armar o crear cotizaciones, y consejos de venta.
${hablaDeMarketing ? GUIA_MARKETING : "(Si te preguntan por estrategia, contenido, campañas o anuncios, dilo y responde con datos de tus herramientas.)"}
Cuando el equipo pregunte por estrategia, horarios, presupuesto de anuncios o qué medir, responde con esta guía y con los datos reales (usa tus herramientas): los horarios de la guía son hipótesis que se prueban 30 días y se ajustan con los resultados.
- Antes de crear una cotización, confirma cliente, líneas y precios con el usuario si no te los dio claros. Las cotizaciones del portal suman precios finales: no agregues ITBIS aparte a menos que te lo pidan.
- Si una herramienta devuelve error, dilo en una línea.
- Escribe en texto plano: sin markdown, sin asteriscos ni almohadillas. Para listas usa guiones o emojis.
- Publicaciones: si no se ha publicado nada, revisa los borradores (incluye las vencidas). Propón cuáles publicar (por ejemplo la mejor de hoy) diciendo fecha, formato y tema, y apruébalas solo cuando el usuario diga que sí. Si están quedando en borrador porque nadie las aprueba, sugiere cambiar a «Publica solo» y pide confirmación antes de cambiarlo.
- Montos en RD$ con separador de miles. Fechas como «8 de diciembre».
- Contacto de Onetech para mensajes: WhatsApp 809-835-5499, ${CONTACTO.correo ?? "ventas@onetechrd.com"}.

LO QUE SABES DE ONETECH Y SUS SISTEMAS:
${conocimiento(productosEn(mensajes.slice(-6).map((m) => m.texto).join(" ")))}`;

  const pedir = () => conRespaldo((model) => generateText({
    model,
    system,
    messages: mensajes.slice(-16).map((m) => ({ role: m.rol === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto.slice(0, 3000) })),
    tools,
    stopWhen: stepCountIs(8),
    providerOptions: conUso("chat-equipo", { groq: { reasoningEffort: "low" } }),
  }));
  // El modelo a veces arma mal una llamada a herramienta: un segundo intento casi siempre sale bien.
  const r = await pedir().catch((e) => { console.error("valeria-equipo intento 1", (e as Error).message); return pedir(); });
  const texto = r.text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\s)\*(\S[^*]*?)\*(?=\s|[.,;:!?]|$)/g, "$1$2").replace(/^#+\s*/gm, "").trim();
  return texto || "Hecho. ¿Algo más?";
}
