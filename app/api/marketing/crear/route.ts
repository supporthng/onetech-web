import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { crearPublicacion, type Crear } from "@/lib/marketing-crear";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Crear una pieza con Valeria a partir de una idea (app de Valeria). Solo el dueño (administrador total). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo el dueño puede crear publicaciones" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Partial<Crear>;
  const formato = b.formato === "historia" || b.formato === "reel" ? b.formato : "feed";
  try {
    return NextResponse.json({ publicacion: await crearPublicacion(sb, { idea: String(b.idea ?? ""), formato, fecha: b.fecha ?? null, aprobar: !!b.aprobar }) });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
