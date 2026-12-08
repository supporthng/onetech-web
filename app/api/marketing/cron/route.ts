import { NextResponse } from "next/server";
import { SECRETO, publicar, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Lo llama la base de datos cada 10 minutos: publica las aprobadas cuya hora llegó. */
async function correr() {
  if (!SECRETO()) return NextResponse.json({error:"Publicador sin configuración"}, {status:503});
  const db = servidor();
  const args = { p_secreto: SECRETO(), p_id: null };
  let { data, error } = await db.rpc("mk_tomar_v2", args);
  if (error?.code === "PGRST202") {
    // Compatibilidad temporal: no activar carruseles hasta aplicar la migración.
    ({data,error} = await db.rpc("mk_tomar",args));
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const r = [];
  for (const t of data ?? []) {
    try { r.push(await publicar(t)); }
    catch { r.push({ok:false}); }
  }
  return NextResponse.json({ publicadas: r.filter((x) => x.ok).length, errores: r.filter((x) => !x.ok).length });
}
export const POST = correr;
export const GET = correr;
