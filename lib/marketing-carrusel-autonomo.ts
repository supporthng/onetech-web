import "server-only";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/tienda";
import { imagenMarca } from "@/lib/imagen-marca";

export async function crearCarruselAutonomo(negocio:string,grupo:string,producto:string,laminas:string[]) {
  const key=process.env.MK_STORAGE_SERVER_KEY?.trim();
  if (!key) throw new Error("Almacenamiento autónomo no configurado");
  if (![negocio,grupo].every(x=>/^[a-f0-9-]{36}$/i.test(x)) || !["Onetech","FactPOS","FactHome","FumiPOS","Prezcio"].includes(producto) || laminas.length<3 || laminas.length>6 || !laminas.every(x=>x.trim()&&x.length<=90)) throw new Error("Colección inválida");
  const sb=createClient(SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const bucket=sb.storage.from("marketing");
  const raiz=negocio+"/carruseles";
  const manifiesto=raiz+"/"+grupo+".json";
  // A missing object must be distinguished from an unavailable storage service.
  async function recuperar() {
    const {data,error}=await bucket.list(raiz,{search:grupo+".json",limit:100});
    if(error) throw error;
    if(!data?.some(x=>x.name===grupo+".json")) return null;
    const r=await bucket.download(manifiesto);
    if(r.error || !r.data) throw new Error("Manifiesto no verificable");
    const c=JSON.parse(await r.data.text());
    if(c.id!==grupo || c.producto!==producto || JSON.stringify(c.laminas)!==JSON.stringify(laminas)
      || !Array.isArray(c.imagenes) || c.imagenes.length!==laminas.length
      || !c.imagenes.every((u:unknown,i:number)=>typeof u==="string" &&
        (u===bucket.getPublicUrl(raiz+"/"+grupo+"/"+i+".png").data.publicUrl ||
         (u.startsWith(bucket.getPublicUrl(raiz+"/"+grupo+"/intentos/").data.publicUrl) && u.endsWith("/"+i+".png")))))
      throw new Error("Manifiesto existente incompatible; requiere conciliación");
    // Only accept one complete attempt (or the legacy layout), never mixed assets.
    const base=raiz+"/"+grupo;
    const prefix=bucket.getPublicUrl(base+"/intentos/").data.publicUrl;
    const primera=c.imagenes[0] as string;
    const intentoId=primera.startsWith(prefix)?primera.slice(prefix.length).split("/")[0]:null;
    if(intentoId!==null && !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(intentoId))
      throw new Error("Identificador de intento inválido");
    const carpeta=intentoId===null?base:base+"/intentos/"+intentoId;
    if(!c.imagenes.every((u:string,i:number)=>u===bucket.getPublicUrl(carpeta+"/"+i+".png").data.publicUrl))
      throw new Error("Manifiesto con imágenes de intentos distintos");
    // A manifest is not proof that its referenced objects still exist.
    const objetos=await bucket.list(carpeta,{limit:100});
    if(objetos.error || !objetos.data || !laminas.every((_,i)=>objetos.data.some(x=>x.name===i+".png" && x.id)))
      throw new Error("Integridad del carrusel no verificable; requiere conciliación");
    return c;
  }
  const existente=await recuperar();
  if(existente) return existente;
  const intento=raiz+"/"+grupo+"/intentos/"+randomUUID();
  const rutas:string[]=[];
  let manifiestoIntentado=false;
  try {
    const imagenes:string[]=[];
    for(const [i,titulo] of laminas.entries()){
      const ruta=intento+"/"+i+".png";
      const datos=await imagenMarca(titulo,producto,i);
      rutas.push(ruta); // Even a timed-out upload may have succeeded.
      const {error}=await bucket.upload(ruta,Buffer.from(datos),{contentType:"image/png",upsert:false});
      if(error)throw error;
      imagenes.push(bucket.getPublicUrl(ruta).data.publicUrl);
    }
    const coleccion={id:grupo,producto,laminas,imagenes,fecha:new Date().toISOString()};
    manifiestoIntentado=true;
    const {error}=await bucket.upload(manifiesto,Buffer.from(JSON.stringify(coleccion)),{contentType:"application/json",upsert:false});
    if(error)throw error;
    return coleccion;
  } catch(e) {
    if(manifiestoIntentado) {
      // Never remove assets after an uncertain manifest write: it may reference them.
      const ganador=await recuperar();
      if(ganador) {
        // Only clean this attempt after verifying the immutable winning manifest.
        const referenciadas=new Set<string>(ganador.imagenes);
        const sobrantes=rutas.filter(r=>!referenciadas.has(bucket.getPublicUrl(r).data.publicUrl));
        if(sobrantes.length) {
          try {
            const {error}=await bucket.remove(sobrantes);
            if(error) throw error;
          } catch {
            // A cleanup failure must not trigger another generation or publication.
            console.warn("Valeria: limpieza de intento perdedor pendiente", {grupo,intento});
          }
        }
        return ganador;
      }
      throw new AggregateError([e],"Resultado del manifiesto incierto; conservar imágenes para conciliación");
    }
    if(rutas.length) {
      try {
        const {error}=await bucket.remove(rutas);
        if(error) throw error;
      } catch {
        throw new AggregateError([e],"Carrusel incompleto: limpieza no confirmada; requiere conciliación");
      }
    }
    throw e;
  }
}
