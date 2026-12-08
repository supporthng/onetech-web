import { NextResponse, after } from "next/server";
import { SECRETO, servidor } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";

export const runtime = "nodejs";

const usos = new Map<string, number[]>();
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Recibe un testimonio desde onetechrd.com/opinion. Queda pendiente hasta que el equipo lo apruebe en el portal. */
export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  const ahora = Date.now(), lista = (usos.get(ip) ?? []).filter((t) => ahora - t < 3_600_000);
  lista.push(ahora); usos.set(ip, lista);
  if (lista.length > 5) return NextResponse.json({ error: "Ya recibimos tu opinión. ¡Gracias!" }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const t = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
  const datos = { nombre: t(b.nombre, 80), negocio: t(b.negocio, 120), sistema: t(b.sistema, 30), estrellas: Math.max(1, Math.min(5, Number(b.estrellas) || 5)), texto: String(b.texto ?? "").trim().slice(0, 800), telefono: t(b.telefono, 20), permiso: b.permiso === true };
  if (datos.nombre.length < 2 || datos.texto.length < 10) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  const { error } = await servidor().rpc("mk_testimonio_nuevo", { p_secreto: SECRETO(), p_datos: datos });
  if (error) return NextResponse.json({ error: "No pudimos guardarla" }, { status: 500 });
  after(() => avisarVentas(`⭐ Nuevo testimonio de ${datos.nombre} (${datos.estrellas}/5)`,
    `<p><b>${esc(datos.nombre)}</b>${datos.negocio ? ` · ${esc(datos.negocio)}` : ""}${datos.sistema ? ` · ${esc(datos.sistema)}` : ""} · ${"★".repeat(datos.estrellas)}</p><blockquote>${esc(datos.texto)}</blockquote>
     <p>${datos.permiso ? "Autorizó publicarlo." : "<b>No</b> autorizó publicarlo."} Apruébalo en el portal para que Valeria lo use en las redes.</p>
     <p><a href="https://portal.onetechrd.com/?pestana=marketing">Abrir Marketing en el portal</a></p>`));
  return NextResponse.json({ ok: true });
}
