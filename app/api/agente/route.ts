import { NextResponse } from "next/server";
import { conversar, type Conversar } from "@/lib/valeria";

export const runtime = "nodejs";
export const maxDuration = 60;


// Freno sencillo por dirección: 40 mensajes cada 10 minutos.
const usos = new Map<string, number[]>();
function frenar(ip: string) {
  const ahora = Date.now(), lista = (usos.get(ip) ?? []).filter((t) => ahora - t < 600_000);
  lista.push(ahora); usos.set(ip, lista);
  if (usos.size > 5000) usos.clear();
  return lista.length > 40;
}

/** Las apps (FactPOS, FactServi, Prezcio) llaman desde su propio dominio o desde la red de la tienda. */
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
export function OPTIONS() { return new NextResponse(null, { status: 204, headers: CORS }); }
const responder = (d: unknown, status = 200) => NextResponse.json(d, { status, headers: CORS });


export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (frenar(ip)) return responder({ texto: "Estás escribiendo muy rápido. Espera un momento o escríbenos por WhatsApp.", acciones: [] }, 429);
  const b = (await req.json().catch(() => ({}))) as Conversar;
  const ultimo = (b.mensajes ?? []).at(-1);
  if (!ultimo || ultimo.rol !== "usuario" || typeof ultimo.texto !== "string") return responder({ error: "Falta el mensaje" }, 400);
  const { error: _e, ...r } = await conversar({ ...b, canal: undefined });
  return responder(r);
}
