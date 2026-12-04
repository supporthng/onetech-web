import { NextResponse } from "next/server";
import { adminDe, firmar } from "@/lib/marketing";
import { SITIO } from "@/lib/sitio";

export const runtime = "nodejs";
const PERMISOS = ["pages_show_list", "pages_read_engagement", "pages_manage_posts", "business_management", "instagram_basic", "instagram_content_publish",
  // Valeria en comentarios y mensajes, y métricas de cada publicación
  "pages_messaging", "pages_manage_engagement", "pages_read_user_content", "pages_manage_metadata", "read_insights", "instagram_manage_messages", "instagram_manage_comments", "instagram_manage_insights"];

/** Devuelve el enlace para conectar Facebook e Instagram de un negocio. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const app = process.env.META_APP_ID;
  if (!app || !process.env.META_APP_SECRET) return NextResponse.json({ error: "Falta configurar META_APP_ID y META_APP_SECRET en Vercel." }, { status: 503 });
  const { negocio } = (await req.json().catch(() => ({}))) as { negocio?: string };
  if (!negocio) return NextResponse.json({ error: "Falta el negocio" }, { status: 400 });
  const u = new URL(`https://www.facebook.com/${process.env.META_GRAPH_VERSION || "v23.0"}/dialog/oauth`);
  u.search = new URLSearchParams({
    client_id: app, redirect_uri: `${SITIO}/api/marketing/meta/callback`, state: firmar({ negocio }),
    response_type: "code",
    // Con «inicio de sesión para empresas» Meta usa una configuración (config_id) en vez de la lista de permisos
    ...(process.env.META_CONFIG_ID ? { config_id: process.env.META_CONFIG_ID, override_default_response_type: "true" } : { scope: PERMISOS.join(",") }),
  }).toString();
  return NextResponse.json({ url: u.toString() });
}
