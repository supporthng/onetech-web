import "server-only";
import webpush from "web-push";
import { SECRETO, servidor } from "@/lib/marketing";

/** Llaves VAPID: se crean solas la primera vez y se guardan en el esquema privado de la base. */
export async function llavesVapid(): Promise<{ publica: string; privada: string }> {
  const { data } = await servidor().rpc("mk_vapid", { p_secreto: SECRETO() });
  const v = (data as { publica: string; privada: string }[] | null)?.[0];
  if (v) return v;
  const k = webpush.generateVAPIDKeys();
  const { data: d2, error } = await servidor().rpc("mk_vapid", { p_secreto: SECRETO(), p_publica: k.publicKey, p_privada: k.privateKey });
  if (error) throw new Error(error.message);
  return (d2 as { publica: string; privada: string }[])[0];
}

/** Notificación a todos los teléfonos del equipo que la activaron. Nunca rompe el flujo que la llama. */
export async function avisarEquipo(titulo: string, cuerpo: string, url = "/valeria?p=chats") {
  try {
    const { data } = await servidor().rpc("mk_push_destinos", { p_secreto: SECRETO() });
    const subs = (data ?? []) as { endpoint: string; p256dh: string; auth: string }[];
    if (!subs.length) return;
    const v = await llavesVapid();
    webpush.setVapidDetails("mailto:ventas@onetechrd.com", v.publica, v.privada);
    const carga = JSON.stringify({ titulo, cuerpo: cuerpo.slice(0, 180), url });
    await Promise.all(subs.map((s) => webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { TTL: 3600 })
      .catch(async (e: { statusCode?: number }) => {
        // El teléfono ya no acepta avisos (se desinstaló o se quitó el permiso): se borra.
        if (e.statusCode === 404 || e.statusCode === 410) await servidor().rpc("mk_push_borrar", { p_secreto: SECRETO(), p_endpoint: s.endpoint });
        await servidor().rpc("mk_webhook_anotar", { p_secreto: SECRETO(), p_objeto: "push", p_tipo: "error", p_detalle: `${e.statusCode ?? ""} ${String((e as { body?: string }).body ?? e).slice(0, 300)}` });
      })));
  } catch (e) {
    // Sin avisos no se pierde el mensaje; queda anotado para revisarlo.
    await servidor().rpc("mk_webhook_anotar", { p_secreto: SECRETO(), p_objeto: "push", p_tipo: "fallo", p_detalle: String((e as Error).message ?? e).slice(0, 300) });
  }
}
