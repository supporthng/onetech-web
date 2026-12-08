import { NextResponse } from "next/server";
import { generateImage } from "ai";
import { CAJA, LECTOR } from "@/lib/escenas";
import { adminDe, IMAGEN_IA, MODELO_IMAGEN } from "@/lib/marketing";
import { imagenMarca, imagenHistoria, titularVisual } from "@/lib/imagen-marca";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!await adminDe(req)) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const marcas = ["Onetech", "FactPOS", "FactHome", "FumiPOS", "Prezcio"];
  if (!body || !marcas.includes(body.producto) || !Array.isArray(body.laminas) || body.laminas.length < 3 || body.laminas.length > 6 || !body.laminas.every((x: unknown) => typeof x === "string" && x.trim().length > 0 && x.length <= 90))
    return NextResponse.json({ error: "Selecciona un producto y escribe entre 3 y 6 titulares de hasta 90 caracteres." }, { status: 400 });
  if (body.modo === "foto") {
    if (!IMAGEN_IA) return NextResponse.json({error:"Generación fotográfica no configurada."},{status:503});
    if (body.laminas.length !== 3 || !Number.isInteger(body.indice) || body.indice < 0 || body.indice > 2) return NextResponse.json({error:"La modalidad fotográfica requiere tres láminas y un índice válido."},{status:400});
    try {
      const escenas: Record<string,string> = {FactPOS:CAJA, Prezcio:LECTOR, FactHome:"Dominican furniture and appliance showroom, financing advisor", FumiPOS:"Dominican field service technician with tablet and tools", Onetech:"Dominican technology consultant helping a business"};
      const roles = ["Wide commercial scene with smiling people","Close-up of equipment or service in use","Friendly consultant helping a customer"];
      const foto = await generateImage({model:MODELO_IMAGEN,size:"1024x1024",prompt: escenas[body.producto]+". "+roles[body.indice]+". Photorealistic Dominican commercial photography, warm light, vivid natural colors, calm lower third, no text, no logos. Concept: "+body.laminas[body.indice]});
      const datos = await imagenHistoria(titularVisual(body.laminas[body.indice]),body.producto,{datos:foto.image.uint8Array,tipo:foto.image.mediaType||"image/png"},body.indice,true);
      return NextResponse.json({imagenes:["data:image/png;base64,"+Buffer.from(datos).toString("base64")]},{headers:{"Cache-Control":"no-store"}});
    } catch(e) { return NextResponse.json({error:"No se pudo generar la foto: "+(e instanceof Error?e.message:"Error del proveedor")},{status:502}); }
  }
  try {
    const imagenes: string[] = [];
    for (const [i, titular] of (body.laminas as string[]).entries()) {
      const datos = await imagenMarca(titular.trim(), body.producto, i);
      imagenes.push("data:image/png;base64," + Buffer.from(datos).toString("base64"));
    }
    return NextResponse.json({ imagenes }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "No se pudieron generar las láminas." }, { status: 500 });
  }
}
