import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { correrAgente } from "@/lib/marketing-agente";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Lo llama la base de datos los domingos; desde el portal, «Planificar ahora» lo corre para un negocio. Solo planifica lo que falta, así que llamarlo de más no repite nada. */
export async function POST(req: Request) {
  const { forzar } = (await req.json().catch(() => ({}))) as { forzar?: string };
  if (forzar && !(await adminDe(req))) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  try { return NextResponse.json(await correrAgente(forzar)); }
  catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
