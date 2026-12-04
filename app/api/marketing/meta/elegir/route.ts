import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SECRETO, adminDe, descifrar, dominioGalleta } from "@/lib/marketing";

export const runtime = "nodejs";
type Guardado = { negocio: string; exp: number; paginas: { id: string; nombre: string; token: string; ig: string | null; igUsuario: string | null }[] };

/** Guarda la página elegida (y su Instagram) para el negocio. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { pagina } = (await req.json().catch(() => ({}))) as { pagina?: string };
  const g = descifrar<Guardado>((await cookies()).get("mk_paginas")?.value);
  if (!g || g.exp < Date.now()) return NextResponse.json({ error: "La conexión venció. Conecta de nuevo." }, { status: 400 });
  const p = g.paginas.find((x) => x.id === pagina);
  if (!p) return NextResponse.json({ error: "Página no encontrada" }, { status: 400 });
  // Como el administrador que conecta: no depende del secreto del sitio.
  const { error } = await sb.rpc("mk_guardar_conexion", { p_secreto: SECRETO(), p_negocio: g.negocio, p_page_id: p.id, p_page_nombre: p.nombre, p_token: p.token, p_ig_id: p.ig, p_ig_usuario: p.igUsuario });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const res = NextResponse.json({ ok: true, pagina: p.nombre, instagram: p.igUsuario });
  res.cookies.delete({ name: "mk_paginas", path: "/api/marketing", ...dominioGalleta(req) });
  res.cookies.delete({ name: "mk_lista", path: "/", ...dominioGalleta(req) });
  return res;
}
