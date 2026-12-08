import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { valeriaEquipo, type MensajeEquipo } from "@/lib/valeria-equipo";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Valeria para el equipo: solo administradores del portal (token de su sesión). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo para el equipo de Onetech" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { mensajes?: MensajeEquipo[] };
  const mensajes = (b.mensajes ?? []).filter((m) => m && (m.rol === "usuario" || m.rol === "agente") && typeof m.texto === "string");
  if (mensajes.at(-1)?.rol !== "usuario") return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  try {
    return NextResponse.json({ texto: await valeriaEquipo(sb, mensajes) });
  } catch (e) {
    console.error("valeria-equipo", (e as Error).message);
    return NextResponse.json({ texto: "No pude responder ahora. Intenta de nuevo en un momento." }, { status: 500 });
  }
}
