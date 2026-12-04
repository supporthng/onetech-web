import { NextResponse } from "next/server";
import { adminDe, cifrar, dominioGalleta, graph } from "@/lib/marketing";

export const runtime = "nodejs";
type Pagina = { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } };

/** Conexión manual: recibe un token de usuario (del Explorador de la API Graph), lo alarga y deja elegir la página. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  if (!process.env.META_APP_ID || !process.env.META_APP_SECRET) return NextResponse.json({ error: "Falta configurar META_APP_ID y META_APP_SECRET en Vercel." }, { status: 503 });
  const { negocio, token } = (await req.json().catch(() => ({}))) as { negocio?: string; token?: string };
  if (!negocio || !token?.trim()) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  try {
    const largo = await graph<{ access_token: string }>("oauth/access_token", {
      grant_type: "fb_exchange_token", client_id: process.env.META_APP_ID, client_secret: process.env.META_APP_SECRET, fb_exchange_token: token.trim(),
    }).catch(() => ({ access_token: token.trim() }));
    const r = await graph<{ data: Pagina[] }>("me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: largo.access_token });
    if (!r.data.length) return NextResponse.json({ error: "Ese token no tiene acceso a ninguna página. Revisa que marcaste pages_show_list y elegiste tu página al generarlo." }, { status: 400 });
    const paginas = r.data.map((p) => ({ id: p.id, nombre: p.name, token: p.access_token, ig: p.instagram_business_account?.id ?? null, igUsuario: p.instagram_business_account?.username ?? null }));
    const res = NextResponse.json({ paginas: paginas.map(({ id, nombre, igUsuario }) => ({ id, nombre, igUsuario })) });
    res.cookies.set("mk_paginas", cifrar({ negocio, paginas, exp: Date.now() + 15 * 60_000 }), { httpOnly: true, secure: true, sameSite: "lax", path: "/api/marketing", maxAge: 900, ...dominioGalleta(req) });
    return res;
  } catch (e) {
    return NextResponse.json({ error: `Meta no aceptó el token: ${(e as Error).message}` }, { status: 400 });
  }
}
