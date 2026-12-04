import { NextResponse } from "next/server";
import { VOLVER_MARKETING, cifrar, dominioGalleta, graph, verificar } from "@/lib/marketing";
import { SITIO } from "@/lib/sitio";

export const runtime = "nodejs";
type Pagina = { id: string; name: string; access_token: string; instagram_business_account?: { id: string; username?: string } };

/** Meta vuelve aquí: cambia el código por las llaves de las páginas y deja elegir cuál conectar. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const volver = (p: Record<string, string>) => NextResponse.redirect(new URL(`${VOLVER_MARKETING}${new URLSearchParams(p)}`, SITIO));
  const estado = verificar<{ negocio: string }>(q.get("state"));
  if (!estado) return volver({ meta: "error", motivo: "La conexión venció. Vuelve a intentarlo." });
  if (q.get("error")) return volver({ meta: "error", motivo: q.get("error_description") || "Cancelaste la conexión." });
  try {
    const corto = await graph<{ access_token: string }>("oauth/access_token", {
      client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET!,
      redirect_uri: `${SITIO}/api/marketing/meta/callback`, code: q.get("code") ?? "",
    });
    // Con token de usuario se cambia por uno de larga duración; el de usuario del sistema (SUAT) ya no caduca y se usa tal cual
    const largo = await graph<{ access_token: string }>("oauth/access_token", {
      grant_type: "fb_exchange_token", client_id: process.env.META_APP_ID!, client_secret: process.env.META_APP_SECRET!, fb_exchange_token: corto.access_token,
    }).catch(() => corto);
    const r = await graph<{ data: Pagina[] }>("me/accounts", { fields: "id,name,access_token,instagram_business_account{id,username}", limit: "100", access_token: largo.access_token });
    if (!r.data.length) return volver({ meta: "error", motivo: "Tu usuario no administra ninguna página de Facebook, o no le diste permiso a la app." });
    const paginas = r.data.map((p) => ({ id: p.id, nombre: p.name, token: p.access_token, ig: p.instagram_business_account?.id ?? null, igUsuario: p.instagram_business_account?.username ?? null }));
    const res = volver({ meta: "elegir", negocio: estado.negocio });
    res.cookies.set("mk_paginas", cifrar({ negocio: estado.negocio, paginas, exp: Date.now() + 15 * 60_000 }), { httpOnly: true, secure: true, sameSite: "lax", path: "/api/marketing", maxAge: 900, ...dominioGalleta(req) });
    res.cookies.set("mk_lista", Buffer.from(JSON.stringify(paginas.map(({ id, nombre, igUsuario }) => ({ id, nombre, igUsuario })))).toString("base64url"), { secure: true, sameSite: "lax", path: "/", maxAge: 900, ...dominioGalleta(req) });
    return res;
  } catch (e) {
    return volver({ meta: "error", motivo: (e as Error).message });
  }
}
