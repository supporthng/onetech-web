import { NextResponse } from "next/server";
import { actualizarMetricas } from "@/lib/marketing-metricas";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Lo llama la base de datos cada noche: actualiza las métricas de lo publicado. Solo lee de Meta, así que llamarlo de más no cambia nada. */
export async function POST() {
  try { return NextResponse.json({ actualizadas: await actualizarMetricas() }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
