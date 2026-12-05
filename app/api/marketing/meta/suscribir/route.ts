import { NextResponse } from "next/server";
import { SECRETO, adminDe, graph, servidor } from "@/lib/marketing";
import { tokenWebhook } from "@/lib/redes";
import { SITIO } from "@/lib/sitio";

export const runtime = "nodejs";

/** Enciende o apaga a Valeria en Facebook e Instagram: suscribe la página a los avisos de comentarios y mensajes. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { negocio, activo = true, comentarios = true } = (await req.json().catch(() => ({}))) as { negocio?: string; activo?: boolean; comentarios?: boolean };
  if (!negocio) return NextResponse.json({ error: "Falta el negocio" }, { status: 400 });
  const datos = { url: `${SITIO}/api/meta/webhook`, token: tokenWebhook() };
  const { error } = await sb.from("mk_negocios").update({ responder: activo, responder_comentarios: comentarios }).eq("id", negocio);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!activo) return NextResponse.json({ ok: true, ...datos });
  const { data: con } = await sb.from("mk_conexiones").select("page_id").eq("negocio_id", negocio).maybeSingle();
  if (!con?.page_id) return NextResponse.json({ error: "Conecta primero la página de Facebook.", ...datos }, { status: 400 });
  const { data: c } = await servidor().rpc("mk_webhook_cuenta", { p_secreto: SECRETO(), p_id: con.page_id });
  const tk = (c as { page_token: string }[] | null)?.[0]?.page_token;
  if (!tk) return NextResponse.json({ error: "No encuentro el acceso de la página; vuelve a conectarla.", ...datos }, { status: 400 });
  try {
    await graph(`${con.page_id}/subscribed_apps`, { subscribed_fields: "messages,message_echoes,feed", access_token: tk }, "POST");
    // La app también tiene que estar suscrita al objeto «instagram» (DMs y comentarios); se registra aquí para no hacerlo a mano en Meta.
    const app = `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}`;
    await graph(`${process.env.META_APP_ID}/subscriptions`, { object: "instagram", callback_url: datos.url, verify_token: datos.token, fields: "messages,comments", include_values: "true", access_token: app }, "POST")
      .catch((e) => { throw new Error(`Instagram: ${(e as Error).message}`); });
    return NextResponse.json({ ok: true, ...datos });
  } catch (e) {
    return NextResponse.json({ error: `Meta no dejó activar las respuestas: ${(e as Error).message}. Vuelve a conectar la página para dar los permisos nuevos.`, ...datos }, { status: 502 });
  }
}
