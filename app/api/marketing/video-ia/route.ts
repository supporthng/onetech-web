import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { crearVideoIa, SEGUNDOS_VIDEO, videoIaActivo } from "@/lib/video-ia";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Convierte una publicación en un Reel con una escena real hecha por IA (tiene costo: ~US$0.24 cada uno). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  if (!videoIaActivo()) return NextResponse.json({ error: `El video con IA está apagado. Para encenderlo, pon MK_VIDEO_IA = 1 en Vercel (cuesta unos US$${(0.03 * SEGUNDOS_VIDEO).toFixed(2)} por video, que se cobran a la tarjeta de AI Gateway).` }, { status: 400 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  const { data: p } = await sb.from("mk_publicaciones").select("id, tema, texto, imagenes, mk_negocios(estilo_imagen)").eq("id", id ?? "").maybeSingle();
  if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  try {
    const mp4 = await crearVideoIa(p.tema, p.texto, (p.mk_negocios as { estilo_imagen?: string } | null)?.estilo_imagen ?? "");
    const ruta = `videos/${p.id}-${Date.now()}.mp4`;
    const { error } = await sb.storage.from("marketing").upload(ruta, Buffer.from(mp4), { contentType: "video/mp4", upsert: false });
    if (error) throw error;
    const url = sb.storage.from("marketing").getPublicUrl(ruta).data.publicUrl;
    const imagenes = [...((p.imagenes as string[] | null) ?? []), url].slice(-12);
    await sb.from("mk_publicaciones").update({ formato: "reel", imagen: url, imagenes }).eq("id", p.id);
    return NextResponse.json({ imagen: url });
  } catch (e) {
    const m = (e as Error).message;
    return NextResponse.json({ error: /credit|card|billing|payment|free tier/i.test(m) ? "AI Gateway pide activar el pago con tarjeta para generar videos. Actívalo en Vercel → AI Gateway y vuelve a intentarlo." : `No se pudo crear el video: ${m}` }, { status: 502 });
  }
}
