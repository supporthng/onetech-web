import { NextResponse } from "next/server";
import { generateImage } from "ai";
import { IMAGEN_IA, MODELO_IMAGEN, adminDe } from "@/lib/marketing";
import { imagenFestiva, imagenHistoria, imagenMarca, titularHistoria } from "@/lib/imagen-marca";
import { SUPABASE_URL } from "@/lib/tienda";

import { CAJA, FACTPOS, LECTOR, PREZCIO } from "@/lib/escenas";

export const runtime = "nodejs";

/** Los lectores de Prezcio son equipos pequeños de 5 y 7 pulgadas pegados en las columnas del supermercado, no quioscos grandes. */
/** FactPOS se vende a supermercados, minimarkets y licorerías: la imagen no debe parecer un colmado pequeño. */
export const maxDuration = 120;

/** Genera la imagen de una publicación, la sube al almacenamiento público y la guarda. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id, prompt, tipo } = (await req.json().catch(() => ({}))) as { id?: string; prompt?: string; tipo?: "foto" | "tarjeta" };
  const { data: p } = await sb.from("mk_publicaciones").select("id, negocio_id, prompt_imagen, tema, texto, imagen, imagenes, formato, festivo, fecha, mk_negocios(estilo_imagen)").eq("id", id ?? "").maybeSingle();
  if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  const estilo = (p as unknown as { mk_negocios: { estilo_imagen: string } }).mk_negocios.estilo_imagen;
  const descripcion = (prompt ?? p.prompt_imagen).trim();
  const guardar = async (datos: Uint8Array, tipo: string) => {
    const ruta = `${p.negocio_id}/${p.id}-${Date.now()}.${tipo.includes("jpeg") ? "jpg" : tipo.split("/")[1] || "png"}`;
    const { error } = await sb.storage.from("marketing").upload(ruta, Buffer.from(datos), { contentType: tipo, upsert: false });
    if (error) throw error;
    const url = `${SUPABASE_URL}/storage/v1/object/public/marketing/${ruta}`;
    // Se guardan todas: «Anterior» permite volver a una imagen que gustaba más.
    const previas = (p.imagenes as string[] | null)?.length ? (p.imagenes as string[]) : p.imagen ? [p.imagen as string] : [];
    await sb.from("mk_publicaciones").update({ imagen: url, imagenes: [...previas, url].slice(-12), prompt_imagen: descripcion, actualizado: new Date().toISOString() }).eq("id", p.id);
    return NextResponse.json({ imagen: url });
  };
  const historia = p.formato === "historia";
  const contexto = `${p.tema} ${p.texto} ${descripcion}`;
  const extra = PREZCIO.test(contexto) ? ` ${LECTOR}` : FACTPOS.test(contexto) ? ` ${CAJA}` : "";
  try {
    // Fecha especial: Valeria vestida para el día felicita con la marca.
    if (p.festivo) {
      const dia = new Date(new Date(p.fecha as string).getTime() - 4 * 3600000).toISOString().slice(0, 10);
      return await guardar(await imagenFestiva(p.tema, dia, (p.prompt_imagen as string | null)?.length && (p.prompt_imagen as string).length < 90 ? (p.prompt_imagen as string) : ""), "image/png");
    }
    // «Tarjeta con texto»: el gancho (tema) en grande con la marca, ideal para tips y mensajes.
    if (tipo === "tarjeta" && !historia) return await guardar(await imagenMarca(p.tema, p.texto, Math.floor(Date.now() / 1000)), "image/png");
    if (historia) {
      // Historia: foto vertical de fondo (si hay crédito de IA) y la frase escrita encima con la marca.
      let fondo: { datos: Uint8Array; tipo: string } | undefined;
      if (IMAGEN_IA) {
        try {
          const r = await generateImage({ model: MODELO_IMAGEN, prompt: `${extra.trim() ? extra.trim() + " " : ""}${descripcion}. Style: ${estilo}. Vertical 9:16 phone story photo, subject in the upper-middle, calm lower third. No text, no letters, no logos.`, aspectRatio: "9:16" });
          fondo = { datos: r.image.uint8Array, tipo: r.image.mediaType || "image/png" };
        } catch { /* sin crédito: solo con los colores de la marca */ }
      }
      return await guardar(await imagenHistoria(titularHistoria(p.tema, p.texto), p.texto, fondo, Math.floor(Date.now() / 1000)), "image/png");
    }
    if (IMAGEN_IA) {
      try {
        const r = await generateImage({
          model: MODELO_IMAGEN,
          // Lo del producto va primero: el modelo le da más peso a lo que lee al principio.
          prompt: `${PREZCIO.test(`${p.tema} ${p.texto} ${descripcion}`) ? `${LECTOR} ` : FACTPOS.test(`${p.tema} ${p.texto} ${descripcion}`) ? `${CAJA} ` : ""}${descripcion}. Style: ${estilo}. Vibrant, colorful and full of life: bright saturated colors, warm golden sunlight, real Dominican people smiling and in motion, lively busy atmosphere, shallow depth of field, dynamic camera angle, crisp high-contrast commercial photography. Square social media photo. No text, no letters, no logos, no watermarks.`,
          size: "1024x1024",
        });
        return await guardar(r.image.uint8Array, r.image.mediaType || "image/png");
      } catch { /* sin crédito o sin acceso: imagen de marca */ }
    }
    // Imagen de marca gratis: el titular sobre los colores de Onetech; «Otra imagen» cambia el color.
    return await guardar(await imagenMarca(p.tema, p.texto, Math.floor(Date.now() / 1000)), "image/png");
  } catch (e) {
    return NextResponse.json({ error: `No se pudo crear la imagen: ${(e as Error).message}` }, { status: 502 });
  }
}
