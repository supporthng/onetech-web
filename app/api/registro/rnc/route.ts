import { NextResponse } from "next/server";

export const runtime = "nodejs";

// El padrón de la DGII vive en la nube de FactPOS (se actualiza cada mes).
// La consulta es exacta: un RNC o una cédula a la vez, solo nombre y estado.
const NUBE = process.env.PADRON_URL || "https://qmbgdcrswmqddlzrwdcx.supabase.co";
const LLAVE = process.env.PADRON_LLAVE || "sb_publishable_S5h-XintK5VY2DJjRtuLAw_st9FILPw";

// Freno por dirección: 20 consultas cada 10 minutos.
const usos = new Map<string, number[]>();
function frenar(ip: string) {
  const ahora = Date.now(), lista = (usos.get(ip) ?? []).filter((t) => ahora - t < 600_000);
  lista.push(ahora); usos.set(ip, lista);
  if (usos.size > 5000) usos.clear();
  return lista.length > 20;
}

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (frenar(ip)) return NextResponse.json({ error: "Demasiadas consultas. Espera unos minutos." }, { status: 429 });
  const n = (new URL(req.url).searchParams.get("n") ?? "").replace(/\D/g, "");
  if (n.length !== 9 && n.length !== 11) return NextResponse.json({ error: "El RNC lleva 9 dígitos y la cédula 11." }, { status: 400 });
  try {
    const r = await fetch(`${NUBE}/rest/v1/rpc/rnc_publico`, {
      method: "POST", headers: { apikey: LLAVE, "Content-Type": "application/json" },
      body: JSON.stringify({ numero: n }), signal: AbortSignal.timeout(6000), cache: "no-store",
    });
    if (!r.ok) throw new Error(String(r.status));
    const [c] = (await r.json()) as { rnc: string; nombre: string; nombre_comercial: string | null; estado: string | null }[];
    if (!c) return NextResponse.json({ encontrado: false });
    return NextResponse.json({ encontrado: true, nombre: c.nombre, comercial: c.nombre_comercial, estado: c.estado });
  } catch {
    return NextResponse.json({ error: "No pudimos consultar el padrón ahora. Escribe el nombre y sigue." }, { status: 502 });
  }
}
