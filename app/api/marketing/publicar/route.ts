import { NextResponse } from "next/server";
import { SECRETO, adminDe, publicar, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Publica ya una publicación. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const { data, error } = await servidor().rpc("mk_tomar", { p_secreto: SECRETO(), p_id: id });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const t = (data ?? [])[0];
  if (!t) return NextResponse.json({ error: "Esa publicación ya se publicó o se está publicando." }, { status: 409 });
  const r = await publicar(t);
  return NextResponse.json(r, { status: r.ok ? 200 : 502 });
}
