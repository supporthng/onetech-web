import { NextResponse } from "next/server";
import { SECRETO, adminDe } from "@/lib/marketing";

export const runtime = "nodejs";

/** Para el administrador: qué le falta al sitio para publicar solo (sin mostrar ningún valor). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { data } = await sb.rpc("secreto_valido", { p: SECRETO() });
  return NextResponse.json({ secreto: !!data, secretoConfigurado: !!SECRETO(), meta: !!(process.env.META_APP_ID && process.env.META_APP_SECRET) });
}
