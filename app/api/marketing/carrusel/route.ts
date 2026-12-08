import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { imagenMarca } from "@/lib/imagen-marca";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!await adminDe(req)) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const marcas = ["Onetech", "FactPOS", "FactHome", "FumiPOS", "Prezcio"];
  if (!body || !marcas.includes(body.producto) || !Array.isArray(body.laminas) || body.laminas.length < 3 || body.laminas.length > 6 || !body.laminas.every((x: unknown) => typeof x === "string" && x.trim().length > 0 && x.length <= 90))
    return NextResponse.json({ error: "Selecciona un producto y escribe entre 3 y 6 titulares de hasta 90 caracteres." }, { status: 400 });
  try {
    const imagenes: string[] = [];
    for (const [i, titular] of (body.laminas as string[]).entries()) {
      const datos = await imagenMarca(titular.trim(), body.producto, i);
      imagenes.push("data:image/png;base64," + Buffer.from(datos).toString("base64"));
    }
    return NextResponse.json({ imagenes }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "No se pudieron generar las láminas." }, { status: 500 });
  }
}
