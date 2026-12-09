import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Campañas oficiales de WhatsApp: plantillas de marketing aprobadas por Meta, enviadas desde cualquiera de los números
 * conectados (mk_wa_numeros) a contactos con permiso (mk_wa_contactos). Usa WHATSAPP_TOKEN: token permanente de un
 * usuario del sistema con los permisos whatsapp_business_messaging y whatsapp_business_management.
 */
const WA = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;
/** Precio de Meta por mensaje de marketing entregado en República Dominicana («Rest of Latin America», oct. 2026). */
export const PRECIO_MARKETING_RD = 0.0851;
/** Cuántos mensajes manda cada llamada (para no pasar el tiempo máximo de la función); «Continuar» manda el resto. */
const LOTE = 200;

export function faltaToken() {
  return process.env.WHATSAPP_TOKEN ? null
    : "Falta WHATSAPP_TOKEN en Vercel: el token permanente de un usuario del sistema de Meta con los permisos whatsapp_business_messaging y whatsapp_business_management.";
}

async function wa<T>(ruta: string, cuerpo?: object): Promise<T> {
  const r = await fetch(`${WA}/${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, ...(cuerpo ? { "Content-Type": "application/json" } : {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((d as { error?: { message?: string } }).error?.message ?? `WhatsApp ${r.status}`);
  return d as T;
}

export type Plantilla = { nombre: string; idioma: string; categoria: string; encabezado: string | null; cuerpo: string; variables: number };

/** Plantillas aprobadas de una cuenta de WhatsApp Business. */
export async function plantillas(waba: string): Promise<Plantilla[]> {
  type C = { type: string; format?: string; text?: string };
  const r = await wa<{ data: { name: string; language: string; status: string; category: string; components: C[] }[] }>(
    `${waba}/message_templates?fields=name,language,status,category,components&limit=200`);
  return r.data.filter((p) => p.status === "APPROVED").map((p) => {
    const cuerpo = p.components.find((c) => c.type === "BODY")?.text ?? "";
    return { nombre: p.name, idioma: p.language, categoria: p.category, encabezado: p.components.find((c) => c.type === "HEADER")?.format ?? null,
      cuerpo, variables: new Set(cuerpo.match(/\{\{\d+\}\}/g) ?? []).size };
  });
}

/** Números de una cuenta de WhatsApp Business, para elegir cuál agregar. */
export async function numerosDeWaba(waba: string) {
  const r = await wa<{ data: { id: string; display_phone_number: string; verified_name: string; quality_rating?: string; status?: string; name_status?: string }[] }>(
    `${waba}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,status,name_status`);
  return r.data.map((n) => ({ id: n.id, telefono: n.display_phone_number.replace(/\D/g, ""), nombre: n.verified_name, calidad: n.quality_rating ?? null,
    estado: n.status ?? null, nombreAprobado: n.name_status ?? null }));
}

/** Activa en la Cloud API un número recién agregado: lo registra con el PIN de verificación en dos pasos (6 dígitos). */
export async function registrarNumero(phoneNumberId: string, pin: string) {
  if (!/^\d{6}$/.test(pin)) throw new Error("El PIN debe tener 6 dígitos.");
  await wa(`${phoneNumberId}/register`, { messaging_product: "whatsapp", pin });
}

/** Suscribe la app de Onetech a la cuenta de WhatsApp Business para recibir los avisos (mensajes y estados). */
export async function suscribirWaba(waba: string) {
  await wa(`${waba}/subscribed_apps`, {});
}

const inicioMes = () => {
  const d = new Date(); d.setUTCDate(1); d.setUTCHours(4, 0, 0, 0); // día 1 a la medianoche dominicana
  if (Date.now() < d.getTime()) d.setUTCMonth(d.getUTCMonth() - 1);
  return d.toISOString();
};

/** Freno de gasto: mensajes de marketing enviados este mes contra el límite del negocio. */
export async function cupoWhatsApp(sb: SupabaseClient, negocio: string) {
  const [{ data: n }, { count }] = await Promise.all([
    sb.from("mk_negocios").select("wa_mensajes_mes").eq("id", negocio).maybeSingle(),
    sb.from("mk_wa_envios").select("id, mk_wa_campanas!inner(negocio_id)", { count: "exact", head: true })
      .eq("mk_wa_campanas.negocio_id", negocio).in("estado", ["enviado", "entregado", "leido"]).gte("actualizado", inicioMes()),
  ]);
  const limite = (n as { wa_mensajes_mes?: number } | null)?.wa_mensajes_mes ?? 300;
  return { limite, usados: count ?? 0, quedan: Math.max(0, limite - (count ?? 0)) };
}

type Campana = { id: string; negocio_id: string; plantilla: string; idioma: string; imagen: string | null; etiqueta: string | null; estado: string;
  mk_wa_numeros: { phone_number_id: string; waba_id: string; activo: boolean } };

/** Manda el siguiente lote de una campaña: solo a contactos con permiso, sin baja y que aún no la recibieron. */
export async function enviarCampana(sb: SupabaseClient, campanaId: string) {
  const falta = faltaToken();
  if (falta) throw new Error(falta);
  const { data: c } = await sb.from("mk_wa_campanas").select("id, negocio_id, plantilla, idioma, imagen, etiqueta, estado, mk_wa_numeros(phone_number_id, waba_id, activo)").eq("id", campanaId).maybeSingle();
  const k = c as unknown as Campana | null;
  if (!k) throw new Error("Campaña no encontrada");
  if (k.estado !== "enviando") throw new Error("La campaña ya terminó o está detenida.");
  if (!k.mk_wa_numeros.activo) throw new Error("El número de esta campaña está desactivado.");
  const p = (await plantillas(k.mk_wa_numeros.waba_id)).find((x) => x.nombre === k.plantilla && x.idioma === k.idioma);
  if (!p) throw new Error(`La plantilla «${k.plantilla}» no está aprobada en la cuenta de este número.`);
  if (p.variables > 1) throw new Error(`La plantilla «${p.nombre}» usa ${p.variables} variables; por ahora solo se admite {{1}}, que se llena con el nombre del contacto.`);
  if (p.encabezado === "IMAGE" && !k.imagen) throw new Error("Esta plantilla lleva imagen: pon la dirección de la imagen en la campaña.");

  const cupo = await cupoWhatsApp(sb, k.negocio_id);
  if (cupo.quedan <= 0) throw new Error(`Llegaste al límite de ${cupo.limite} mensajes de WhatsApp de este mes. Súbelo en la sección WhatsApp › Freno.`);

  const { data: hechos } = await sb.from("mk_wa_envios").select("contacto_id").eq("campana_id", k.id);
  const ya = new Set((hechos ?? []).map((h) => h.contacto_id as string));
  let q = sb.from("mk_wa_contactos").select("id, telefono, nombre").eq("negocio_id", k.negocio_id).is("baja_en", null).order("creado").limit(5000);
  if (k.etiqueta) q = q.eq("etiqueta", k.etiqueta);
  const { data: contactos } = await q;
  const pendientes = (contactos ?? []).filter((x) => !ya.has(x.id as string));
  const lote = pendientes.slice(0, Math.min(LOTE, cupo.quedan));

  let enviados = 0, fallidos = 0;
  for (const x of lote) {
    const nombre = ((x.nombre as string | null) ?? "").trim().split(/\s+/)[0] || "amigo";
    const componentes = [
      ...(p.encabezado === "IMAGE" ? [{ type: "header", parameters: [{ type: "image", image: { link: k.imagen } }] }] : []),
      ...(p.variables ? [{ type: "body", parameters: [{ type: "text", text: nombre }] }] : []),
    ];
    try {
      const r = await wa<{ messages: { id: string }[] }>(`${k.mk_wa_numeros.phone_number_id}/messages`, {
        messaging_product: "whatsapp", to: x.telefono, type: "template",
        template: { name: p.nombre, language: { code: p.idioma }, components: componentes },
      });
      await sb.from("mk_wa_envios").insert({ campana_id: k.id, contacto_id: x.id, wamid: r.messages[0]?.id ?? null, estado: "enviado" });
      enviados++;
    } catch (e) {
      await sb.from("mk_wa_envios").insert({ campana_id: k.id, contacto_id: x.id, estado: "fallido", error: (e as Error).message.slice(0, 300) });
      fallidos++;
    }
  }
  const quedan = pendientes.length - lote.length;
  if (quedan === 0) await sb.from("mk_wa_campanas").update({ estado: "terminada" }).eq("id", k.id);
  return { enviados, fallidos, quedan, limiteAlcanzado: lote.length < Math.min(LOTE, pendientes.length) };
}

/** Teléfono en formato internacional sin signos; los dominicanos de 10 dígitos (809, 829, 849) reciben el 1 delante. */
export function normalizarTelefono(v: string): string | null {
  const d = v.replace(/\D/g, "");
  if (/^(809|829|849)\d{7}$/.test(d)) return `1${d}`;
  return /^\d{11,15}$/.test(d) ? d : null;
}
