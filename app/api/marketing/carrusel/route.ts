import { SUPABASE_URL } from "@/lib/tienda";
import { NextResponse } from "next/server";
import { generateImage } from "ai";
import { CAJA, LECTOR } from "@/lib/escenas";
import { adminDe, anotarFotoIa, cupoFotosIa, IMAGEN_IA, MODELO_IMAGEN } from "@/lib/marketing";
import { imagenMarca, imagenHistoria, titularVisual, zonaFoto } from "@/lib/imagen-marca";
import { conUso } from "@/lib/gasto-ia";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const body = await req.json().catch(() => null);
  const negocio = body?.negocio;
  if (typeof negocio !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(negocio)) return NextResponse.json({error:"Negocio inválido"},{status:400});
  const {data: existe}=await sb.from("mk_negocios").select("id").eq("id",negocio).maybeSingle();
  if(!existe) return NextResponse.json({error:"Negocio no encontrado"},{status:404});
  const raiz=negocio+"/carruseles";
  if(body.accion==="listar") {
    const {data,error}=await sb.storage.from("marketing").list(raiz,{limit:100,sortBy:{column:"name",order:"desc"}});
    if(error) return NextResponse.json({error:error.message},{status:502});
    const colecciones=await Promise.all((data??[]).filter(x=>x.name.endsWith(".json")).map(async x=>{const r=await sb.storage.from("marketing").download(raiz+"/"+x.name);return r.data?JSON.parse(await r.data.text()):null;}));
    return NextResponse.json({colecciones:colecciones.filter(Boolean)});
  }
  const grupo=body.grupo;
  if(typeof grupo!=="string"||!/^[a-zA-Z0-9-]{1,80}$/.test(grupo)) return NextResponse.json({error:"Colección inválida"},{status:400});
  const url=(i:number)=>`${SUPABASE_URL}/storage/v1/object/public/marketing/${raiz}/${grupo}/${i}.png`;
  const guardar=async(datos:Uint8Array,i:number)=>{const {error}=await sb.storage.from("marketing").upload(`${raiz}/${grupo}/${i}.png`,Buffer.from(datos),{contentType:"image/png",upsert:false});if(error)throw error;return url(i);};
  const marcas = ["Onetech", "FactPOS", "FactHome", "FactServi", "Prezcio"];
  if (!body || !marcas.includes(body.producto) || !Array.isArray(body.laminas) || body.laminas.length < 3 || body.laminas.length > 6 || !body.laminas.every((x: unknown) => typeof x === "string" && x.trim().length > 0 && x.length <= 90))
    return NextResponse.json({ error: "Selecciona un producto y escribe entre 3 y 6 titulares de hasta 90 caracteres." }, { status: 400 });
  if(body.accion==="guardar") {
    const {data,error}=await sb.storage.from("marketing").list(`${raiz}/${grupo}`);
    if(error||!body.laminas.every((_:string,i:number)=>data?.some(x=>x.name===i+".png"))) return NextResponse.json({error:"Faltan láminas de la colección"},{status:400});
    const coleccion={id:grupo,producto:body.producto,laminas:body.laminas,imagenes:body.laminas.map((_:string,i:number)=>url(i)),fecha:new Date().toISOString()};
    const r=await sb.storage.from("marketing").upload(`${raiz}/${grupo}.json`,Buffer.from(JSON.stringify(coleccion)),{contentType:"application/json",upsert:true});
    return r.error?NextResponse.json({error:r.error.message},{status:502}):NextResponse.json({coleccion});
  }
  if (body.modo === "foto") {
    if (!IMAGEN_IA) return NextResponse.json({error:"Generación fotográfica no configurada."},{status:503});
    if (body.laminas.length !== 3 || !Number.isInteger(body.indice) || body.indice < 0 || body.indice > 2) return NextResponse.json({error:"La modalidad fotográfica requiere tres láminas y un índice válido."},{status:400});
    try {
      const escenas: Record<string,string> = {FactPOS:CAJA, Prezcio:LECTOR, FactHome:"Dominican furniture and appliance showroom, financing advisor", FactServi:"Dominican field service technician with tablet and tools", Onetech:"Dominican technology consultant helping a business"};
      const roles = ["Wide commercial scene with smiling people","Close-up of equipment or service in use","Friendly consultant helping a customer"];
      const z = zonaFoto(body.indice,true);
      if (z.proporcion) { const cupo = await cupoFotosIa(sb, negocio); if (cupo.quedan <= 0) return NextResponse.json({error:`Llegaste al límite de ${cupo.limite} fotos con IA de este mes. Súbelo en Marketing › Valeria › Freno.`},{status:429}); }
      const foto = z.proporcion ? await generateImage({model:MODELO_IMAGEN,providerOptions:conUso("carrusel"),aspectRatio:z.proporcion,prompt: escenas[body.producto]+". "+roles[body.indice]+". Photorealistic Dominican commercial photography, warm light, vivid natural colors, every face and head fully inside the frame. "+(z.encuadre??"")+" No text, no logos. Concept: "+body.laminas[body.indice]}) : undefined;
      if (foto) await anotarFotoIa(sb, negocio, "carrusel").catch(() => {});
      const datos = await imagenHistoria(titularVisual(body.laminas[body.indice]),body.producto,foto?{datos:foto.image.uint8Array,tipo:foto.image.mediaType||"image/png"}:undefined,body.indice,true);
      return NextResponse.json({imagenes:[await guardar(datos,body.indice)]},{headers:{"Cache-Control":"no-store"}});
    } catch(e) { return NextResponse.json({error:"No se pudo generar la foto: "+(e instanceof Error?e.message:"Error del proveedor")},{status:502}); }
  }
  try {
    const imagenes: string[] = [];
    for (const [i, titular] of (body.laminas as string[]).entries()) {
      const datos = await imagenMarca(titular.trim(), body.producto, i);
      imagenes.push(await guardar(datos,i));
    }
    return NextResponse.json({ imagenes }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "No se pudieron generar las láminas." }, { status: 500 });
  }
}
