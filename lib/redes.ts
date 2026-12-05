import { createHash, createHmac, timingSafeEqual } from "crypto";
import { generateText, Output } from "ai";
import { z } from "zod";
import { SECRETO, graph, modeloTexto, servidor } from "@/lib/marketing";
import { conversar, type Mensaje } from "@/lib/valeria";
import { avisarVentas } from "@/lib/agente";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";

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
type Conv = { mensajes: Mensaje[]; prospecto: string | null; pausa_hasta: string | null; nombre: string | null; actualizado?: string } | null;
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
async function enviar(c: Cuenta, destino: { id: string } | { comment_id: string }, texto: string) {
  const partes = texto.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  const envios = partes.length > 3 ? [...partes.slice(0, 2), partes.slice(2).join("\n\n")] : partes;
  for (const [i, p] of envios.entries()) {
    // La respuesta privada a un comentario solo admite un mensaje; los demás van a la conversación que se abre.
    const recipient = i > 0 && "comment_id" in destino ? null : destino;
    if (!recipient) break;
    // Se anota antes de enviar: el eco de Meta puede llegar antes de que termine el envío.
    await marcarEnviado(p.slice(0, 1900));
    await graph("me/messages", { recipient: JSON.stringify(recipient), messaging_type: "RESPONSE", message: JSON.stringify({ text: p.slice(0, 1900) }), access_token: c.page_token }, "POST");
  }
}

async function nombreDe(c: Cuenta, id: string, ig: boolean) {
  try {
    const r = await graph<{ first_name?: string; name?: string; username?: string }>(id, { fields: ig ? "name,username" : "first_name", access_token: c.page_token });
    return r.first_name || r.name || r.username || null;
  } catch { return null; }
}

/** Un mensaje directo (Messenger o Instagram): Valeria responde con la memoria de la conversación. */
async function mensaje(c: Cuenta, ig: boolean, ev: { sender: { id: string }; recipient: { id: string }; message?: { text?: string; is_echo?: boolean; app_id?: number; mid?: string } }) {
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
  if (!m.text || !c.responder) { if (!c.responder) await anotar(canal, "ignorado", "Valeria está apagada"); return; }
  const usuario = ev.sender.id;
  const previa = await leer(canal, usuario);
  if (previa?.pausa_hasta && new Date(previa.pausa_hasta) > new Date()) {
    await guardar(c, canal, usuario, { mensajes: [...(previa.mensajes ?? []), { rol: "usuario", texto: m.text }].slice(-30) });
    return;
  }
  const nombre = previa?.nombre ?? (await nombreDe(c, usuario, ig));
  // Si pasaron más de 12 horas, es una conversación nueva: Valeria vuelve a saludar y presentarse (el historial se guarda igual).
  const nueva = !previa?.actualizado || Date.now() - new Date(previa.actualizado).getTime() > 12 * 3600_000;
  const historial = nueva ? [] : (previa?.mensajes ?? []);
  const mensajes: Mensaje[] = [...historial, { rol: "usuario" as const, texto: m.text.slice(0, 1500) }].slice(-16);
  const r = await conversar({ mensajes, prospecto: previa?.prospecto ?? null, canal, nombre: nombre ?? undefined, pagina: ig ? "Instagram (DM)" : "Messenger" });
  await enviar(c, { id: usuario }, r.texto);
  await guardar(c, canal, usuario, { nombre, mensajes: [...(nueva ? previa?.mensajes ?? [] : []), ...mensajes, { rol: "agente", texto: r.texto }].slice(-30), prospecto: r.prospecto ?? "" });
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
  const { output: k } = await generateText({
    model: modeloTexto(), output: Output.object({ schema: Clase }), providerOptions: { groq: { structuredOutputs: true } },
    system: `Eres ${NOMBRE_AGENTE}, de ${c.nombre}. Clasificas comentarios de Facebook e Instagram y escribes la respuesta pública. Nunca das precios en público.`,
    prompt: `Comentario de ${v.deNombre ?? "un usuario"}: «${v.texto.slice(0, 800)}»`,
  });
  const responderPublico = async (t: string) => graph(ig ? `${v.id}/replies` : `${v.id}/comments`, { message: t.slice(0, 300), access_token: c.page_token }, "POST").catch(() => {});
  if (k.tipo === "interes" || k.tipo === "pregunta") {
    const mensajes: Mensaje[] = [{ rol: "usuario", texto: v.texto.slice(0, 1500) }];
    const r = await conversar({ mensajes, canal: canal as "comentario-facebook", nombre: v.deNombre, origen: `un comentario en la publicación ${v.publicacion ?? ""}`.trim(), pagina: ig ? "Instagram (comentario)" : "Facebook (comentario)" });
    await enviar(c, { comment_id: v.id }, r.texto).catch(() => {});
    await responderPublico(k.publica);
    await guardar(c, canal, v.id, { mensajes: [...mensajes, { rol: "agente", texto: r.texto }], prospecto: r.prospecto ?? "" });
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
