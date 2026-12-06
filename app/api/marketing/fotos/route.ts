import { NextResponse, after } from "next/server";
import { generateImage } from "ai";
import { SECRETO, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 300;

const MODELO = process.env.MK_MODELO_FOTO || "openai/gpt-image-2";

/**
 * Crea las fotos de marketing que están en cola (tabla mk_fotos).
 * No recibe nada del exterior: solo procesa lo que el equipo puso en la cola, así que llamarlo de más no gasta.
 */
export async function POST() {
  const sb = servidor();
  const { data, error } = await sb.rpc("mk_fotos_pendientes", { p_secreto: SECRETO() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const lista = (data ?? []) as { id: string; prompt: string; tamano: string }[];
  // Responde enseguida y crea las fotos después (tardan 1 o 2 minutos).
  after(() => Promise.all(lista.map(async (f) => {
    try {
      const r = await generateImage({ model: MODELO, prompt: f.prompt, size: f.tamano as `${number}x${number}`, providerOptions: { openai: { quality: "high", output_format: "jpeg" } } });
      const img = r.image;
      await sb.rpc("mk_foto_guardar", { p_secreto: SECRETO(), p_id: f.id, p_b64: img.base64, p_formato: img.mediaType, p_error: null });
      return { id: f.id, ok: true };
    } catch (e) {
      await sb.rpc("mk_foto_guardar", { p_secreto: SECRETO(), p_id: f.id, p_b64: null, p_formato: null, p_error: (e as Error).message });
      console.error("mk_fotos", f.id, (e as Error).message);
      return { id: f.id, ok: false };
    }
  })));
  return NextResponse.json({ en_cola: lista.length, modelo: MODELO });
}
