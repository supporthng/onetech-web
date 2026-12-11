import type { SupabaseClient } from "@supabase/supabase-js";
import { GRAPH, SECRETO, graph, servidor } from "@/lib/marketing";
import { avisarEquipo } from "@/lib/push";

/**
 * Promocionar publicaciones con la API de Marketing de Meta, con el token del usuario del sistema de Valeria
 * (META_ADS_TOKEN, con ads_management). Cada promoción es una campaña con un conjunto y un anuncio que usa la
 * publicación ya publicada en la página. Nunca se gasta sin que el dueño lo confirme: en la app o dejándola
 * programada para cuando la pieza se publique (promocion_auto).
 */
const token = () => {
  const t = process.env.META_ADS_TOKEN?.trim();
  if (!t) throw new Error("Falta META_ADS_TOKEN en Vercel (token del usuario del sistema con ads_management).");
  return t;
};
export const cuentaId = () => `act_${(process.env.META_AD_ACCOUNT_ID || "4083388711887386").replace(/^act_/, "")}`;

/** Página de pagos de la cuenta publicitaria en Meta (ahí se agrega la tarjeta; la API no lo permite). */
export const enlacePagos = () => `https://business.facebook.com/billing_hub/payment_settings/?asset_id=${cuentaId().replace(/^act_/, "")}`;

/** Tope de seguridad por promoción, en la moneda de la cuenta (además de lo que confirme el dueño). */
const TOPE_DIARIO: Record<string, number> = { DOP: 5000, USD: 100 };

export const ZONAS: Record<string, { nombre: string; geo: Record<string, unknown> }> = {
  rd: { nombre: "Todo República Dominicana", geo: { countries: ["DO"] } },
  santo_domingo: { nombre: "Gran Santo Domingo", geo: { custom_locations: [{ latitude: 18.4861, longitude: -69.9312, radius: 30, distance_unit: "kilometer" }] } },
  santiago: { nombre: "Santiago", geo: { custom_locations: [{ latitude: 19.4517, longitude: -70.697, radius: 25, distance_unit: "kilometer" }] } },
};

export const OBJETIVOS = {
  alcance: { nombre: "Que más gente la vea", objective: "OUTCOME_AWARENESS", optimization_goal: "REACH", destino: null },
  whatsapp: { nombre: "Mensajes por WhatsApp (chat con Valeria)", objective: "OUTCOME_ENGAGEMENT", optimization_goal: "CONVERSATIONS", destino: "WHATSAPP" },
  interaccion: { nombre: "Más interacción (comentarios, me gusta, mensajes)", objective: "OUTCOME_ENGAGEMENT", optimization_goal: "POST_ENGAGEMENT", destino: "ON_POST" },
} as const;

type Cuenta = { id: string; name: string; currency: string; account_status: number; disable_reason?: number; amount_spent?: string; funding_source_details?: { display_string?: string } };

/** Estado de la cuenta publicitaria: si el token sirve, la moneda y si tiene con qué pagar. */
export async function cuenta() {
  const c = await graph<Cuenta>(cuentaId(), { fields: "id,name,currency,account_status,disable_reason,amount_spent,funding_source_details", access_token: token() });
  const activa = c.account_status === 1;
  return {
    id: c.id, nombre: c.name, moneda: c.currency, activa, tope: TOPE_DIARIO[c.currency] ?? 100, pagos: enlacePagos(),
    pago: c.funding_source_details?.display_string ?? null,
    aviso: !activa ? "La cuenta publicitaria no está activa (revisa en el administrador de anuncios: puede estar en revisión o con un pago pendiente)." : !c.funding_source_details?.display_string ? "La cuenta no tiene método de pago: agrégalo en Meta Business › Cuentas publicitarias › Payment methods." : null,
  };
}

/** El id «página_publicación» que pide Meta para promocionar algo ya publicado. */
async function historiaDe(fb: string) {
  if (/^\d+_\d+$/.test(fb)) return fb;
  const r = await graph<{ page_story_id?: string; post_id?: string }>(fb, { fields: "page_story_id,post_id", access_token: token() }).catch(() => ({} as { page_story_id?: string; post_id?: string }));
  const id = r.page_story_id ?? r.post_id;
  if (!id) throw new Error("No encontré la publicación en Facebook para promocionarla.");
  return id;
}

export type Promover = { fb: string; igId?: string | null; nombre: string; objetivo: keyof typeof OBJETIVOS; zona: string; diario: number; dias: number;
  /** Para «Mensajes por WhatsApp»: el número de Onetech (solo dígitos), el texto y la imagen de la publicación. */
  whatsapp?: { telefono: string; texto: string; imagen: string } };

/** Crea campaña, conjunto, creativo y anuncio; si algo falla a medio camino, borra lo creado para no dejar basura ni gasto. */
export async function promover(p: Promover) {
  const c = await cuenta();
  if (!c.activa) throw new Error(c.aviso ?? "La cuenta publicitaria no está activa.");
  if (!(p.diario > 0) || p.diario > c.tope) throw new Error(`El presupuesto diario debe ser mayor que 0 y como máximo ${c.tope} ${c.moneda}.`);
  if (!(p.dias >= 1 && p.dias <= 30)) throw new Error("Entre 1 y 30 días.");
  const o = OBJETIVOS[p.objetivo];
  const zona = ZONAS[p.zona] ?? ZONAS.rd;
  const tk = token(), act = cuentaId();
  const historia = await historiaDe(p.fb);
  const nombre = `Valeria · ${p.nombre}`.slice(0, 180);
  const creados: string[] = [];
  try {
    const camp = await graph<{ id: string }>(`${act}/campaigns`, { name: nombre, objective: o.objective, status: "PAUSED", special_ad_categories: "[]", buying_type: "AUCTION", is_adset_budget_sharing_enabled: "false", access_token: tk }, "POST");
    creados.push(camp.id);
    const inicio = new Date(Date.now() + 5 * 60_000), fin = new Date(inicio.getTime() + p.dias * 86400_000);
    const targeting = { geo_locations: zona.geo, age_min: 25, targeting_automation: { advantage_audience: 1 } };
    const wa = p.objetivo === "whatsapp" ? p.whatsapp : undefined;
    if (p.objetivo === "whatsapp" && !wa) throw new Error("Falta el número de WhatsApp para el anuncio.");
    const pagina = historia.split("_")[0];
    const promocionado: Record<string, string> = wa ? { promoted_object: JSON.stringify({ page_id: pagina, whatsapp_phone_number: `+${wa.telefono}` }) } : {};
    const base = { name: nombre, campaign_id: camp.id, daily_budget: String(Math.round(p.diario * 100)), billing_event: "IMPRESSIONS", optimization_goal: o.optimization_goal,
      bid_strategy: "LOWEST_COST_WITHOUT_CAP", start_time: inicio.toISOString(), end_time: fin.toISOString(), status: "ACTIVE", access_token: tk, ...(o.destino ? { destination_type: o.destino } : {}), ...promocionado };
    // Facebook e Instagram si la cuenta de Instagram está conectada; si Meta no lo acepta, solo Facebook.
    const conIg = !!p.igId;
    const adset = await graph<{ id: string }>(`${act}/adsets`, { ...base, targeting: JSON.stringify({ ...targeting, publisher_platforms: conIg ? ["facebook", "instagram"] : ["facebook"] }) }, "POST")
      .catch((e) => { if (!conIg) throw e; return graph<{ id: string }>(`${act}/adsets`, { ...base, targeting: JSON.stringify({ ...targeting, publisher_platforms: ["facebook"] }) }, "POST"); });
    // WhatsApp: anuncio nuevo con el texto y la imagen de la publicación y el botón «Enviar mensaje» que abre el chat.
    const historiaWa = (ig: boolean) => ({
      object_story_spec: JSON.stringify({ page_id: pagina, ...(ig && p.igId ? { instagram_user_id: p.igId } : {}), link_data: {
        link: "https://api.whatsapp.com/send", message: wa!.texto.slice(0, 2000), picture: wa!.imagen,
        call_to_action: { type: "WHATSAPP_MESSAGE", value: { app_destination: "WHATSAPP" } },
      } }),
    });
    const creativo = wa
      ? await graph<{ id: string }>(`${act}/adcreatives`, { name: nombre, ...historiaWa(true), access_token: tk }, "POST")
        .catch(() => graph<{ id: string }>(`${act}/adcreatives`, { name: nombre, ...historiaWa(false), access_token: tk }, "POST"))
      : await graph<{ id: string }>(`${act}/adcreatives`, { name: nombre, object_story_id: historia, ...(p.igId ? { instagram_user_id: p.igId } : {}), access_token: tk }, "POST")
        .catch(() => graph<{ id: string }>(`${act}/adcreatives`, { name: nombre, object_story_id: historia, access_token: tk }, "POST"));
    const ad = await graph<{ id: string }>(`${act}/ads`, { name: nombre, adset_id: adset.id, creative: JSON.stringify({ creative_id: creativo.id }), status: "ACTIVE", access_token: tk }, "POST");
    await graph(camp.id, { status: "ACTIVE", access_token: tk }, "POST");
    return { campaign_id: camp.id, adset_id: adset.id, creative_id: creativo.id, ad_id: ad.id, moneda: c.moneda, inicio: inicio.toISOString(), fin: fin.toISOString() };
  } catch (e) {
    // La campaña se creó en pausa: se borra (con su conjunto y anuncio) para no dejar nada a medias.
    for (const id of creados) await fetch(`${GRAPH}/${id}?access_token=${encodeURIComponent(tk)}`, { method: "DELETE" }).catch(() => {});
    throw e;
  }
}

/** Pausar o reanudar una promoción (la campaña completa). */
export async function cambiarEstado(campaign: string, activa: boolean) {
  await graph(campaign, { status: activa ? "ACTIVE" : "PAUSED", access_token: token() }, "POST");
}

/** Cómo va: gasto, alcance, impresiones, interacciones y clics desde que empezó. */
export async function resultados(campaign: string) {
  const r = await graph<{ data: { spend?: string; reach?: string; impressions?: string; clicks?: string; actions?: { action_type: string; value: string }[] }[] }>(
    `${campaign}/insights`, { fields: "spend,reach,impressions,clicks,actions", date_preset: "maximum", access_token: token() });
  const d = r.data[0] ?? {};
  const accion = (t: string) => Number(d.actions?.find((a) => a.action_type === t)?.value ?? 0);
  return { gasto: Number(d.spend ?? 0), alcance: Number(d.reach ?? 0), impresiones: Number(d.impressions ?? 0), clics: Number(d.clicks ?? 0), interacciones: accion("post_engagement") || accion("page_engagement"),
    // Chats que empezaron por el anuncio (WhatsApp, Messenger o Instagram).
    conversaciones: accion("onsite_conversion.messaging_conversation_started_7d") };
}

type Opciones = { objetivo?: string; zona?: string; diario: number; dias: number };
type Pieza = { id: string; negocio_id: string; tema: string; texto: string | null; imagen: string | null; estado: string; resultado: { facebook?: string } | null };
type Resultado = { promocion: Record<string, unknown> } | { error: string; status: number };

/** Número de WhatsApp principal del negocio (por función con secreto: el cliente del servidor no lee la tabla). */
export async function numeroWhatsApp(negocio: string) {
  const { data } = await servidor().rpc("mk_wa_principal", { p_secreto: SECRETO(), p_negocio: negocio });
  return (data as { phone_number_id: string; telefono: string }[] | null)?.[0] ?? null;
}

/** Crea la promoción en Meta para una pieza ya publicada y la guarda con «guardar». */
async function promoverPieza(p: Pieza, igId: string | null, o: Opciones, guardar: (fila: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>): Promise<Resultado> {
  const fb = p.resultado?.facebook;
  if (p.estado !== "publicada" || !fb) return { error: "Solo se puede promocionar una publicación que ya salió en Facebook.", status: 400 };
  const objetivo = (o.objetivo && o.objetivo in OBJETIVOS ? o.objetivo : "interaccion") as keyof typeof OBJETIVOS;
  const zona = o.zona && ZONAS[o.zona] ? o.zona : "rd";
  let whatsapp: { telefono: string; texto: string; imagen: string } | undefined;
  if (objetivo === "whatsapp") {
    const n = await numeroWhatsApp(p.negocio_id);
    if (!n?.telefono) return { error: "Conecta primero un número de WhatsApp en la pestaña WhatsApp del portal.", status: 400 };
    if (!p.imagen) return { error: "Esa publicación no tiene imagen para el anuncio.", status: 400 };
    // Sin la línea de «escríbenos al…»: el botón del anuncio ya abre el chat.
    const texto = String(p.texto ?? p.tema).split("\n").filter((l) => !/whatsapp al|wa\.me|809-\d{3}-\d{4}/i.test(l)).join("\n").trim();
    whatsapp = { telefono: String(n.telefono).replace(/\D/g, ""), texto, imagen: String(p.imagen) };
  }
  const r = await promover({ fb, igId, nombre: p.tema, objetivo, zona, diario: o.diario, dias: o.dias, whatsapp });
  const { data, error } = await guardar({ negocio_id: p.negocio_id, publicacion_id: p.id, tema: p.tema, objetivo, zona, presupuesto_diario: o.diario, moneda: r.moneda, dias: o.dias,
    inicio: r.inicio, fin: r.fin, campaign_id: r.campaign_id, adset_id: r.adset_id, creative_id: r.creative_id, ad_id: r.ad_id });
  if (error) return { error: `La promoción quedó creada en Meta, pero no se guardó aquí: ${error.message}`, status: 500 };
  return { promocion: (data ?? {}) as Record<string, unknown> };
}

/** Desde la app (con la sesión del dueño): promociona una pieza ya publicada. */
export async function crearPromocion(sb: SupabaseClient, publicacion: string, o: Opciones): Promise<Resultado> {
  const { data: p } = await sb.from("mk_publicaciones").select("id,negocio_id,tema,texto,imagen,estado,resultado").eq("id", publicacion).maybeSingle();
  if (!p) return { error: "Publicación no encontrada", status: 404 };
  const { data: con } = await sb.from("mk_conexiones").select("ig_id").eq("negocio_id", p.negocio_id).maybeSingle();
  return promoverPieza(p as Pieza, con?.ig_id ?? null, o, async (fila) => {
    const { data, error } = await sb.from("mk_promociones").insert(fila).select().single();
    return { data, error };
  });
}

/** Cron: las piezas que ya salieron y tienen una promoción programada se promocionan ahora (una sola vez). */
export async function promocionesProgramadas() {
  const { data } = await servidor().rpc("mk_promo_pendientes", { p_secreto: SECRETO() });
  let n = 0;
  for (const x of (data ?? []) as (Pieza & { promocion_auto: Opciones; ig_id: string | null })[]) {
    const a = x.promocion_auto;
    let r: Resultado;
    try {
      r = await promoverPieza(x, x.ig_id, a, async (fila) => {
        const { data: id, error } = await servidor().rpc("mk_promo_guardar", { p_secreto: SECRETO(), p: fila });
        return { data: { id }, error };
      });
    } catch (e) { r = { error: (e as Error).message, status: 500 }; }
    const fin = "error" in r ? { ...a, error: r.error.slice(0, 300) } : { ...a, hecha: new Date().toISOString() };
    await servidor().rpc("mk_promo_marcar", { p_secreto: SECRETO(), p_id: x.id, p_valor: fin });
    await avisarEquipo("error" in r ? `⚠️ No se pudo promocionar «${x.tema}»` : `📣 Promoción activa: «${x.tema}»`,
      "error" in r ? r.error : `US$${a.diario}/día por ${a.dias} días · ${OBJETIVOS[(a.objetivo ?? "interaccion") as keyof typeof OBJETIVOS]?.nombre ?? ""}`, "/valeria?p=publicaciones");
    n++;
  }
  return n;
}
