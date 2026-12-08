import { NextResponse } from "next/server";
import { SECRETO, adminDe, publicar, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Publica ya una publicación. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return NextResponse.json({ error: "Identificador inválido" }, { status: 400 });
  const db = servidor();
  const args = { p_secreto: SECRETO(), p_id: id };
  let { data, error } = await db.rpc("mk_tomar_v2", args);
  if (error?.code === "PGRST202") {
    // Sin migración, no reintentar tareas con resultados parciales.
    const anterior = await sb.from("mk_publicaciones").select("estado,formato,resultado").eq("id",id).single();
    if (anterior.error || !anterior.data || anterior.data.formato === "carrusel" || !["borrador","aprobada"].includes(anterior.data.estado) || Object.keys(anterior.data.resultado ?? {}).length) {
      return NextResponse.json({error:"Esta publicación requiere el publicador actualizado."},{status:409});
    }
    ({data,error} = await db.rpc("mk_tomar",args));
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const t = (data ?? [])[0];
  if (!t) return NextResponse.json({ error: "Esa publicación ya se publicó o se está publicando." }, { status: 409 });
  const r = await publicar(t);
  return NextResponse.json(r, { status: r.ok ? 200 : 502 });
}
