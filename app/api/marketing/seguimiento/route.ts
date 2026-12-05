import { NextResponse } from "next/server";
import { procesarSeguimientos } from "@/lib/redes";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Lo llama la base de datos cada hora: Valeria escribe una vez a quien no contestó en ~20 horas. Cada conversación recibe un solo seguimiento. */
export async function POST() {
  try { return NextResponse.json({ enviados: await procesarSeguimientos() }); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
