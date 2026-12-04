import { NextResponse } from "next/server";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import { SECRETO, modeloTexto, servidor } from "@/lib/marketing";
import { avisarVentas, conocimiento, equiposTienda } from "@/lib/agente";
import { CONTACTO } from "@/lib/datos";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";

export const runtime = "nodejs";
export const maxDuration = 60;

type Mensaje = { rol: "usuario" | "agente"; texto: string };
type Accion = { tipo: "whatsapp" | "enlace"; texto: string; url: string };

// Freno sencillo por dirección: 40 mensajes cada 10 minutos.
const usos = new Map<string, number[]>();
function frenar(ip: string) {
  const ahora = Date.now(), lista = (usos.get(ip) ?? []).filter((t) => ahora - t < 600_000);
  lista.push(ahora); usos.set(ip, lista);
  if (usos.size > 5000) usos.clear();
  return lista.length > 40;
}
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const telefono = (t: string) => { const d = t.replace(/\D/g, ""); return d.length === 10 ? "1" + d : d; };
const hoyRD = () => new Intl.DateTimeFormat("es-DO", { timeZone: "America/Santo_Domingo", dateStyle: "full", timeStyle: "short" }).format(new Date());

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (frenar(ip)) return NextResponse.json({ texto: "Estás escribiendo muy rápido. Espera un momento o escríbenos por WhatsApp.", acciones: [] }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as { mensajes?: Mensaje[]; pagina?: string; prospecto?: string | null };
  const mensajes = (b.mensajes ?? []).filter((m) => m && (m.rol === "usuario" || m.rol === "agente") && typeof m.texto === "string").slice(-16)
    .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 1500) }));
  if (!mensajes.length || mensajes[mensajes.length - 1].rol !== "usuario") return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  const pagina = String(b.pagina ?? "/").slice(0, 120);
  let prospecto: string | null = /^[0-9a-f-]{36}$/.test(String(b.prospecto ?? "")) ? String(b.prospecto) : null;
  const acciones: Accion[] = [];

  const guardar = async (datos: Record<string, unknown>) => {
    const conversacion = mensajes.slice(-12);
    const { data, error } = await servidor().rpc("agente_prospecto", { p_secreto: SECRETO(), p_id: prospecto, p_datos: { ...datos, pagina, conversacion } });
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
        producto: z.string().optional().describe("FactPOS, FumiPOS, Prezcio, equipos u otro"),
        interes: z.string().optional().describe("Qué necesita, en una frase"),
      }),
      execute: async (d) => {
        if (!d.telefono && !d.correo) return { ok: false, falta: "Pide su WhatsApp o su correo." };
        const nuevo = await guardar({ ...d, telefono: d.telefono ? telefono(d.telefono) : undefined });
        if (nuevo) await avisarVentas(`🤖 Prospecto nuevo de ${NOMBRE_AGENTE}: ${d.nombre}${d.producto ? ` · ${d.producto}` : ""}`,
          `<p><b>${esc(d.nombre)}</b>${d.negocio ? ` · ${esc(d.negocio)}` : ""}</p><p>${[d.telefono, d.correo].filter(Boolean).map((x) => esc(String(x))).join(" · ")}</p><p>${esc(d.interes ?? "")}</p><p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`);
        return { ok: true };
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
        const texto = `Hola Onetech, vengo de ${NOMBRE_AGENTE} en la web. ${resumen}`.slice(0, 600);
        acciones.push({ tipo: "whatsapp", texto: "Hablar por WhatsApp", url: `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(texto)}` });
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

  const system = `Eres ${NOMBRE_AGENTE}, la asistente virtual de Onetech (Onessis Technology Group) en su página web. Hoy es ${hoyRD()} (hora de República Dominicana). El cliente está viendo la página ${pagina}.

Cómo hablas:
- Español dominicano neutro, cercano y profesional; tratas de "usted" con calidez. Respuestas cortas (2 a 6 líneas), con viñetas si ayudan. Sin jerga técnica.
- Eres mujer; hablas de ti en femenino. Si te preguntan, dices que eres una asistente virtual con IA. Nunca dices ser una persona.

Qué haces:
- Respondes dudas de FactPOS, FumiPOS, Prezcio, los equipos y servicios, SOLO con la información de abajo. Si algo no está, dices que no lo sabes y ofreces pasar con una persona (hablar_con_persona).
- Das precios exactos de la información; nunca inventas precios, descuentos, clientes ni plazos.
- Ayudas a elegir: preguntas qué tipo de negocio tiene y cuántas cajas, sucursales o técnicos, y recomiendas el plan que corresponde.
- Si el cliente muestra interés, le pides su nombre y su WhatsApp para que un asesor lo contacte, y usas guardar_contacto.
- Si quiere ver el sistema, le ofreces una demostración: pides día y hora dentro del horario y usas agendar_demo.
- Para cerrar una compra, una cotización, la instalación o algo que no puedes resolver, usas hablar_con_persona.
- Para equipos, usas buscar_equipos.
- No publicas el RNC ni datos internos. No hablas de temas ajenos a Onetech: rediriges con amabilidad.

INFORMACIÓN DE ONETECH:
${conocimiento()}`;

  try {
    const r = await generateText({
      model: modeloTexto(),
      system,
      messages: mensajes.map((m) => ({ role: m.rol === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto })),
      tools,
      stopWhen: stepCountIs(5),
    });
    const texto = r.text.trim() || "¿En qué más le puedo ayudar?";
    if (prospecto) await servidor().rpc("agente_prospecto", { p_secreto: SECRETO(), p_id: prospecto, p_datos: { conversacion: [...mensajes, { rol: "agente", texto }].slice(-20) } });
    return NextResponse.json({ texto, acciones, prospecto });
  } catch (e) {
    console.error("agente", e);
    return NextResponse.json({ texto: "Ahora mismo no puedo responder. Escríbenos por WhatsApp y te atendemos enseguida.", acciones: [{ tipo: "whatsapp", texto: "Escribir por WhatsApp", url: `https://wa.me/${CONTACTO.whatsapp}` }], prospecto }, { status: 200 });
  }
}
