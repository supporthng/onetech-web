import { publico } from "@/lib/tienda";
import { crearReel } from "@/lib/reel";

export const runtime = "nodejs";
export const maxDuration = 120;

/** El video de un Reel: se arma al pedirlo (Meta lo descarga al publicar) y queda en caché. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id.replace(/\.mp4$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrado", { status: 404 });
  const { data } = await publico().rpc("mk_pub_imagen", { p_id: id });
  const p = (data as { tema: string; texto: string }[] | null)?.[0];
  if (!p) return new Response("No encontrado", { status: 404 });
  const mp4 = await crearReel(p.tema, "", parseInt(id.slice(0, 6), 16));
  return new Response(Buffer.from(mp4), { headers: { "Content-Type": "video/mp4", "Content-Length": String(mp4.length), "Cache-Control": "public, max-age=86400, s-maxage=604800" } });
}
