import { NextResponse } from "next/server";
import { equipoDe } from "@/lib/marketing";
import { CONTACTO_NOMBRE } from "@/lib/propuestas";
import { valeriaEquipo, type MensajeEquipo } from "@/lib/valeria-equipo";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Valeria para el equipo: administradores del portal (token de su sesión). Ventas no ve el marketing. */
export async function POST(req: Request) {
  const eq = await equipoDe(req);
  if (!eq) return NextResponse.json({ error: "Solo para el equipo de Onetech" }, { status: 401 });
  const { sb, total } = eq;
  const b = (await req.json().catch(() => ({}))) as { mensajes?: MensajeEquipo[] };
  const mensajes = (b.mensajes ?? []).filter((m) => m && (m.rol === "usuario" || m.rol === "agente") && typeof m.texto === "string");
  if (mensajes.at(-1)?.rol !== "usuario") return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  // Su nombre para que Valeria lo trate por él: el del perfil de la cuenta o, si no hay, el del correo.
  // El cliente no guarda sesión: hay que pasarle el token para leer el usuario.
  const { data: u } = await sb.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const meta = (u.user?.user_metadata ?? {}) as Record<string, unknown>;
  const crudo = String(meta.nombre ?? meta.full_name ?? meta.name ?? "").trim() || (total ? CONTACTO_NOMBRE : "") || (u.user?.email ?? "").split("@")[0].replace(/[._\d-]+/g, " ").trim();
  const nombre = crudo ? crudo.split(/\s+/)[0].replace(/^./, (c) => c.toUpperCase()).slice(0, 30) : undefined;
  try {
    return NextResponse.json({ texto: await valeriaEquipo(sb, mensajes, nombre, total) });
  } catch (e) {
    console.error("valeria-equipo", (e as Error).message);
    return NextResponse.json({ texto: "No pude responder ahora. Intenta de nuevo en un momento." }, { status: 500 });
  }
}
