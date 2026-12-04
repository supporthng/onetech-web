import { NextResponse } from "next/server";
import { generateImage } from "ai";
import { IMAGEN_IA, MODELO_IMAGEN, adminDe } from "@/lib/marketing";
import { imagenMarca } from "@/lib/imagen-marca";
import { SUPABASE_URL } from "@/lib/tienda";

export const runtime = "nodejs";
export const maxDuration = 120;

/** Genera la imagen de una publicación, la sube al almacenamiento público y la guarda. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id, prompt } = (await req.json().catch(() => ({}))) as { id?: string; prompt?: string };
  const { data: p } = await sb.from("mk_publicaciones").select("id, negocio_id, prompt_imagen, tema, texto, mk_negocios(estilo_imagen)").eq("id", id ?? "").maybeSingle();
  if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  const estilo = (p as unknown as { mk_negocios: { estilo_imagen: string } }).mk_negocios.estilo_imagen;
  const descripcion = (prompt ?? p.prompt_imagen).trim();
  try {
    if (!IMAGEN_IA) {
      // Imagen de marca: el titular sobre los colores de Onetech; «Otra imagen» cambia el color.
      const png = await imagenMarca(p.tema, p.texto, Math.floor(Date.now() / 1000));
      const ruta = `${p.negocio_id}/${p.id}-${Date.now()}.png`;
      const { error } = await sb.storage.from("marketing").upload(ruta, Buffer.from(png), { contentType: "image/png", upsert: false });
      if (error) throw error;
      const url = `${SUPABASE_URL}/storage/v1/object/public/marketing/${ruta}`;
      await sb.from("mk_publicaciones").update({ imagen: url, actualizado: new Date().toISOString() }).eq("id", p.id);
      return NextResponse.json({ imagen: url });
    }
    const r = await generateImage({
      model: MODELO_IMAGEN,
      prompt: `${descripcion}. Style: ${estilo}. Square social media photo. No text, no letters, no logos, no watermarks.`,
      size: "1024x1024",
    });
    const img = r.image;
    const tipo = img.mediaType || "image/png";
    const ruta = `${p.negocio_id}/${p.id}-${Date.now()}.${tipo.includes("jpeg") ? "jpg" : tipo.split("/")[1] || "png"}`;
    const { error } = await sb.storage.from("marketing").upload(ruta, Buffer.from(img.uint8Array), { contentType: tipo, upsert: false });
    if (error) throw error;
    const url = `${SUPABASE_URL}/storage/v1/object/public/marketing/${ruta}`;
    await sb.from("mk_publicaciones").update({ imagen: url, prompt_imagen: descripcion, actualizado: new Date().toISOString() }).eq("id", p.id);
    return NextResponse.json({ imagen: url });
  } catch (e) {
    return NextResponse.json({ error: `No se pudo crear la imagen: ${(e as Error).message}` }, { status: 502 });
  }
}
