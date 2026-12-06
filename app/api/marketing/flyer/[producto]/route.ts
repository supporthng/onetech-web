import sharp from "sharp";
import { FLYERS, flyer, fotoFlyer, type Flyer } from "@/lib/flyer";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Flyer para redes: /api/marketing/flyer/factpos (PNG) o /api/marketing/flyer/factpos.jpg */
export async function GET(_req: Request, ctx: { params: Promise<{ producto: string }> }) {
  const crudo = (await ctx.params).producto;
  const slug = crudo.replace(/\.(png|jpg)$/, "") as Flyer;
  if (!(slug in FLYERS)) return new Response("No encontrado", { status: 404 });
  const png = await flyer(slug, await fotoFlyer(slug));
  const jpg = crudo.endsWith(".jpg");
  const cuerpo = jpg ? await sharp(png).jpeg({ quality: 90 }).toBuffer() : Buffer.from(png);
  return new Response(new Uint8Array(cuerpo), { headers: {
    "Content-Type": jpg ? "image/jpeg" : "image/png",
    "Content-Disposition": `inline; filename="flyer-${slug}.${jpg ? "jpg" : "png"}"`,
    "Cache-Control": "public, max-age=600, s-maxage=3600",
  } });
}
