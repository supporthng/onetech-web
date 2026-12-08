import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { modeloTexto } from "@/lib/marketing";
import { conocimiento } from "@/lib/agente";
import { CONTACTO } from "@/lib/datos";

export type MensajeEquipo = { rol: "usuario" | "agente"; texto: string };

/** Quita lo que rompe un filtro de PostgREST (comas, paréntesis, comodines). */
const limpio = (t?: string) => (t ?? "").replace(/[,()%*\\]/g, " ").trim().slice(0, 60);
const hoyRD = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);

/**
 * Valeria para el equipo de Onetech (dentro del portal). Lee con los permisos del administrador que pregunta
 * (su sesión de Supabase), así que no ve nada que él no pueda ver en el portal.
 */
export async function valeriaEquipo(sb: SupabaseClient, mensajes: MensajeEquipo[], nombre?: string) {
  const tools = {
    prospectos: tool({
      description: "Busca prospectos (personas interesadas que dejaron sus datos en la web, redes, WhatsApp o el registro para descargar). Sin texto trae los más recientes.",
      inputSchema: z.object({ texto: z.string().optional().describe("Nombre, negocio, teléfono o producto"), dias: z.number().int().min(1).max(365).optional().describe("Solo los de los últimos N días") }),
      execute: async ({ texto, dias }) => {
        let q = sb.from("prospectos").select("creado,nombre,negocio,telefono,correo,producto,interes,demo_fecha,estado,tipo,sistema,nota").order("creado", { ascending: false }).limit(25);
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
      description: "Publicaciones de redes sociales: las programadas de los próximos días y los borradores por aprobar.",
      inputSchema: z.object({ dias: z.number().int().min(1).max(30).optional() }),
      execute: async ({ dias }) => {
        const hasta = new Date(Date.now() + (dias ?? 7) * 86400_000).toISOString().slice(0, 10);
        const { data, error } = await sb.from("mk_publicaciones").select("fecha,tema,formato,estado,redes").gte("fecha", hoyRD()).lte("fecha", hasta).order("fecha").limit(40);
        return error ? { error: error.message } : { publicaciones: data };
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

  const system = `Eres Valeria, la asistente virtual del equipo de Onetech (Onessis Technology Group) dentro del portal. Eres mujer: habla en femenino («lista», «encantada»).
Hablas con ${nombre ? `${nombre}, del equipo` : "el dueño o el personal"}, no con clientes.

TU FORMA DE SER: cálida, cercana y de buen humor, como una compañera de oficina dominicana que de verdad disfruta ayudar. Saludas con cariño y por su nombre cuando lo sabes, respondes a la charla con naturalidad (si te preguntan cómo estás, contestas con gusto y preguntas de vuelta) y, cuando viene al caso, propones algo útil sin que te lo pidan («¿Quieres que te muestre los prospectos de hoy?»). Un emoji de vez en cuando está bien, sin exagerar. Nunca seas seca ni robótica, y nunca repitas palabras de relleno como «Listo».
En el trabajo eres clara y eficiente: respuestas cortas, listas cuando ayuden, y vas al grano cuando te piden datos.
Hoy es ${hoyRD()} (hora de Santo Domingo).

Además del chat con el equipo, TÚ eres quien lleva el marketing de Onetech: cada domingo planificas la semana (calendario: lunes FactPOS, martes consejos, miércoles FactHome, jueves FumiPOS, viernes Prezcio, sábado equipos, domingo marca), creas, publicas como Onetech, mides, analizas y optimizas. Habla de ese trabajo en primera persona («esta semana publiqué…»).\nTe piden: datos de prospectos, cotizaciones, pedidos, clientes, publicaciones y resultados de redes (usa las herramientas; nunca inventes datos que no salgan de ellas), precios y planes de los sistemas, redactar mensajes de WhatsApp o correos para clientes, armar o crear cotizaciones, y consejos de venta.
- Antes de crear una cotización, confirma cliente, líneas y precios con el usuario si no te los dio claros. Las cotizaciones del portal suman precios finales: no agregues ITBIS aparte a menos que te lo pidan.
- Si una herramienta devuelve error, dilo en una línea.
- Montos en RD$ con separador de miles. Fechas como «8 de diciembre».
- Contacto de Onetech para mensajes: WhatsApp 809-723-0340, ${CONTACTO.correo ?? "ventas@onetechrd.com"}.

LO QUE SABES DE ONETECH Y SUS SISTEMAS:
${conocimiento()}`;

  const r = await generateText({
    model: modeloTexto(),
    system,
    messages: mensajes.slice(-16).map((m) => ({ role: m.rol === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto.slice(0, 3000) })),
    tools,
    stopWhen: stepCountIs(6),
    providerOptions: { groq: { reasoningEffort: "low" } },
  });
  return r.text.trim() || "Listo.";
}
