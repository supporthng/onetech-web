import { publico } from "@/lib/tienda";
import { crearReel, crearReelSimple, type GuionReel } from "@/lib/reel";

export const runtime = "nodejs";
export const maxDuration = 120;

/** El video de un Reel: se arma al pedirlo (Meta lo descarga al publicar) y queda en caché. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id.replace(/\.mp4$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrado", { status: 404 });
  const { data } = await publico().rpc("mk_pub_imagen", { p_id: id });
  const p = (data as { tema: string; texto: string; guion?: GuionReel | null }[] | null)?.[0];
  if (!p) return new Response("No encontrado", { status: 404 });
  const variante = parseInt(id.slice(0, 6), 16);
  // Si el de 4 escenas falla (memoria o tiempo del servidor), sale el sencillo: el reel no se queda sin publicar.
  let mp4: Uint8Array, version = "escenas";
  try { mp4 = await crearReel(p.tema, p.texto ?? "", variante, p.guion ?? null, new URL(req.url).origin); }
  catch (e) {
    console.error("reel 4 escenas", (e as Error).message);
    try { mp4 = await crearReelSimple(p.tema, variante); version = `sencillo (${(e as Error).message.slice(0, 120).replace(/[^\x20-\x7E]/g, " ")})`; }
    catch (e2) { return Response.json({ error: (e2 as Error).message.slice(0, 300), primero: (e as Error).message.slice(0, 300) }, { status: 500 }); }
  }
  const cabeceras = { "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=86400, s-maxage=604800", "X-Reel": version };
  // El iPhone (Safari) solo reproduce un video si el servidor responde por partes (206); sin eso, sale el ícono tachado.
  const rango = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (rango && (rango[1] || rango[2])) {
    const total = mp4.length;
    let inicio = rango[1] ? Number(rango[1]) : Math.max(0, total - Number(rango[2]));
    let fin = rango[1] && rango[2] ? Math.min(Number(rango[2]), total - 1) : total - 1;
    if (inicio >= total || inicio > fin) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    inicio = Math.max(0, inicio); fin = Math.max(inicio, fin);
    return new Response(Buffer.from(mp4.subarray(inicio, fin + 1)), { status: 206, headers: { ...cabeceras, "Content-Length": String(fin - inicio + 1), "Content-Range": `bytes ${inicio}-${fin}/${total}` } });
  }
  return new Response(Buffer.from(mp4), { headers: { ...cabeceras, "Content-Length": String(mp4.length) } });
}
