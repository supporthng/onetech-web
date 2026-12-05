import { NextResponse } from "next/server";
import { SECRETO, adminDe, graph, servidor } from "@/lib/marketing";

export const runtime = "nodejs";

/** Revisa con Meta qué permisos tiene la conexión, a qué avisos está suscrita la página y si Instagram deja leer mensajes. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { negocio } = (await req.json().catch(() => ({}))) as { negocio?: string };
  const { data: con } = await sb.from("mk_conexiones").select("page_id, ig_id").eq("negocio_id", negocio ?? "").maybeSingle();
  if (!con?.page_id) return NextResponse.json({ error: "Sin página conectada" }, { status: 400 });
  const { data: c } = await servidor().rpc("mk_webhook_cuenta", { p_secreto: SECRETO(), p_id: con.page_id });
  const tk = (c as { page_token: string }[] | null)?.[0]?.page_token;
  if (!tk) return NextResponse.json({ error: "Sin llave de la página" }, { status: 400 });
  const r: Record<string, unknown> = {};
  const probar = async (k: string, f: () => Promise<unknown>) => { try { r[k] = await f(); } catch (e) { r[k] = `ERROR: ${(e as Error).message}`; } };
  const app = `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}`;
  await probar("permisos", async () => ((await graph<{ data: { scopes?: string[]; is_valid?: boolean } }>("debug_token", { input_token: tk, access_token: app })).data));
  await probar("suscripcion_pagina", async () => (await graph<{ data: unknown }>(`${con.page_id}/subscribed_apps`, { access_token: tk })).data);
  await probar("suscripciones_app", async () => (await graph<{ data: unknown }>(`${process.env.META_APP_ID}/subscriptions`, { access_token: app })).data);
  if (con.ig_id) await probar("instagram_conversaciones", async () => (await graph<{ data: unknown[] }>(`${con.page_id}/conversations`, { platform: "instagram", limit: "2", access_token: tk })).data?.length ?? 0);
  return NextResponse.json(r);
}
