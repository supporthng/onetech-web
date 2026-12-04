import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { crearFestivos } from "@/lib/marketing-festivos";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Crea los borradores de felicitación de las fechas especiales de los próximos días (por defecto 60). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { negocio, dias = 60 } = (await req.json().catch(() => ({}))) as { negocio?: string; dias?: number };
  if (!negocio) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  const hoy = new Date(Date.now() - 4 * 3600000).toISOString().slice(0, 10);
  const hasta = new Date(Date.now() + Math.min(dias, 366) * 86400000).toISOString().slice(0, 10);
  const { data: n } = await sb.from("mk_negocios").select("nombre").eq("id", negocio).maybeSingle();
  try {
    const publicaciones = await crearFestivos(sb, negocio, hoy, hasta, n?.nombre ?? "Onetech");
    return NextResponse.json({ publicaciones });
  } catch (e) {
    return NextResponse.json({ error: `No se pudieron crear: ${(e as Error).message}` }, { status: 502 });
  }
}
