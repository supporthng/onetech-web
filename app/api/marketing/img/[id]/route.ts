import { publico } from "@/lib/tienda";
import { imagenFestiva, imagenHistoria, productoDe, titularVisual, zonaFoto } from "@/lib/imagen-marca";
import { capturaMarketing } from "@/lib/capturas-marketing";
import { esPresentacion, imagenOnetech, imagenPresentacion } from "@/lib/imagen-presentacion";
import { imagenLamina, laminasDe } from "@/lib/imagen-carrusel";
import { CAJA, LECTOR, PERSONAS_RD } from "@/lib/escenas";
import { IMAGEN_IA, SECRETO, generarFoto } from "@/lib/marketing";

/** Estilos que no usan foto (respaldo si la foto con IA no sale): pantalla real (dos veces), editorial y minimalista. */
const GRATIS = [4, 1, 4, 3];
/** Estilos con foto de personas, en el orden en que rota el agente: premium, dinámico, premium y pantalla real. */
const CON_FOTO = [0, 2, 0, 4];
export const maxDuration = 90;

const ESCENAS: Record<string, string> = {
  FactHome: "Dominican furniture and appliance showroom, sales advisor helping a family with financing on a computer.",
  FactServi: "Dominican field service technician using a tablet, service vehicle and professional tools. Never a retail checkout or cash register.",
  Prezcio: LECTOR,
  FactPOS: CAJA,
};

/** La foto de personas de la publicación: la guardada o, la primera vez, una nueva (gratis con Cloudflare) que se guarda. */
async function fotoDe(nota: { foto: string }, id: string, p: { tema: string; texto: string; prompt_imagen: string }, producto: string | null, encuadre: string, proporcion: `${number}:${number}`) {
  const sb = publico();
  const { data } = await sb.rpc("mk_foto_leer", { p_secreto: SECRETO(), p_id: id });
  const guardada = (data as { datos: string; tipo: string }[] | null)?.[0];
  if (guardada) { nota.foto = "guardada"; return { datos: new Uint8Array(Buffer.from(guardada.datos, "base64")), tipo: guardada.tipo }; }
  if (!IMAGEN_IA) { nota.foto = "ia apagada"; return undefined; }
  const escena = (producto && ESCENAS[producto]) || "Dominican small business owner at work in a real local shop or office.";
  const prompt = `Documentary commercial photograph in a real business in the Dominican Republic. ${escena} ${p.prompt_imagen ? `Scene: ${p.prompt_imagen.slice(0, 500)}.` : ""} The headline determines the mood: «${p.tema}». Natural expressions, candid everyday gestures, natural ambient light, realistic anatomy and hands, moderate colors, 35mm lens. ${encuadre} Screens seen from the side, not readable. No text, no letters, no logos, no watermarks. ${PERSONAS_RD}`;
  try {
    const f = await generarFoto({ prompt, aspectRatio: proporcion, uso: "imagen" });
    const g = await sb.rpc("mk_foto_guardar", { p_secreto: SECRETO(), p_id: id, p_datos: Buffer.from(f.datos).toString("base64"), p_tipo: f.tipo });
    nota.foto = g.error ? `nueva, sin guardar: ${g.error.message}` : "nueva";
    return f;
  } catch (e) { nota.foto = `error: ${(e as Error).message}`; console.warn(`[img] sin foto para ${id}:`, (e as Error).message); return undefined; }
}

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
  const cuadrada = p.formato !== "historia";
  // Con foto de personas (si sale); si no, los diseños sin foto de siempre.
  const nota = { foto: "sin foto (estilo)" };
  const conFoto = !presentacion && !p.festivo ? await (async () => {
    const estilo = CON_FOTO[variante % CON_FOTO.length];
    const z = zonaFoto(estilo, cuadrada);
    const producto = productoDe(`${p.tema} ${p.texto}`) ?? null;
    if (z.estilo === "pantalla" && producto) { const c = await capturaMarketing(req.url, producto, p.tema, variante); return c ? imagenHistoria(titularVisual(p.tema), `${p.tema} ${p.texto}`, c, estilo, cuadrada) : null; }
    if (!z.proporcion) return null;
    const foto = await fotoDe(nota, id, p, producto, z.encuadre ?? "", z.proporcion);
    return foto ? imagenHistoria(titularVisual(p.tema), `${p.tema} ${p.texto}`, foto, estilo, cuadrada) : null;
  })() : null;
  const png = conFoto ? conFoto
    : presentacion ? await imagenPresentacion(p.tema, historia)
    : deOnetech ? await imagenOnetech(p.tema, p.texto, historia)
    : p.festivo
    ? await imagenFestiva(p.tema, new Date(new Date(p.fecha).getTime() - 4 * 3600000).toISOString().slice(0, 10), p.prompt_imagen.length < 90 ? p.prompt_imagen : "")
    : await (async () => {
        const estilo = GRATIS[variante % GRATIS.length];
        const producto = productoDe(`${p.tema} ${p.texto}`);
        const captura = producto && zonaFoto(estilo, cuadrada).estilo === "pantalla" ? await capturaMarketing(req.url, producto, p.tema, variante) : undefined;
        return imagenHistoria(titularVisual(p.tema), `${p.tema} ${p.texto}`, captura, estilo, cuadrada);
      })();
  // X-Foto dice qué pasó con la foto (para revisar sin entrar a los registros del servidor).
  return new Response(Buffer.from(png), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=3600, s-maxage=86400", "X-Foto": nota.foto.replace(/[^\x20-\x7E]/g, " ").slice(0, 200) } });
}
