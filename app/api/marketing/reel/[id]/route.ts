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
  return new Response(Buffer.from(mp4), { headers: { "Content-Type": "video/mp4", "Content-Length": String(mp4.length), "Cache-Control": "public, max-age=86400, s-maxage=604800", "X-Reel": version } });
}
