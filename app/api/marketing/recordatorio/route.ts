import { NextResponse } from "next/server";
import { SECRETO, servidor } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";

export const runtime = "nodejs";

/** Lunes y jueves: si hay publicaciones del agente esperando aprobación, avisa para que la semana no se pierda. */
export async function POST() {
  const { data, error } = await servidor().rpc("mk_borradores_pendientes", { p_secreto: SECRETO() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const filas = (data ?? []) as { negocio: string; total: number; primera: string }[];
  for (const f of filas) {
    const cuando = new Date(f.primera).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
    await avisarVentas(`⏰ ${f.total} publicaciones de ${f.negocio} esperan tu aprobación`,
      `<p>Hola 👋 Tienes <b>${f.total}</b> publicaciones listas que no salen hasta que las apruebes. La primera es el <b>${cuando}</b>.</p><p><a href="https://portal.onetechrd.com/?pestana=marketing">Revisarlas y aprobarlas</a></p><p style="color:#888">Si prefieres que salgan solas, en Marketing → 🤖 Agente elige «Publica solo».</p>`);
  }
  return NextResponse.json({ avisos: filas.length });
}
