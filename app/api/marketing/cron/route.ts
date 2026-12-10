import { NextResponse } from "next/server";
import { MAX_INTENTOS, SECRETO, publicar, servidor, type Tarea } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";
import { revisarConexiones } from "@/lib/marketing-conexion";
import { promocionesProgramadas } from "@/lib/meta-anuncios";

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
  // Lo que se publicó y tenía una promoción programada: se promociona ahora.
  const promocionadas = await promocionesProgramadas().catch(() => 0);
  // Lo detenido por la pausa o por el tope del día: un correo al día por negocio.
  const { data: retenidas } = await servidor().rpc("mk_retenidas", { p_secreto: SECRETO() });
  for (const x of (retenidas ?? []) as { negocio: string; motivo: "pausa" | "tope"; cuantas: number }[]) {
    await avisarVentas(x.motivo === "pausa" ? `⏸️ Valeria está en pausa · ${x.cuantas} publicaciones esperando` : `✋ Valeria llegó al tope del día · ${x.cuantas} publicaciones esperando`,
      `<p>${x.negocio}: ${x.cuantas} publicaciones aprobadas ya pasaron su hora y no salieron porque ${x.motivo === "pausa" ? "la publicación automática está en pausa" : "se llegó al máximo de publicaciones por día"}.</p>
      <p>Lo que tenga más de 2 días de atraso ya no sale solo. Puedes ${x.motivo === "pausa" ? "quitar la pausa" : "subir el máximo por día"} o tocar «Publicar ahora» en las que quieras.</p>
      <p><a href="https://portal.onetechrd.com/?pestana=marketing">Abrir Marketing en el portal</a></p>`).catch(() => {});
  }
  // Una vez al día: la conexión con Meta sigue viva (si no, aviso antes de que falle una publicación).
  const conexiones = await revisarConexiones().catch(() => ({ revisadas: 0, caidas: 0 }));
  return NextResponse.json({ conexiones, promocionadas, publicadas: r.filter((x) => x.ok).length, errores: r.filter((x) => !x.ok).length });
}
export const POST = correr;
export const GET = correr;
