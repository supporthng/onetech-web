import { NextResponse } from "next/server";
import { SECRETO, publicar, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Lo llama la base de datos cada 10 minutos: publica las aprobadas cuya hora llegó. */
async function correr() {
  const { data, error } = await servidor().rpc("mk_tomar", { p_secreto: SECRETO(), p_id: null });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = [];
  for (const t of data ?? []) r.push(await publicar(t));
  return NextResponse.json({ publicadas: r.filter((x) => x.ok).length, errores: r.filter((x) => !x.ok).length });
}
export const POST = correr;
export const GET = correr;
