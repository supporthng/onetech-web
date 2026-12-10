import { createHash, createHmac, timingSafeEqual } from "crypto";
import { generateText, Output } from "ai";
import { z } from "zod";
import { SECRETO, conRespaldo, graph, servidor } from "@/lib/marketing";
import { conversar, type Mensaje } from "@/lib/valeria";
import { avisarVentas } from "@/lib/agente";
import { SISTEMAS } from "@/lib/propuestas";
import { proximoContacto } from "@/lib/prospectos";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";
import { conUso } from "@/lib/gasto-ia";
import { avisarEquipo } from "@/lib/push";

/** Clave que se pega en Meta para verificar el webhook (sale de la clave secreta; no hay que guardar otra). */
export const tokenWebhook = () => createHash("sha256").update(`${SECRETO()}:webhook-meta`).digest("hex").slice(0, 32);

/** Meta firma cada aviso con la clave secreta de la app. */
export function firmaValida(cuerpo: string, firma: string | null) {
  const clave = process.env.META_APP_SECRET;
  if (!clave || !firma?.startsWith("sha256=")) return false;
  const esperada = createHmac("sha256", clave).update(cuerpo).digest("hex");
  const a = Buffer.from(firma.slice(7)), b = Buffer.from(esperada);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Cuenta = { negocio_id: string; nombre: string; page_id: string; ig_id: string | null; page_token: string; responder: boolean; responder_comentarios: boolean };
type Conv = { mensajes: Mensaje[]; prospecto: string | null; pausa_hasta: string | null; nombre: string | null; actualizado?: string; meta?: Meta | null; campana?: string | null; mencion_al?: string | null } | null;
type Meta = "whatsapp" | "demo" | "propuesta";
type Campana = { id: string; palabra: string; sistema: "factpos" | "facthome" | "fumipos" | "prezcio" | null; meta: Meta; nota: string };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Deja constancia de lo que llega y de los errores, para poder revisar si algo falla (se borra a los 14 días). */
export const anotar = (objeto: string, tipo: string, detalle: string) =>
  servidor().rpc("mk_webhook_anotar", { p_secreto: SECRETO(), p_objeto: objeto, p_tipo: tipo, p_detalle: detalle }).then(() => {}, () => {});

async function cuenta(id: string): Promise<Cuenta | null> {
  const { data } = await servidor().rpc("mk_webhook_cuenta", { p_secreto: SECRETO(), p_id: id });
  const c = (data as Cuenta[] | null)?.[0];
  return c?.page_token ? c : null;
}
const leer = async (canal: string, usuario: string) => (await servidor().rpc("mk_conv_leer", { p_secreto: SECRETO(), p_canal: canal, p_usuario: usuario })).data as Conv;
const guardar = (c: Cuenta, canal: string, usuario: string, datos: Record<string, unknown>) =>
  servidor().rpc("mk_conv_guardar", { p_secreto: SECRETO(), p_negocio: c.negocio_id, p_canal: canal, p_usuario: usuario, p_datos: datos });

const huella = (t: string) => createHash("sha256").update(t.trim().replace(/\s+/g, " ")).digest("hex").slice(0, 40);
const marcarEnviado = (t: string) => servidor().rpc("mk_enviado", { p_secreto: SECRETO(), p_huella: huella(t), p_marcar: true }).then(() => {}, () => {});
const fueValeria = async (t: string) => !!(await servidor().rpc("mk_enviado", { p_secreto: SECRETO(), p_huella: huella(t), p_marcar: false })).data;

/** Envía el texto de Valeria; cada párrafo sale como un mensaje aparte (máx. 3), como en una conversación. */
async function enviar(c: Cuenta, destino: { id: string } | { comment_id: string }, texto: string): Promise<string | null> {
  let quien: string | null = null;
  const partes = texto.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const envios = partes.length > 3 ? [...partes.slice(0, 2), partes.slice(2).join("\n\n")] : partes;
  for (const [i, p] of envios.entries()) {
    // La respuesta privada a un comentario solo admite un mensaje; los demás van a la conversación que se abre.
    const recipient = i > 0 && "comment_id" in destino ? null : destino;
    if (!recipient) break;
    // Se anota antes de enviar: el eco de Meta puede llegar antes de que termine el envío.
    await marcarEnviado(p.slice(0, 1900));
    if (i > 0 && "id" in destino) {
      // Entre un mensaje y otro, «escribiendo…» y una pausa corta, como cuando una persona escribe.
      await graph("me/messages", { recipient: JSON.stringify(destino), sender_action: "typing_on", access_token: c.page_token }, "POST").catch(() => {});
      await new Promise((r) => setTimeout(r, Math.min(2500, 700 + p.length * 18)));
    }
    const r = await graph<{ recipient_id?: string }>("me/messages", { recipient: JSON.stringify(recipient), messaging_type: "RESPONSE", message: JSON.stringify({ text: p.slice(0, 1900) }), access_token: c.page_token }, "POST");
    quien ??= r.recipient_id ?? null;
  }
  return quien;
}

/** Texto sin tildes y en mayúsculas, para reconocer la palabra de una campaña. */
const normal = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
async function campanaDe(c: Cuenta, texto: string): Promise<Campana | null> {
  const { data } = await servidor().rpc("mk_campanas_activas", { p_secreto: SECRETO(), p_negocio: c.negocio_id });
  const t = ` ${normal(texto).replace(/[^A-Z0-9Ñ]+/g, " ")} `;
  return ((data ?? []) as Campana[]).find((k) => t.includes(` ${normal(k.palabra)} `)) ?? null;
}
const PREGUNTA: Record<Meta, string> = {
  demo: "¿Te gustaría verlo funcionando? Te agendo una demostración gratis: dime qué día y a qué hora te queda bien 🗓️",
  whatsapp: "¿Me dejas tu WhatsApp para que un asesor te escriba con los precios para tu negocio? 📲",
  propuesta: "¿Me dices el nombre de tu negocio y tu WhatsApp? Te preparo una propuesta a tu medida 📄",
};
/** El mensaje de una campaña: saludo, video, presentación y el paso siguiente según su meta. */
/** Quien pide el material de una campaña («Comenta FACTPOS») ya es un prospecto tibio de ese sistema. */
async function prospectoDeCampana(k: Campana, d: { origen: string; usuario?: string | null; nombre?: string | null; publicacion?: string; texto: string; prospecto?: string | null }) {
  const SIS: Record<string, string> = { factpos: "FactPOS", facthome: "FactHome", fumipos: "FactServi", prezcio: "Prezcio" };
  const { data } = await servidor().rpc("agente_prospecto", { p_secreto: SECRETO(), p_id: d.prospecto ?? null, p_datos: {
    nombre: d.nombre ?? "", producto: k.sistema ? SIS[k.sistema] : undefined, interes: `Pidió el material de la campaña ${k.palabra}: «${d.texto.slice(0, 200)}»`,
    origen: d.origen, canal_usuario: d.usuario ?? undefined, publicacion_red: d.publicacion, campana: k.palabra, temperatura: "tibio",
    ...(d.origen === "whatsapp" && d.usuario && /^\d{8,15}$/.test(d.usuario) ? { telefono: d.usuario } : {}),
    proximo_contacto: proximoContacto("tibio").toISOString(), pagina: `Campaña ${k.palabra}`,
  } }).then((r) => r, () => ({ data: null }));
  return (data as string | null) ?? null;
}

/** La campaña manda material propio: el de un sistema o, si no tiene sistema, lo que diga su nota (ej. la guía del e-CF). */
const conMaterial = (k: Campana | null | undefined): boolean => !!(k && (k.sistema || k.nota?.trim()));
function textoCampana(k: Campana, nombre?: string | null) {
  const s = SISTEMAS.find((x) => x.id === k.sistema);
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Santo_Domingo", hour: "numeric", hour12: false }).format(new Date())) % 24;
  const hola = `¡${h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"}${nombre ? `, ${nombre.split(" ")[0]}` : ""}! 😊`;
  if (!s && k.nota?.trim()) return `${hola} ${k.nota.trim()}\n\n${PREGUNTA[k.meta]}`;
  if (!s) return `${hola} ¿Sobre cuál de nuestros sistemas quieres información: FactPOS (punto de venta), FactServi (empresas de servicios) o Prezcio (verificadores de precios)?`;
  return `${hola} Aquí tienes lo que pediste de ${s.nombre}:\n🎬 Video (1 minuto): ${s.video}\n📄 Presentación: ${s.presentacion}\n🎁 Pruébalo gratis ${s.dias} días.${k.nota ? `\n${k.nota}` : ""}\n\n${PREGUNTA[k.meta]}`;
}

async function nombreDe(c: Cuenta, id: string, ig: boolean) {
  try {
    const r = await graph<{ first_name?: string; name?: string; username?: string }>(id, { fields: ig ? "name,username" : "first_name", access_token: c.page_token });
    return r.first_name || r.name || r.username || null;
  } catch { return null; }
}

/** Un mensaje directo (Messenger o Instagram): Valeria responde con la memoria de la conversación. */
async function mensaje(c: Cuenta, ig: boolean, ev: { sender: { id: string }; recipient: { id: string }; message?: { text?: string; is_echo?: boolean; app_id?: number; mid?: string; attachments?: { type?: string }[] } }) {
  const canal = ig ? "instagram" : "messenger";
  const m = ev.message;
  if (!m) return;
  if (m.is_echo) {
    // Si alguien del equipo escribió a mano desde la bandeja, Valeria se calla 12 horas en esa conversación.
    // Messenger marca los mensajes de la app con app_id; Instagram no, así que se compara con lo que Valeria envió.
    const nuestra = String(m.app_id ?? "") === String(process.env.META_APP_ID ?? "") || (!!m.text && (await fueValeria(m.text)));
    if (!nuestra) {
      await guardar(c, canal, ev.recipient.id, { pausa_hasta: new Date(Date.now() + 12 * 3600_000).toISOString() });
      await anotar(canal, "pausa", "respondió una persona del equipo: Valeria se calla 12 horas en esa conversación");
    }
    return;
  }
  // Nos mencionaron en una historia de Instagram: Valeria da las gracias por mensaje (una vez al día por persona).
  if (ig && m.attachments?.some((a) => a.type === "story_mention")) {
    if (!c.responder) return;
    const previa = await leer(canal, ev.sender.id);
    const hoy = new Date().toISOString().slice(0, 10);
    if (previa?.mencion_al === hoy) return;
    const nombre = previa?.nombre ?? (await nombreDe(c, ev.sender.id, ig));
    const t = `¡Gracias por mencionarnos en tu historia${nombre ? `, ${nombre.split(" ")[0]}` : ""}! 🙌 Nos alegra mucho. Si alguna vez necesitas algo de Onetech, aquí estoy para ayudarte. — Valeria`;
    await enviar(c, { id: ev.sender.id }, t);
    await guardar(c, canal, ev.sender.id, { nombre, mencion_al: hoy, mensajes: [...(previa?.mensajes ?? []), { rol: "agente", texto: t }].slice(-30) });
    await anotar(canal, "mencion", "le dio las gracias a quien nos mencionó en su historia");
    return;
  }
  if (!m.text || !c.responder) { if (!c.responder) await anotar(canal, "ignorado", "Valeria está apagada"); return; }
  const usuario = ev.sender.id;
  const previa = await leer(canal, usuario);
  if (previa?.pausa_hasta && new Date(previa.pausa_hasta) > new Date()) {
    await guardar(c, canal, usuario, { mensajes: [...(previa.mensajes ?? []), { rol: "usuario", texto: m.text }].slice(-30) });
    return;
  }
  // «Visto» y «escribiendo…» al instante, como una persona, mientras Valeria piensa la respuesta.
  for (const accion of ["mark_seen", "typing_on"]) graph("me/messages", { recipient: JSON.stringify({ id: usuario }), sender_action: accion, access_token: c.page_token }, "POST").catch(() => {});
  const nombre = previa?.nombre ?? (await nombreDe(c, usuario, ig));
  // Si pasaron más de 12 horas, es una conversación nueva: Valeria vuelve a saludar y presentarse (el historial se guarda igual).
  const nueva = !previa?.actualizado || Date.now() - new Date(previa.actualizado).getTime() > 12 * 3600_000;
  const historial = nueva ? [] : (previa?.mensajes ?? []);
  const mensajes: Mensaje[] = [...historial, { rol: "usuario" as const, texto: m.text.slice(0, 1500) }].slice(-16);
  // Un mensaje corto con la palabra de una campaña (ej. «FACTPOS») recibe el material directo.
  const k = m.text.trim().split(/\s+/).length <= 4 ? await campanaDe(c, m.text) : null;
  if (k && conMaterial(k)) {
    const t = textoCampana(k, nombre);
    await enviar(c, { id: usuario }, t);
    await servidor().rpc("mk_campana_uso", { p_secreto: SECRETO(), p_id: k.id });
    const pr = await prospectoDeCampana(k, { origen: canal, usuario, nombre, texto: m.text, prospecto: previa?.prospecto });
    await guardar(c, canal, usuario, { nombre, meta: k.meta, campana: k.id, prospecto: pr ?? previa?.prospecto ?? "", mensajes: [...(nueva ? previa?.mensajes ?? [] : []), ...mensajes, { rol: "agente", texto: t }].slice(-30) });
    return;
  }
  const meta = k?.meta ?? previa?.meta ?? "demo";
  const r = await conversar({ mensajes, prospecto: previa?.prospecto ?? null, canal, nombre: nombre ?? undefined, pagina: ig ? "Instagram (DM)" : "Messenger", meta, usuario });
  await enviar(c, { id: usuario }, r.texto);
  await guardar(c, canal, usuario, { nombre, meta, campana: k?.id ?? "", mensajes: [...(nueva ? previa?.mensajes ?? [] : []), ...mensajes, { rol: "agente", texto: r.texto }].slice(-30), prospecto: r.prospecto ?? "" });
}

const Clase = z.object({
  tipo: z.enum(["interes", "pregunta", "elogio", "queja", "spam", "otro"]).describe("interes = quiere precio, info, comprar o ser contactado; pregunta = duda concreta; elogio = felicitación o comentario positivo; queja = molestia o problema; spam = publicidad o sin sentido; otro = etiquetas a amigos, emojis sueltos, etc."),
  publica: z.string().describe("Respuesta pública corta (máx. 20 palabras), cálida y en español dominicano, firmada como nadie. Para interes/pregunta: di que le escribiste por privado. Para elogio: agradece."),
});

/** Un comentario nuevo: agradece en público y, si hay interés, Valeria le escribe por privado. */
async function comentario(c: Cuenta, ig: boolean, v: { id: string; texto: string; deId: string; deNombre?: string; publicacion?: string }) {
  if (!c.responder || !c.responder_comentarios || !v.texto?.trim()) return;
  if (v.deId === c.page_id || v.deId === c.ig_id) return; // comentarios propios
  const canal = ig ? "comentario-instagram" : "comentario-facebook";
  if (await leer(canal, v.id)) return; // ya atendido (Meta puede repetir avisos)
  await guardar(c, canal, v.id, { nombre: v.deNombre ?? null, mensajes: [{ rol: "usuario", texto: v.texto.slice(0, 1500) }] });
  const responderPublico = async (t: string) => graph(ig ? `${v.id}/replies` : `${v.id}/comments`, { message: t.slice(0, 300), access_token: c.page_token }, "POST").catch(() => {});
  const canalDm = ig ? "instagram" : "messenger";
  const nombre1 = v.deNombre?.split(" ")[0];
  // «Comenta FACTPOS»: el material llega por privado y la conversación sigue en el DM con su meta.
  const camp = await campanaDe(c, v.texto);
  if (camp && conMaterial(camp)) {
    const t = textoCampana(camp, v.deNombre);
    const quien = await enviar(c, { comment_id: v.id }, t).catch(() => null);
    const publicas = [`¡Listo${nombre1 ? `, ${nombre1}` : ""}! Te lo envié por mensaje 📩`, `¡Enviado${nombre1 ? `, ${nombre1}` : ""}! Revisa tus mensajes 📲`, `¡Hecho! Te escribí por privado${nombre1 ? `, ${nombre1}` : ""} 🙌`];
    await responderPublico(publicas[Math.floor(Math.random() * publicas.length)]);
    await servidor().rpc("mk_campana_uso", { p_secreto: SECRETO(), p_id: camp.id });
    const pr = await prospectoDeCampana(camp, { origen: canal, usuario: v.deId, nombre: v.deNombre, publicacion: v.publicacion, texto: v.texto });
    const hist: Mensaje[] = [{ rol: "usuario", texto: `(Comentó «${v.texto.slice(0, 300)}» en una publicación)` }, { rol: "agente", texto: t }];
    await guardar(c, canal, v.id, { mensajes: hist, meta: camp.meta, campana: camp.id, prospecto: pr ?? "" });
    if (quien) await guardar(c, canalDm, quien, { nombre: v.deNombre ?? null, mensajes: hist, meta: camp.meta, campana: camp.id, prospecto: pr ?? "" });
    return;
  }
  const { output: k } = await conRespaldo((model) => generateText({
    model, output: Output.object({ schema: Clase }), providerOptions: conUso("comentarios", { groq: { structuredOutputs: true } }),
    system: `Eres ${NOMBRE_AGENTE}, de ${c.nombre}. Clasificas comentarios de Facebook e Instagram y escribes la respuesta pública. Nunca das precios en público.`,
    prompt: `Comentario de ${v.deNombre ?? "un usuario"}: «${v.texto.slice(0, 800)}»`,
  }));
  if (k.tipo === "interes" || k.tipo === "pregunta" || camp) {
    const meta = camp?.meta ?? "demo";
    const mensajes: Mensaje[] = [{ rol: "usuario", texto: v.texto.slice(0, 1500) }];
    const r = await conversar({ mensajes, canal: canal as "comentario-facebook", nombre: v.deNombre, origen: `un comentario en la publicación ${v.publicacion ?? ""}`.trim(), pagina: ig ? "Instagram (comentario)" : "Facebook (comentario)", meta, usuario: v.deId, publicacion: v.publicacion });
    const quien = await enviar(c, { comment_id: v.id }, r.texto).catch(() => null);
    await responderPublico(k.publica);
    if (camp) await servidor().rpc("mk_campana_uso", { p_secreto: SECRETO(), p_id: camp.id });
    const hist: Mensaje[] = [{ rol: "usuario", texto: `(Comentó en una publicación) ${v.texto.slice(0, 1200)}` }, { rol: "agente", texto: r.texto }];
    await guardar(c, canal, v.id, { mensajes: [...mensajes, { rol: "agente", texto: r.texto }], prospecto: r.prospecto ?? "", meta });
    // La respuesta privada abre un DM: se guarda para que, si contesta, Valeria siga la misma conversación.
    if (quien) await guardar(c, canalDm, quien, { nombre: v.deNombre ?? null, mensajes: hist, meta, prospecto: r.prospecto ?? "" });
  } else if (k.tipo === "elogio") {
    await responderPublico(k.publica);
  } else if (k.tipo === "queja") {
    await avisarVentas(`⚠️ Comentario negativo en ${ig ? "Instagram" : "Facebook"}`, `<p><b>${esc(v.deNombre ?? "Alguien")}</b> comentó:</p><blockquote>${esc(v.texto)}</blockquote><p>${NOMBRE_AGENTE} no respondió: mejor que lo atienda una persona.</p>`);
  }
}

type Cambio = { field: string; value: Record<string, unknown> & { from?: { id: string; name?: string; username?: string } } };
type Entrada = { id: string; messaging?: Parameters<typeof mensaje>[2][]; changes?: Cambio[] };

/** Procesa un aviso de Meta (página de Facebook o cuenta de Instagram). */
export async function procesarAviso(cuerpo: { object?: string; entry?: Entrada[] }) {
  if (cuerpo.object === "whatsapp_business_account") {
    for (const e of cuerpo.entry ?? []) for (const ch of e.changes ?? []) {
      if (ch.field !== "messages") continue;
      const v = ch.value as unknown as WaValor;
      // Usuarios con nombre de usuario de WhatsApp (o sin teléfono disponible): Meta manda solo su BSUID (from_user_id / user_id).
      for (const m of v.messages ?? []) if (!m.from && m.from_user_id) m.from = m.from_user_id;
      for (const x of v.contacts ?? []) if (!x.wa_id && x.user_id) x.wa_id = x.user_id;
      if (v.messages?.length) await anotar("whatsapp", "mensaje", process.env.WHATSAPP_TOKEN ? `número ${v.metadata?.phone_number_id}` : "falta WHATSAPP_TOKEN en Vercel");
      await registrarCampanas(v).catch((x) => anotar("whatsapp", "error campañas", (x as Error).message));
      await procesarWhatsApp(v).catch((x) => anotar("whatsapp", "error", (x as Error).message));
    }
    return;
  }
  const ig = cuerpo.object === "instagram";
  for (const e of cuerpo.entry ?? []) {
    const c = await cuenta(e.id);
    const tipos = [...(e.messaging ?? []).map((m) => (m.message?.is_echo ? "eco" : m.message ? "mensaje" : "otro")), ...(e.changes ?? []).map((ch) => `${ch.field}:${String(ch.value?.item ?? ch.value?.verb ?? "")}`)].join(",");
    await anotar(cuerpo.object ?? "?", tipos || "vacío", c ? `cuenta ${e.id}` : `sin cuenta conectada para ${e.id}`);
    if (!c) continue;
    for (const ev of e.messaging ?? []) await mensaje(c, ig, ev).catch((x) => anotar(cuerpo.object ?? "?", "error mensaje", (x as Error).message));
    for (const ch of e.changes ?? []) {
      const v = ch.value;
      try {
        if (!ig && ch.field === "feed" && v.item === "comment" && v.verb === "add")
          await comentario(c, false, { id: String(v.comment_id), texto: String(v.message ?? ""), deId: String(v.from?.id ?? ""), deNombre: v.from?.name, publicacion: String(v.post_id ?? "") });
        if (ig && ch.field === "comments")
          await comentario(c, true, { id: String(v.id), texto: String(v.text ?? ""), deId: String(v.from?.id ?? ""), deNombre: v.from?.username, publicacion: String((v.media as { id?: string } | undefined)?.id ?? "") });
      } catch (x) { await anotar(cuerpo.object ?? "?", "error comentario", (x as Error).message); }
    }
  }
}

// ───────────── WhatsApp (API de WhatsApp Business de Meta) ─────────────
// Se activa sola cuando existen WHATSAPP_TOKEN (token permanente de un usuario del sistema) en Vercel
// y la app está suscrita a la cuenta de WhatsApp Business (campo «messages»).
type WaValor = { metadata?: { phone_number_id?: string }; contacts?: { wa_id?: string; user_id?: string; profile?: { name?: string } }[]; messages?: { from: string; from_user_id?: string; referral?: { source_type?: string; source_id?: string; headline?: string }; id: string; type: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }[];
  statuses?: { id: string; status: string; errors?: { title?: string; message?: string }[] }[] };

/** «No recibir más» (botón de las plantillas) o palabras de baja: la persona deja de recibir campañas. */
const esBaja = (t: string) => /^(no recibir m[aá]s|baja|stop|parar|cancelar suscripci[oó]n)[.!]?$/i.test(t.trim());
const ESTADO_WA: Record<string, string> = { sent: "enviado", delivered: "entregado", read: "leido", failed: "fallido" };

/** Campañas de WhatsApp: guarda el estado de cada mensaje enviado, marca quién respondió y procesa las bajas. */
async function registrarCampanas(v: WaValor) {
  for (const st of v.statuses ?? []) {
    const estado = ESTADO_WA[st.status];
    if (estado) await servidor().rpc("mk_wa_estado", { p_secreto: SECRETO(), p_wamid: st.id, p_estado: estado, p_error: st.errors?.[0]?.message ?? st.errors?.[0]?.title ?? null });
  }
  for (const m of v.messages ?? []) {
    const texto = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? "";
    const baja = esBaja(texto);
    await servidor().rpc("mk_wa_mensaje", { p_secreto: SECRETO(), p_telefono: m.from, p_baja: baja });
    if (baja && process.env.WHATSAPP_TOKEN && v.metadata?.phone_number_id)
      await waEnviar(v.metadata.phone_number_id, m.from, "Listo ✅ No te enviaremos más promociones por aquí. Si necesitas algo, escríbenos cuando quieras.").catch(() => {});
  }
}

/** Teléfono → «to»; BSUID (ej. «DO.1234…», usuarios sin teléfono visible) → «recipient». */
const esBsuid = (id: string) => /^[A-Z]{2}\./.test(id);
const destinoWa = (id: string) => (esBsuid(id) ? { recipient: id } : { to: id });

export async function waEnviar(telefonoId: string, para: string, texto: string, partir = true) {
  const partes = partir ? texto.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).slice(0, 3) : [texto.trim()];
  for (const p of partes) {
    const r = await fetch(`https://graph.facebook.com/v23.0/${telefonoId}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", ...destinoWa(para), type: "text", text: { body: p.slice(0, 4000), preview_url: true } }),
    });
    if (!r.ok) throw new Error(`WhatsApp ${r.status}: ${(await r.text()).slice(0, 200)}`);
  }
}

export async function procesarWhatsApp(v: WaValor) {
  if (!process.env.WHATSAPP_TOKEN || !v.metadata?.phone_number_id) return;
  const { data } = await servidor().rpc("mk_wa_config", { p_secreto: SECRETO() });
  const n = (data as { negocio_id: string; nombre: string; responder: boolean; responder_whatsapp: boolean }[] | null)?.[0];
  if (!n) return;
  // Con Valeria apagada en WhatsApp, el mensaje se guarda y avisa al equipo, que contesta desde la app.
  const valeriaContesta = n.responder && n.responder_whatsapp;
  const c = { negocio_id: n.negocio_id, nombre: n.nombre } as Cuenta;
  for (const m of v.messages ?? []) {
    const texto = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title;
    // Marca como leído (las palomitas azules) aunque no sea texto.
    fetch(`https://graph.facebook.com/v23.0/${v.metadata.phone_number_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ messaging_product: "whatsapp", status: "read", message_id: m.id }) }).catch(() => {});
    if (!texto) {
      if (valeriaContesta) await waEnviar(v.metadata.phone_number_id, m.from, "¡Gracias! Por ahora leo solo mensajes de texto: ¿me lo escribes, por favor? 😊").catch(() => {});
      else await avisarEquipo("💬 WhatsApp", `Llegó un ${m.type === "audio" ? "audio" : m.type === "image" ? "foto" : "mensaje"} (ábrelo en Meta: la app muestra solo texto).`);
      continue;
    }
    if (esBaja(texto)) continue; // ya se confirmó la baja en registrarCampanas
    const nombre = v.contacts?.find((x) => x.wa_id === m.from)?.profile?.name ?? null;
    const previa = await leer("whatsapp", m.from);
    const enPausa = !!previa?.pausa_hasta && new Date(previa.pausa_hasta) > new Date();
    const quien = nombre ?? (/^\d{8,15}$/.test(m.from) ? `+${m.from}` : "Cliente");
    if (!valeriaContesta || enPausa) {
      await guardar(c, "whatsapp", m.from, { ...(nombre ? { nombre } : {}), mensajes: [...(previa?.mensajes ?? []), { rol: "usuario", texto }].slice(-30) });
      await avisarEquipo(`💬 ${quien} · WhatsApp`, texto);
      continue;
    }
    // Valeria contesta, pero el equipo se entera de cada mensaje (el chat nuevo se marca distinto).
    const chatNuevo = !previa?.actualizado || Date.now() - new Date(previa.actualizado).getTime() > 12 * 3600_000;
    await avisarEquipo(`${chatNuevo ? "🟢 Nuevo chat" : "💬"} · ${quien}`, `${texto}\n(Valeria contesta)`);
    const nueva = !previa?.actualizado || Date.now() - new Date(previa.actualizado).getTime() > 12 * 3600_000;
    const mensajes: Mensaje[] = [...(nueva ? [] : previa?.mensajes ?? []), { rol: "usuario" as const, texto: texto.slice(0, 1500) }].slice(-16);
    const k = texto.trim().split(/\s+/).length <= 4 ? await campanaDe({ ...c } as Cuenta, texto) : null;
    const meta = k?.meta ?? previa?.meta ?? "demo";
    const r = conMaterial(k) ? null : await conversar({ mensajes, prospecto: previa?.prospecto ?? null, canal: "whatsapp", nombre: nombre ?? undefined, pagina: m.referral?.source_type === "ad" ? `Anuncio de WhatsApp${m.referral.headline ? ` · ${m.referral.headline.slice(0, 60)}` : ""}` : "WhatsApp", meta, usuario: m.from });
    const respuesta = r ? r.texto : textoCampana(k!, nombre);
    await waEnviar(v.metadata.phone_number_id, m.from, respuesta);
    if (k) await servidor().rpc("mk_campana_uso", { p_secreto: SECRETO(), p_id: k.id });
    const pr = r ? r.prospecto : await prospectoDeCampana(k!, { origen: "whatsapp", usuario: m.from, nombre, texto, prospecto: previa?.prospecto });
    await guardar(c, "whatsapp", m.from, { nombre, meta, campana: k?.id ?? "", prospecto: pr ?? previa?.prospecto ?? "", mensajes: [...(nueva ? previa?.mensajes ?? [] : []), ...mensajes, { rol: "agente", texto: respuesta }].slice(-30) });
  }
}

// ───────────── Seguimiento: un solo mensaje, unas 20 horas después, si la persona no contestó ─────────────
const SEGUIR: Record<Meta, string[]> = {
  demo: [
    "¡Hola{n}! 😊 ¿Pudiste ver el video{p}? Si quieres, te lo muestro funcionando en una demostración gratis de 20 minutos. ¿Qué día te queda bien?",
    "¡Hola{n}! Te escribo para saber si te quedó alguna duda{p}. Te puedo agendar una demo gratis cuando te quede cómodo 🗓️",
  ],
  whatsapp: [
    "¡Hola{n}! 😊 ¿Te gustaría que un asesor te escriba por WhatsApp con los precios para tu negocio? Solo déjame tu número.",
    "¡Hola{n}! ¿Seguimos? Si me compartes tu WhatsApp, un asesor te escribe hoy mismo con una propuesta 📲",
  ],
  propuesta: [
    "¡Hola{n}! 😊 ¿Te preparo la propuesta{p}? Solo necesito el nombre de tu negocio y tu WhatsApp.",
    "¡Hola{n}! Quedé pendiente de tu propuesta{p}. ¿Me dices el nombre del negocio para prepararla? 📄",
  ],
};
const PRODUCTO: Record<string, string> = { FACTPOS: " de FactPOS", FUMIPOS: " de FactServi", PREZCIO: " de Prezcio" };

export async function procesarSeguimientos() {
  const h = (new Date().getUTCHours() + 20) % 24;
  if (h < 8 || h >= 20) return 0; // no se escribe de noche
  const { data, error } = await servidor().rpc("mk_seguimientos", { p_secreto: SECRETO() });
  if (error) throw new Error(error.message);
  let n = 0;
  for (const s of (data ?? []) as { id: string; canal: string; usuario: string; nombre: string | null; meta: Meta | null; campana: string | null; page_token: string | null }[]) {
    const opciones = SEGUIR[s.meta ?? "demo"];
    const texto = opciones[Math.floor(Math.random() * opciones.length)]
      .replace("{n}", s.nombre ? `, ${s.nombre.split(" ")[0]}` : "").replace("{p}", PRODUCTO[s.campana ?? ""] ?? "");
    try {
      if (s.canal === "whatsapp") {
        if (!process.env.WHATSAPP_TOKEN || !process.env.WHATSAPP_PHONE_ID) continue;
        await waEnviar(process.env.WHATSAPP_PHONE_ID, s.usuario, texto);
      } else {
        if (!s.page_token) continue;
        await enviar({ page_token: s.page_token } as Cuenta, { id: s.usuario }, texto);
      }
      await servidor().rpc("mk_seguimiento_marcar", { p_secreto: SECRETO(), p_id: s.id, p_texto: texto });
      n++;
    } catch (e) {
      // Si Meta ya no deja escribir (pasaron las 24 h o la persona bloqueó), se marca para no reintentar.
      await servidor().rpc("mk_seguimiento_marcar", { p_secreto: SECRETO(), p_id: s.id, p_texto: "" });
      await anotar(s.canal, "error seguimiento", (e as Error).message);
    }
  }
  return n;
}
