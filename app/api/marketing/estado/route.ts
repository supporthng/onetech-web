import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { SECRETO, adminDe } from "@/lib/marketing";

export const runtime = "nodejs";

/**
 * Para el administrador: qué le falta al sitio para publicar solo (sin mostrar ningún valor).
 * Con { registrar: true } guarda la huella de la clave que tiene el sitio en Vercel, para que la base la reconozca.
 */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { registrar } = (await req.json().catch(() => ({}))) as { registrar?: boolean };
  if (registrar && SECRETO().length >= 24) {
    const { error } = await sb.rpc("registrar_secreto_hash", { p_hash: createHash("sha256").update(SECRETO()).digest("hex") });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const { data } = await sb.rpc("secreto_valido", { p: SECRETO() });
  return NextResponse.json({ secreto: !!data, secretoConfigurado: !!SECRETO(), secretoCorto: !!SECRETO() && SECRETO().length < 24, meta: !!(process.env.META_APP_ID && process.env.META_APP_SECRET) });
}
