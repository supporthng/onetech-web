import { publico } from "@/lib/tienda";
import { imagenFestiva, imagenHistoria, productoDe, titularVisual, zonaFoto } from "@/lib/imagen-marca";
import { capturaMarketing } from "@/lib/capturas-marketing";
import { esPresentacion, imagenOnetech, imagenPresentacion } from "@/lib/imagen-presentacion";
import { imagenLamina, laminasDe } from "@/lib/imagen-carrusel";

/** Estilos que no gastan crédito de imágenes, en el orden en que rota el agente: pantalla real (dos veces), editorial y minimalista. */
const GRATIS = [4, 1, 4, 3];

export const runtime = "nodejs";

/** Imagen de una publicación que armó el agente: se dibuja con los estilos de la marca a partir del texto, sin IA de imagen
 *  (pantalla real con captura auténtica del producto, editorial o minimalista). */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = (await ctx.params).id.replace(/\.png$/, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrada", { status: 404 });
  const { data } = await publico().rpc("mk_pub_imagen", { p_id: id });
  const p = (data as { tema: string; texto: string; formato: string; festivo: string | null; fecha: string; prompt_imagen: string; guion: unknown }[] | null)?.[0];
  if (!p) return new Response("No encontrada", { status: 404 });
  // Carrusel: cada lámina es ?lamina=N (sin el parámetro, la portada).
  const laminas = p.formato === "feed" ? laminasDe(p.guion) : null;
  if (laminas) {
    const png = await imagenLamina(laminas, Number(new URL(req.url).searchParams.get("lamina")) || 0, p.tema, p.texto);
    return new Response(Buffer.from(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
  }
  const variante = parseInt(id.slice(0, 6), 16);
  const historia = p.formato === "historia";
  // Presentaciones del lanzamiento y piezas de Onetech sin un producto: diseños propios, llenos (feed 4:5, historia 9:16).
  const presentacion = !p.festivo && esPresentacion(p.tema);
  const deOnetech = !p.festivo && !presentacion && !productoDe(`${p.tema} ${p.texto}`);
  const png = presentacion ? await imagenPresentacion(p.tema, historia)
    : deOnetech ? await imagenOnetech(p.tema, p.texto, historia)
    : p.festivo
    ? await imagenFestiva(p.tema, new Date(new Date(p.fecha).getTime() - 4 * 3600000).toISOString().slice(0, 10), p.prompt_imagen.length < 90 ? p.prompt_imagen : "")
    : await (async () => {
        const estilo = GRATIS[variante % GRATIS.length];
        const cuadrada = p.formato !== "historia";
        const producto = productoDe(`${p.tema} ${p.texto}`);
        const captura = producto && zonaFoto(estilo, cuadrada).estilo === "pantalla" ? await capturaMarketing(req.url, producto, p.tema, variante) : undefined;
        return imagenHistoria(titularVisual(p.tema), `${p.tema} ${p.texto}`, captura, estilo, cuadrada);
      })();
  return new Response(Buffer.from(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
