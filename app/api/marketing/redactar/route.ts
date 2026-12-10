import { NextResponse } from "next/server";
import { generateText } from "ai";
import { adminDe, conRespaldo } from "@/lib/marketing";
import { conUso } from "@/lib/gasto-ia";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Reescribe el texto de una publicación según una indicación. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id, indicacion } = (await req.json().catch(() => ({}))) as { id?: string; indicacion?: string };
  const { data: p } = await sb.from("mk_publicaciones").select("texto, negocio_id, mk_negocios(nombre, tono, llamado, evitar, productos)").eq("id", id ?? "").maybeSingle();
  if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  const n = (p as unknown as { mk_negocios: Record<string, string> }).mk_negocios;
  try {
    const r = await conRespaldo((model) => generateText({
      model,
      providerOptions: conUso("redactar"),
      system: "Eres el community manager de una empresa en República Dominicana. Devuelves solo el texto final de la publicación, sin comillas ni explicaciones. Nunca inventas testimonios ni cifras.",
      prompt: `Negocio: ${n.nombre}. Tono: ${n.tono}. Productos: ${n.productos}. Llamado: ${n.llamado}. Evitar: ${n.evitar}.\n\nTexto actual:\n${p.texto}\n\nCambio pedido: ${indicacion || "mejóralo y hazlo más atractivo"}`,
    }));
    const texto = r.text.trim();
    await sb.from("mk_publicaciones").update({ texto, actualizado: new Date().toISOString() }).eq("id", id!);
    return NextResponse.json({ texto });
  } catch (e) {
    return NextResponse.json({ error: `La IA no pudo reescribirlo: ${(e as Error).message}` }, { status: 502 });
  }
}
