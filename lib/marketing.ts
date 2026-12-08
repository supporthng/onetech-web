import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createHmac, createCipheriv, createDecipheriv, randomBytes, createHash, timingSafeEqual } from "node:crypto";
import { createGroq } from "@ai-sdk/groq";
import { SUPABASE_ANON, SUPABASE_URL, publico } from "@/lib/tienda";

export const SECRETO = () => (process.env.ONETECH_VENTAS_SECRETO ?? "").trim();
export const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}`;
export const MODELO_TEXTO = process.env.MK_MODELO_TEXTO || "anthropic/claude-sonnet-5.5";
export const MODELO_IMAGEN = process.env.MK_MODELO_IMAGEN || "bfl/flux-3.1-image";
/** Texto: con GROQ_API_KEY usa Groq (gratis); si no, el modelo de Vercel AI Gateway. */
export function modeloTexto() {
  const k = process.env.GROQ_API_KEY?.trim();
  return k ? createGroq({ apiKey: k })(process.env.MK_MODELO_GROQ || "openai/gpt-oss-120b") : MODELO_TEXTO;
}
/** Imágenes con IA salvo MK_IMAGEN_IA=0; si la IA falla (sin crédito), se usa la imagen de marca gratis. */
export const IMAGEN_IA = process.env.MK_IMAGEN_IA !== "0";

/** Cliente de Supabase que actúa como el administrador que llama (token en Authorization). Null si no es administrador total. */
export async function adminDe(req: Request): Promise<SupabaseClient | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false } });
  const { data } = await sb.rpc("es_admin_total");
  return data ? sb : null;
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
class ErrorGraph extends Error {
  constructor(message:string, readonly status:number) { super(message); }
}
class ProcesamientoPendiente extends Error {}
export async function graph<T = Record<string, unknown>>(ruta: string, params: Record<string, string>, metodo: "GET" | "POST" = "GET"): Promise<T> {
  const url = new URL(`${GRAPH}/${ruta.replace(/^\//, "")}`);
  const cuerpo = new URLSearchParams(params);
  if (metodo === "GET") url.search = cuerpo.toString();
  // Solo repetir lecturas: una escritura puede haber sido aceptada aunque se pierda la respuesta.
  const leer = async () => {
    for (let i=0;;i++) {
      try {
        const respuesta = await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(10000)});
        if (i>=2 || ![429,502,503,504].includes(respuesta.status)) return respuesta;
      } catch(e) { if(i>=2) throw e; }
      await new Promise(r=>setTimeout(r,1000*(i+1)));
    }
  };
  const r = metodo === "POST" ? await fetch(url,{method:"POST",body:cuerpo,signal:AbortSignal.timeout(30000)}) : await leer();
  const d = (await r.json().catch(() => ({}))) as T & { error?: { message?: string; error_user_msg?: string } };
  if (!r.ok || d.error) throw new ErrorGraph(d.error?.error_user_msg || d.error?.message || `Meta respondió ${r.status}`, r.status);
  return d;
}

type Tarea = { resultado?: Record<string,string> | null; carrusel?: string[]; id: string; redes: string[]; texto: string; imagen: string | null; formato?: string | null; page_id: string | null; ig_id: string | null; page_token: string | null };
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Publica una publicación en Facebook y/o Instagram y guarda el resultado. */
export async function publicar(t: Tarea) {
  const resultado: Record<string, string> = { ...(t.resultado ?? {}) };
  const errores: string[] = [];
  let checkpointFallido = false;
  const intentos = new Set<string>();
  const iniciarPublicacion = (red:string) => { intentos.add(red); };
  const fallo = (red:string, e:unknown) => {
    const temporal = e instanceof ProcesamientoPendiente || (e instanceof ErrorGraph && [429,502,503,504].includes(e.status));
    const fase = intentos.has(red) ? "CONCILIAR" : temporal ? "REINTENTO_SEGURO" : "PREPUBLICACION";
    errores.push(`[${fase}] ${red}: ${e instanceof Error ? e.message : String(e)}`);
  };
  const registrar = async (red: string, id: string) => {
    if (!id) throw new Error("Resultado de Meta no confirmado; requiere conciliación");
    resultado[red] = id;
    if (process.env.MK_CHECKPOINT_AUTO === "true") {
      try {
        const r = await servidor().rpc("mk_checkpoint", {p_secreto:SECRETO(),p_id:t.id,p_red:red,p_meta_id:id});
        if (r.error) throw r.error;
      } catch {
        checkpointFallido = true;
        throw new Error("No se pudo guardar la confirmación; requiere conciliación");
      }
    }
  };
  if (!t.page_token || !t.page_id) {
    await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: false, p_resultado: resultado, p_error: "Conecta primero la página de Facebook." });
    return { ok: false, error: "Sin conexión con Facebook" };
  }
  const carrusel = t.carrusel ?? [];
  if (t.formato === "carrusel" && (carrusel.length < 3 || carrusel.length > 6 || !carrusel.every(u => typeof u === "string" && u.startsWith(SUPABASE_URL + "/storage/v1/object/public/marketing/")))) {
    const error = "Carrusel sin colección válida";
    await servidor().rpc("mk_resultado", {p_secreto:SECRETO(),p_id:t.id,p_ok:false,p_resultado:resultado,p_error:error});
    return {ok:false,error};
  }
  const esCarrusel = t.formato === "carrusel";
  const historia = t.formato === "historia";
  if (historia && !t.imagen) {
    await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: false, p_resultado: resultado, p_error: "La historia necesita imagen." });
    return { ok: false, error: "Historia sin imagen" };
  }
  const video = /\.mp4($|\?)/i.test(t.imagen ?? "") || t.formato === "reel";
  // Cada publicación lleva su enlace de WhatsApp con seguimiento (en Facebook es clicable; en Instagram va el número).
  const enlace = `https://www.onetechrd.com/w/${t.id.slice(0, 8)}`;
  const textoFb = /onetechrd\.com\/w\//.test(t.texto) ? t.texto : t.texto.includes("{enlace}") ? t.texto.replaceAll("{enlace}", enlace) : `${t.texto.trimEnd()}\n\n👉 Escríbenos por WhatsApp: ${enlace}`;
  const textoIg = t.texto.replaceAll("{enlace}", "WhatsApp 809-723-0340");
  if (historia && video && t.redes.includes("facebook") && !resultado.facebook) {
    try {
      // Historia en video de Facebook: se abre la subida, Meta descarga el video del enlace y se publica.
      const ini = await graph<{ video_id: string; upload_url: string }>(`${t.page_id}/video_stories`, { upload_phase: "start", access_token: t.page_token }, "POST");
      const sub = await fetch(ini.upload_url, { method: "POST", headers: { Authorization: `OAuth ${t.page_token}`, file_url: t.imagen! } });
      if (!sub.ok) throw new Error(`no se pudo subir el video (${sub.status})`);
      iniciarPublicacion("facebook");
      const r = await graph<{ post_id?: string; success?: boolean }>(`${t.page_id}/video_stories`, { upload_phase: "finish", video_id: ini.video_id, access_token: t.page_token }, "POST");
      if (!r.post_id && r.success !== true) throw new Error("Meta no confirmó la publicación de la historia; requiere conciliación");
      await registrar("facebook", r.post_id ?? ini.video_id);
    } catch (e) { fallo("facebook", e); }
  }
  if (historia && !video && t.redes.includes("facebook") && !resultado.facebook) {
    try {
      // Historia de Facebook: se sube la foto sin publicarla y luego se publica como historia de la página.
      const foto = await graph<{ id: string }>(`${t.page_id}/photos`, { url: t.imagen!, published: "false", access_token: t.page_token }, "POST");
      iniciarPublicacion("facebook");
      const r = await graph<{ post_id?: string; id?: string }>(`${t.page_id}/photo_stories`, { photo_id: foto.id, access_token: t.page_token }, "POST");
      await registrar("facebook", r.post_id ?? r.id ?? "");
    } catch (e) { fallo("facebook", e); }
  }
  const reel = t.formato === "reel";
  if (reel && t.redes.includes("facebook") && !resultado.facebook) {
    try {
      // Reel de Facebook: se abre la subida, Meta descarga el video del enlace y se publica con su descripción.
      const ini = await graph<{ video_id: string; upload_url: string }>(`${t.page_id}/video_reels`, { upload_phase: "start", access_token: t.page_token }, "POST");
      const sub = await fetch(ini.upload_url, { method: "POST", headers: { Authorization: `OAuth ${t.page_token}`, file_url: t.imagen! } });
      if (!sub.ok) throw new Error(`no se pudo subir el video (${sub.status})`);
      iniciarPublicacion("facebook");
      await graph(`${t.page_id}/video_reels`, { upload_phase: "finish", video_id: ini.video_id, video_state: "PUBLISHED", description: textoFb, access_token: t.page_token }, "POST");
      await registrar("facebook", ini.video_id);
    } catch (e) { fallo("facebook", e); }
  }
  if (!historia && !reel && t.redes.includes("facebook") && !resultado.facebook) {
    try {
      if (esCarrusel) {
        const adjuntos: Record<string,string> = {};
        for (const [i,url] of carrusel.entries()) {
          const foto = await graph<{id:string}>(`${t.page_id}/photos`,{url,published:"false",access_token:t.page_token},"POST");
          adjuntos[`attached_media[${i}]`] = JSON.stringify({media_fbid:foto.id});
        }
        iniciarPublicacion("facebook");
      const post = await graph<{id:string}>(`${t.page_id}/feed`,{...adjuntos,message:textoFb,access_token:t.page_token},"POST");
        await registrar("facebook", post.id);
      } else {
      iniciarPublicacion("facebook");
      const r = t.imagen
        ? await graph<{ post_id?: string; id: string }>(`${t.page_id}/photos`, { url: t.imagen, caption: textoFb, access_token: t.page_token }, "POST")
        : await graph<{ id: string }>(`${t.page_id}/feed`, { message: textoFb, access_token: t.page_token }, "POST");
      await registrar("facebook", (r as { post_id?: string }).post_id ?? r.id);
      }
    } catch (e) { fallo("facebook", e); }
  }
  if (!checkpointFallido && !(intentos.has("facebook") && !resultado.facebook) && t.redes.includes("instagram") && !resultado.instagram) {
    try {
      if (!t.ig_id) throw new Error("la página no tiene una cuenta de Instagram profesional vinculada");
      if (!t.imagen && !esCarrusel) throw new Error("Instagram necesita una imagen");
      const esperarContenedor = async (id:string) => {
        for(let i=0;i<20;i++) {
          const s=await graph<{status_code?:string}>(id,{fields:"status_code",access_token:t.page_token!});
          if(s.status_code==="FINISHED") return;
          if(s.status_code==="ERROR"||s.status_code==="EXPIRED") throw new Error("Instagram no pudo procesar el carrusel");
          await espera(1500);
        }
        throw new ProcesamientoPendiente("Instagram no terminó de procesar el carrusel");
      };
      if(esCarrusel) {
        const hijos:string[]=[];
        for(const url of carrusel) {
          const hijo=await graph<{id:string}>(`${t.ig_id}/media`,{image_url:url,is_carousel_item:"true",access_token:t.page_token},"POST");
          hijos.push(hijo.id);
        }
        await Promise.all(hijos.map(esperarContenedor));
        const padre=await graph<{id:string}>(`${t.ig_id}/media`,{media_type:"CAROUSEL",children:hijos.join(","),caption:textoIg,access_token:t.page_token},"POST");
        await esperarContenedor(padre.id);
        iniciarPublicacion("instagram");
      const post=await graph<{id:string}>(`${t.ig_id}/media_publish`,{creation_id:padre.id,access_token:t.page_token},"POST");
        await registrar("instagram", post.id);
      } else {
      const c = await graph<{ id: string }>(`${t.ig_id}/media`, reel
        ? { video_url: t.imagen!, media_type: "REELS", caption: textoIg, share_to_feed: "true", access_token: t.page_token }
        : historia
        ? { [video ? "video_url" : "image_url"]: t.imagen!, media_type: "STORIES", access_token: t.page_token }
        : { image_url: t.imagen!, caption: textoIg, access_token: t.page_token }, "POST");
      let listo = false;
      for (let i = 0; i < (reel ? 45 : video ? 25 : 6); i++) {
        const s = await graph<{ status_code?: string }>(c.id, { fields: "status_code", access_token: t.page_token });
        if (s.status_code === "FINISHED") { listo = true; break; }
        if (s.status_code === "ERROR") throw new Error(video ? "Instagram no pudo procesar el video" : "Instagram no pudo procesar la imagen");
        await espera(2000);
      }
      if (!listo) throw new ProcesamientoPendiente("Instagram todavía no confirmó el procesamiento; no se publicó");
      iniciarPublicacion("instagram");
      const p = await graph<{ id: string }>(`${t.ig_id}/media_publish`, { creation_id: c.id, access_token: t.page_token }, "POST");
      await registrar("instagram", p.id);
      }
    } catch (e) { fallo("instagram", e); }
  }
  const faltantes = t.redes.filter(red => !resultado[red]);
  if (!errores.length && faltantes.length) errores.push("Sin confirmación de publicación: " + faltantes.join(", "));
  const ok = errores.length === 0;
  // Solo reprogramar si todos los fallos son temporales y anteriores al envío final.
  if (!ok && !checkpointFallido && process.env.MK_REINTENTOS_AUTO === "true" &&
      process.env.MK_CHECKPOINT_AUTO === "true" && errores.every(e => e.startsWith("[REINTENTO_SEGURO] ")) &&
      faltantes.length > 0 && faltantes.every(red => !intentos.has(red) && errores.some(e => e.startsWith("[REINTENTO_SEGURO] " + red + ":")))) {
    try {
      const cola = await servidor().rpc("mk_programar_reintento", {p_secreto:SECRETO(),p_id:t.id,p_resultado:resultado,p_error:errores.join(" · ")});
      if (cola.error) throw cola.error;
      if (cola.data === true) return {ok:false,resultado,reprogramada:true,error:errores.join(" · ")};
    } catch {
      // La RPC pudo confirmar la transacción aunque se perdiera la respuesta.
      // No sobrescribir el estado de la cola ni repetir el envío.
      return {ok:false,resultado,error:"Estado de reintento no confirmado; requiere conciliación"};
    }
  }
  const guardado = await servidor().rpc("mk_resultado", { p_secreto: SECRETO(), p_id: t.id, p_ok: ok, p_resultado: resultado, p_error: errores.join(" · ") || null });
  if (guardado.error) return {ok:false,resultado,error:"Resultado no guardado; requiere conciliación antes de reintentar"};
  return { ok, resultado, error: errores.join(" · ") || undefined };
}
