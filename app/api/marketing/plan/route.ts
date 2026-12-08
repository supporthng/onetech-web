import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { planear, type Perfil } from "@/lib/marketing-plan";
import { crearFestivos } from "@/lib/marketing-festivos";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Genera un plan de publicaciones con la IA y lo guarda como borradores. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { negocio, desde, cantidad = 5, historias = 0, enfoque = "estrategia", indicaciones = "", duracion } = (await req.json().catch(() => ({}))) as { negocio?: string; desde?: string; cantidad?: number; historias?: number; enfoque?: string; indicaciones?: string; duracion?: number };
  if (duracion !== undefined && (!Number.isInteger(duracion) || duracion < 3 || duracion > 30)) return NextResponse.json({ error: "Duración de 3 a 30 días." }, { status: 400 });
  if (!negocio || !desde) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  if ((Number(cantidad) || 0) + (Number(historias) || 0) === 0) return NextResponse.json({ error: "Elige cuántas publicaciones o historias crear." }, { status: 400 });
  const { data: p } = await sb.from("mk_negocios").select("*").eq("id", negocio).maybeSingle();
  if (!p) return NextResponse.json({ error: "Negocio no encontrado" }, { status: 404 });
  const { data: previas } = await sb.from("mk_publicaciones").select("tema").eq("negocio_id", negocio).order("fecha", { ascending: false }).limit(20);
  const { data: campanas } = await sb.from("mk_campanas").select("palabra, sistema").eq("negocio_id", negocio).eq("activa", true);
  try {
    const { filas, fin } = await planear(p as Perfil, { desde, cantidad: Number(cantidad) || 0, historias: Number(historias) || 0, enfoque, indicaciones, duracion, previas: (previas ?? []).map((x) => x.tema), campanas: duracion ? [] : campanas ?? [] });
    const { data, error } = await sb.from("mk_publicaciones").insert(filas).select();
    if (error) throw error;
    // Las fechas especiales del período llevan su felicitación con Valeria.
    const extra = duracion ? [] : await crearFestivos(sb, negocio, desde, fin, p.nombre).catch(() => []);
    return NextResponse.json({ publicaciones: [...(data ?? []), ...extra] });
  } catch (e) {
    return NextResponse.json({ error: `La IA no pudo crear el plan: ${(e as Error).message}` }, { status: 502 });
  }
}
