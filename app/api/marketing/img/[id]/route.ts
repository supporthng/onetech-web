import { publico } from "@/lib/tienda";
import { imagenFestiva, imagenHistoria, imagenMarca } from "@/lib/imagen-marca";

export const runtime = "nodejs";

/** Imagen de una publicación que armó el agente: se dibuja con la marca a partir del texto (gratis, sin IA de imagen). */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id.replace(/\.png$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrada", { status: 404 });
  const { data } = await publico().rpc("mk_pub_imagen", { p_id: id });
  const p = (data as { tema: string; texto: string; formato: string; festivo: string | null; fecha: string; prompt_imagen: string }[] | null)?.[0];
  if (!p) return new Response("No encontrada", { status: 404 });
  const variante = parseInt(id.slice(0, 6), 16);
  const png = p.festivo
    ? await imagenFestiva(p.tema, new Date(new Date(p.fecha).getTime() - 4 * 3600000).toISOString().slice(0, 10), p.prompt_imagen.length < 90 ? p.prompt_imagen : "")
    : p.formato === "historia" ? await imagenHistoria(p.texto || p.tema, p.tema, undefined, variante) : await imagenMarca(p.tema, p.texto, variante);
  return new Response(Buffer.from(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
