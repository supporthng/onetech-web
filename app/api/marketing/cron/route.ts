import { NextResponse } from "next/server";
import { MAX_INTENTOS, SECRETO, publicar, servidor, type Tarea } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Lo llama la base de datos cada 10 minutos: publica las aprobadas cuya hora llegó y reintenta las que fallaron
 *  (hasta MAX_INTENTOS, solo en la red que falló). Al último fallo avisa por correo. */
async function correr() {
  const { data, error } = await servidor().rpc("mk_tomar", { p_secreto: SECRETO(), p_id: null });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = [];
  for (const t of (data ?? []) as (Tarea & { intentos: number })[]) {
    const x = await publicar(t);
    r.push(x);
    if (!x.ok && (t.intentos ?? 0) + 1 >= MAX_INTENTOS) {
      const esc = (v: string) => v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
      await avisarVentas("⚠️ Valeria no pudo publicar", `<p>Lo intenté ${MAX_INTENTOS} veces y no salió:</p><p><b>${esc(t.texto.slice(0, 140))}</b></p>
        <p>Motivo: ${esc(x.error ?? "desconocido")}</p>${Object.keys(x.resultado ?? {}).length ? `<p>Ya salió en: ${Object.keys(x.resultado!).join(" y ")}. Solo faltó lo demás.</p>` : ""}
        <p><a href="https://portal.onetechrd.com/?pestana=marketing">Revisar en el portal</a> y toca «Publicar ahora» cuando esté resuelto.</p>`).catch(() => {});
    }
  }
  return NextResponse.json({ publicadas: r.filter((x) => x.ok).length, errores: r.filter((x) => !x.ok).length });
}
export const POST = correr;
export const GET = correr;
