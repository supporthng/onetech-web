import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac, createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateImage, type JSONValue } from "ai";
import { conUso } from "@/lib/gasto-ia";
import { SUPABASE_ANON, SUPABASE_URL, publico } from "@/lib/tienda";

export const SECRETO = () => (process.env.ONETECH_VENTAS_SECRETO ?? "").trim();
export const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;
export const MODELO_TEXTO = process.env.MK_MODELO_TEXTO || "anthropic/claude-sonnet-5.5";
/** Respaldo de los chats y tareas cortas cuando Groq no puede: más barato que el principal. La planificación y las piezas
 *  usan el principal (MODELO_TEXTO) por calidad. */
export const MODELO_RESPALDO = process.env.MK_MODELO_RESPALDO || "anthropic/claude-haiku-5.5";
export const MODELO_IMAGEN = process.env.MK_MODELO_IMAGEN || "bfl/flux-3.1-image";
/** IA gratis primero, Vercel AI Gateway (con saldo) solo como último recurso:
 *  · Groq (GROQ_API_KEY): rápido, ideal para chats; plan gratis con límite de tokens por minuto.
 *  · Gemini (GOOGLE_GENERATIVE_AI_API_KEY, de Google AI Studio): gratis con límites amplios; aguanta la planificación.
 *  · Gateway: se usa solo si los gratis fallan y MK_GATEWAY no es "0" (necesita saldo). */
const groqModelo = () => { const k = process.env.GROQ_API_KEY?.trim(); return k ? createGroq({ apiKey: k })(process.env.MK_MODELO_GROQ || "openai/gpt-oss-120b") : null; };
const geminiModelo = () => { const k = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim(); return k ? createGoogleGenerativeAI({ apiKey: k })(process.env.MK_MODELO_GEMINI || "gemini-3.5-flash-lite") : null; };
export const usarGateway = () => process.env.MK_GATEWAY !== "0";
type Modelo = NonNullable<ReturnType<typeof groqModelo>> | string;
/** Modelo gratis principal (Groq o Gemini); si no hay ninguno, el del Gateway. */
export function modeloTexto(): Modelo { return groqModelo() ?? geminiModelo() ?? MODELO_TEXTO; }
/** Orden para tareas largas (planificar la semana, piezas): Gemini, Groq y al final el Gateway. */
export function modelosLargos(respaldo: string = MODELO_TEXTO): Modelo[] {
  return [geminiModelo(), groqModelo(), usarGateway() ? respaldo : null].filter((m): m is Modelo => !!m);
}
const esperaGroq = (e: unknown) => Number(/try again in ([\d.]+)s/i.exec((e as Error)?.message ?? "")?.[1] ?? NaN);
/** Prueba Groq, luego Gemini (gratis) y, si los dos fallan, el respaldo del Gateway (con saldo).
 *  Así Valeria no se queda callada en medio de una conversación con un cliente. */
export async function conRespaldo<T>(llamar: (modelo: Modelo) => Promise<T>, respaldo: string = MODELO_RESPALDO): Promise<T> {
  const lista: Modelo[] = [];
  for (const m of [groqModelo(), geminiModelo()]) if (m) lista.push(m);
  if (usarGateway() || !lista.length) lista.push(respaldo);
  let ultimo: unknown;
  for (const [i, m] of lista.entries()) {
    try { return await llamar(m); }
    catch (e) {
      ultimo = e;
      // Límite de tokens por minuto de Groq: si pide esperar poco, se espera y se repite gratis.
      const espera = i === 0 ? esperaGroq(e) : NaN;
      if (espera > 0 && espera <= 8) {
        await new Promise((r) => setTimeout(r, espera * 1000 + 300));
        try { return await llamar(m); } catch (e2) { ultimo = e2; }
      }
      console.warn(`IA ${typeof m === "string" ? m : "gratis"} falló:`, ((ultimo as Error)?.message ?? "").slice(0, 200));
    }
  }
  throw ultimo;
}
/** Una foto con IA. Gratis con Cloudflare Workers AI (CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_AI_TOKEN, permiso «Workers AI»);
 *  si no está o falla, el modelo del Gateway (con saldo). */
export async function generarFoto(o: { prompt: string; aspectRatio?: `${number}:${number}`; size?: `${number}x${number}`; uso: Parameters<typeof conUso>[0]; modelo?: string; opciones?: Record<string, Record<string, JSONValue>> }): Promise<{ datos: Uint8Array; tipo: string }> {
  const cuenta = process.env.CLOUDFLARE_ACCOUNT_ID?.trim(), token = process.env.CLOUDFLARE_AI_TOKEN?.trim();
  let error: unknown;
  if (cuenta && token) {
    // FLUX.2 klein (rápido, pide multipart), luego FLUX schnell y Leonardo Lucid Origin. Cada intento dice su tiempo.
    const modelos = [process.env.MK_MODELO_CF || "@cf/black-forest-labs/flux-2-klein-4b", "@cf/black-forest-labs/flux-1-schnell", "@cf/leonardo/lucid-origin"];
    const [ancho, alto] = o.aspectRatio === "9:16" ? [768, 1344] : o.aspectRatio === "3:4" ? [896, 1152] : [1024, 1024];
    const fallos: string[] = [];
    for (const modelo of modelos) {
      const t0 = Date.now();
      try {
        const prompt = o.prompt.slice(0, 2000);
        let body: BodyInit, tipoCuerpo: Record<string, string> = { "Content-Type": "application/json" };
        if (modelo.includes("flux-2")) {
          const fd = new FormData(); fd.append("prompt", prompt); fd.append("width", String(ancho)); fd.append("height", String(alto));
          body = fd; tipoCuerpo = {};
        } else body = JSON.stringify(modelo.includes("flux-1") ? { prompt, steps: 4 } : { prompt, width: ancho, height: alto, steps: 25 });
        const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${cuenta}/ai/run/${modelo}`, {
          method: "POST", headers: { Authorization: `Bearer ${token}`, ...tipoCuerpo }, body, signal: AbortSignal.timeout(30_000),
        });
        if ((r.headers.get("content-type") ?? "").startsWith("image/")) return { datos: new Uint8Array(await r.arrayBuffer()), tipo: r.headers.get("content-type")! };
        const d = await r.json().catch(() => ({})) as { result?: { image?: string }; errors?: { message?: string }[] };
        if (!r.ok || !d.result?.image) throw new Error(d.errors?.[0]?.message ?? `respondió ${r.status}`);
        return { datos: new Uint8Array(Buffer.from(d.result.image, "base64")), tipo: "image/jpeg" };
      } catch (e) { fallos.push(`${modelo.split("/").pop()} (${Math.round((Date.now() - t0) / 1000)} s): ${(e as Error).message}`); }
    }
    error = new Error(fallos.join("; "));
    console.warn("Foto gratis (Cloudflare) falló:", fallos.join("; "));
  }
  const cf = !(cuenta && token) ? "Cloudflare: faltan CLOUDFLARE_ACCOUNT_ID o CLOUDFLARE_AI_TOKEN" : `Cloudflare: ${(error as Error)?.message ?? "error"}`;
  if (!usarGateway()) throw new Error(cf);
  // Si el Gateway también falla, el error dice primero lo que pasó con Cloudflare (la opción gratis).
  const r = await generateImage({ model: o.modelo ?? MODELO_IMAGEN, prompt: o.prompt, ...(o.aspectRatio ? { aspectRatio: o.aspectRatio } : {}), ...(o.size ? { size: o.size } : {}), providerOptions: conUso(o.uso, o.opciones) }).catch((e) => { throw new Error(`${cf} | Gateway: ${(e as Error).message}`); });
  return { datos: r.image.uint8Array, tipo: r.image.mediaType || "image/png" };
}
/** Imágenes con IA salvo MK_IMAGEN_IA=0. Si la IA falla se informa el error; la tarjeta de marca solo se usa con MK_IMAGEN_IA=0. */
export const IMAGEN_IA = process.env.MK_IMAGEN_IA !== "0";

/** Freno de gasto: cuántas fotos con IA quedan este mes para el negocio (límite fotos_ia_mes en mk_negocios). */
export async function cupoFotosIa(sb: SupabaseClient, negocio: string) {
  const inicio = new Date(); inicio.setUTCDate(1); inicio.setUTCHours(4, 0, 0, 0); // día 1 a la medianoche dominicana
  if (Date.now() < inicio.getTime()) inicio.setUTCMonth(inicio.getUTCMonth() - 1);
  const [{ data: n }, { count }] = await Promise.all([
    sb.from("mk_negocios").select("fotos_ia_mes").eq("id", negocio).maybeSingle(),
    sb.from("mk_gasto_ia").select("id", { count: "exact", head: true }).eq("negocio_id", negocio).gte("creado", inicio.toISOString()),
  ]);
  const limite = (n as { fotos_ia_mes?: number } | null)?.fotos_ia_mes ?? 60;
  return { limite, usadas: count ?? 0, quedan: Math.max(0, limite - (count ?? 0)) };
}
/** Anota una foto con IA generada (cuenta para el límite del mes). */
export async function anotarFotoIa(sb: SupabaseClient, negocio: string, tipo: string) {
  await sb.from("mk_gasto_ia").insert({ negocio_id: negocio, tipo });
}

/** Cliente de Supabase que actúa como el administrador que llama (token en Authorization). Null si no es administrador total. */
export async function adminDe(req: Request): Promise<SupabaseClient | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data } = await sb.rpc("es_admin_total");
  return data ? sb : null;
}

/** Cualquier persona del equipo (administrador del portal): devuelve su cliente y si es administrador total (dueño). */
export async function equipoDe(req: Request): Promise<{ sb: SupabaseClient; total: boolean } | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data: rol } = await sb.rpc("mi_rol");
  return rol ? { sb, total: rol === "total" } : null;
}

export const servidor = () => publico();

/** Las listas de páginas se comparten entre www.onetechrd.com (donde vuelve Meta) y portal.onetechrd.com (donde se elige). */
export function dominioGalleta(req: Request) {
  const host = (req.headers.get("host") ?? "").toLowerCase();
  return host.endsWith("onetechrd.com") ? { domain: ".onetechrd.com" } : {};
}
/** A dónde vuelve el usuario después de conectar con Meta: la pestaña Marketing del portal (o /marketing fuera de producción). */
export const VOLVER_MARKETING = process.env.VERCEL_ENV === "production" ? "https://portal.onetechrd.com/?pestana=marketing&" : "/marketing?";

/* ---------- Firma y cifrado con el secreto de Onetech ---------- */
const llave = () => createHash("sha256").update("mk:" + SECRETO()).digest();
export function firmar(datos: object, minutos = 15) {
  const cuerpo = Buffer.from(JSON.stringify({ ...datos, exp: Date.now() + minutos * 60_000 })).toString("base64url");
  const firma = createHmac("sha256", llave()).update(cuerpo).digest("base64url");
  return `${cuerpo}.${firma}`;
}
export function verificar<T>(valor: string | null): T | null {
  if (!valor) return null;
  const [cuerpo, firma] = valor.split(".");
  if (!cuerpo || !firma) return null;
  const esperada = createHmac("sha256", llave()).update(cuerpo).digest("base64url");
  if (esperada.length !== firma.length || !timingSafeEqual(Buffer.from(esperada), Buffer.from(firma))) return null;
  const d = JSON.parse(Buffer.from(cuerpo, "base64url").toString()) as T & { exp: number };
  return d.exp > Date.now() ? d : null;
}
export function cifrar(datos: unknown) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llave(), iv);
  const enc = Buffer.concat([c.update(JSON.stringify(datos)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64url");
}
export function descifrar<T>(valor: string | undefined): T | null {
  try {
    if (!valor) return null;
    const b = Buffer.from(valor, "base64url");
    const d = createDecipheriv("aes-256-gcm", llave(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString()) as T;
  } catch { return null; }
}

/* ---------- Graph API de Meta ---------- */
export async function graph<T = Record<string, unknown>>(ruta: string, params: Record<string, string>, metodo: "GET" | "POST" = "GET"): Promise<T> {
  const url = new URL(`${GRAPH}/${ruta.replace(/^\//, "")}`);
  const cuerpo = new URLSearchParams(params);
  if (metodo === "GET") url.search = cuerpo.toString();
  const r = await fetch(url, metodo === "POST" ? { method: "POST", body: cuerpo } : { cache: "no-store" });
  const d = (await r.json().catch(() => ({}))) as T & { error?: { message?: string; error_user_msg?: string } };
  if (!r.ok || d.error) throw new Error(d.error?.error_user_msg || d.error?.message || `Meta respondió ${r.status}`);
  return d;
}

export type Tarea = { id: string; redes: string[]; texto: string; imagen: string | null; formato?: string | null; page_id: string | null; ig_id: string | null; page_token: string | null;
  /** Lo que ya salió en un intento anterior: esas redes se saltan para no publicar dos veces. */
  resultado?: Record<string, string> | null; intentos?: number | null };
/** Intentos en total antes de darse por vencida y avisar. */
export const MAX_INTENTOS = 3;
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Las URL de las láminas si la publicación es un carrusel (la imagen lleva ?carrusel=N), o null. */
export function carruselDe(t: Pick<Tarea, "imagen" | "formato">): string[] | null {
  if (!t.imagen || (t.formato && t.formato !== "feed")) return null;
  let u: URL;
  try { u = new URL(t.imagen); } catch { return null; }
  const n = Number(u.searchParams.get("carrusel"));
  if (!Number.isInteger(n) || n < 2 || n > 10) return null;
  return Array.from({ length: n }, (_, i) => { const x = new URL(u); x.searchParams.delete("carrusel"); x.searchParams.set("lamina", String(i)); return x.toString(); });
}

/** Publica una publicación en Facebook y/o Instagram y guarda el resultado. */
export async function publicar(t: Tarea) {
  // En un reintento solo se publica en la red que falló: lo que ya salió queda como estaba.
  const resultado: Record<string, string> = { ...(t.resultado ?? {}) };
  const falta = (red: string) => t.redes.includes(red) && !resultado[red];
  const errores: string[] = [];
  if (!t.page_token || !t.page_id) {
    await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: false, p_resultado: {}, p_error: "Conecta primero la página de Facebook." });
    return { ok: false, error: "Sin conexión con Facebook" };
  }
  const historia = t.formato === "historia";
  if (historia && !t.imagen) {
    await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: false, p_resultado: {}, p_error: "La historia necesita imagen." });
    return { ok: false, error: "Historia sin imagen" };
  }
  const video = /\.mp4($|\?)/i.test(t.imagen ?? "") || t.formato === "reel";
  // Cada publicación lleva su enlace de WhatsApp con seguimiento (en Facebook es clicable; en Instagram va el número).
  const enlace = `https://www.onetechrd.com/w/${t.id.slice(0, 8)}`;
  const textoFb = /onetechrd\.com\/w\//.test(t.texto) ? t.texto : t.texto.includes("{enlace}") ? t.texto.replaceAll("{enlace}", enlace) : `${t.texto.trimEnd()}\n\n👉 Escríbenos por WhatsApp: ${enlace}`;
  const textoIg = t.texto.replaceAll("{enlace}", "WhatsApp 809-835-5499");
  if (historia && video && falta("facebook")) {
    try {
      // Historia en video de Facebook: se abre la subida, Meta descarga el video del enlace y se publica.
      const ini = await graph<{ video_id: string; upload_url: string }>(`${t.page_id}/video_stories`, { upload_phase: "start", access_token: t.page_token }, "POST");
      const sub = await fetch(ini.upload_url, { method: "POST", headers: { Authorization: `OAuth ${t.page_token}`, file_url: t.imagen! } });
      if (!sub.ok) throw new Error(`no se pudo subir el video (${sub.status})`);
      const r = await graph<{ post_id?: string; success?: boolean }>(`${t.page_id}/video_stories`, { upload_phase: "finish", video_id: ini.video_id, access_token: t.page_token }, "POST");
      resultado.facebook = r.post_id ?? ini.video_id;
    } catch (e) { errores.push(`Historia de Facebook: ${(e as Error).message}`); }
  }
  if (historia && !video && falta("facebook")) {
    try {
      // Historia de Facebook: se sube la foto sin publicarla y luego se publica como historia de la página.
      const foto = await graph<{ id: string }>(`${t.page_id}/photos`, { url: t.imagen!, published: "false", access_token: t.page_token }, "POST");
      const r = await graph<{ post_id?: string; id?: string }>(`${t.page_id}/photo_stories`, { photo_id: foto.id, access_token: t.page_token }, "POST");
      resultado.facebook = r.post_id ?? r.id ?? foto.id;
    } catch (e) { errores.push(`Historia de Facebook: ${(e as Error).message}`); }
  }
  const reel = t.formato === "reel";
  // Carrusel: la imagen lleva ?carrusel=N y cada lámina se pide con ?lamina=i.
  const laminas = carruselDe(t);
  if (laminas && falta("facebook")) {
    try {
      // Facebook: se suben las láminas sin publicarlas y se publican juntas en una sola publicación.
      const ids: string[] = [];
      for (const url of laminas) ids.push((await graph<{ id: string }>(`${t.page_id}/photos`, { url, published: "false", access_token: t.page_token }, "POST")).id);
      const r = await graph<{ id: string }>(`${t.page_id}/feed`, { message: textoFb, attached_media: JSON.stringify(ids.map((media_fbid) => ({ media_fbid }))), access_token: t.page_token }, "POST");
      resultado.facebook = r.id;
    } catch (e) { errores.push(`Carrusel de Facebook: ${(e as Error).message}`); }
  }
  if (reel && falta("facebook")) {
    try {
      // Reel de Facebook: se abre la subida, Meta descarga el video del enlace y se publica con su descripción.
      const ini = await graph<{ video_id: string; upload_url: string }>(`${t.page_id}/video_reels`, { upload_phase: "start", access_token: t.page_token }, "POST");
      const sub = await fetch(ini.upload_url, { method: "POST", headers: { Authorization: `OAuth ${t.page_token}`, file_url: t.imagen! } });
      if (!sub.ok) throw new Error(`no se pudo subir el video (${sub.status})`);
      await graph(`${t.page_id}/video_reels`, { upload_phase: "finish", video_id: ini.video_id, video_state: "PUBLISHED", description: textoFb, access_token: t.page_token }, "POST");
      resultado.facebook = ini.video_id;
    } catch (e) { errores.push(`Reel de Facebook: ${(e as Error).message}`); }
  }
  if (!historia && !reel && !laminas && falta("facebook")) {
    try {
      const r = t.imagen
        ? await graph<{ post_id?: string; id: string }>(`${t.page_id}/photos`, { url: t.imagen, caption: textoFb, access_token: t.page_token }, "POST")
        : await graph<{ id: string }>(`${t.page_id}/feed`, { message: textoFb, access_token: t.page_token }, "POST");
      resultado.facebook = (r as { post_id?: string }).post_id ?? r.id;
    } catch (e) { errores.push(`Facebook: ${(e as Error).message}`); }
  }
  if (falta("instagram")) {
    try {
      if (!t.ig_id) throw new Error("la página no tiene una cuenta de Instagram profesional vinculada");
      if (!t.imagen) throw new Error("Instagram necesita una imagen");
      const listo = async (id: string, veces: number) => {
        for (let i = 0; i < veces; i++) {
          const s = await graph<{ status_code?: string }>(id, { fields: "status_code", access_token: t.page_token! });
          if (s.status_code === "FINISHED") return;
          if (s.status_code === "ERROR") throw new Error(video ? "Instagram no pudo procesar el video" : "Instagram no pudo procesar la imagen");
          await espera(2000);
        }
      };
      // Carrusel de Instagram: un contenedor por lámina y luego el carrusel con todas.
      const hijos: string[] = [];
      if (laminas) for (const url of laminas) {
        const h = await graph<{ id: string }>(`${t.ig_id}/media`, { image_url: url, is_carousel_item: "true", access_token: t.page_token }, "POST");
        await listo(h.id, 8);
        hijos.push(h.id);
      }
      const c = await graph<{ id: string }>(`${t.ig_id}/media`, laminas
        ? { media_type: "CAROUSEL", children: hijos.join(","), caption: textoIg, access_token: t.page_token }
        : reel
        ? { video_url: t.imagen, media_type: "REELS", caption: textoIg, share_to_feed: "true", access_token: t.page_token }
        : historia
        ? { [video ? "video_url" : "image_url"]: t.imagen, media_type: "STORIES", access_token: t.page_token }
        : { image_url: t.imagen, caption: textoIg, access_token: t.page_token }, "POST");
      await listo(c.id, reel ? 45 : video ? 25 : laminas ? 10 : 6);
      const p = await graph<{ id: string }>(`${t.ig_id}/media_publish`, { creation_id: c.id, access_token: t.page_token }, "POST");
      resultado.instagram = p.id;
    } catch (e) { errores.push(`Instagram: ${(e as Error).message}`); }
  }
  const ok = errores.length === 0;
  await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: ok, p_resultado: resultado, p_error: errores.join(" · ") || null });
  return { ok, resultado, error: errores.join(" · ") || undefined };
}
