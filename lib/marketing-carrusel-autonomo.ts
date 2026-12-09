import "server-only";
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
  const rutas:string[]=[];
  try {
    const imagenes:string[]=[];
    for(const [i,titulo] of laminas.entries()){
      const ruta=raiz+"/"+grupo+"/"+i+".png";
      const datos=await imagenMarca(titulo,producto,i);
      const {error}=await bucket.upload(ruta,Buffer.from(datos),{contentType:"image/png",upsert:false});
      if(error)throw error;
      rutas.push(ruta);
      imagenes.push(bucket.getPublicUrl(ruta).data.publicUrl);
    }
    const coleccion={id:grupo,producto,laminas,imagenes,fecha:new Date().toISOString()};
    const {error}=await bucket.upload(raiz+"/"+grupo+".json",Buffer.from(JSON.stringify(coleccion)),{contentType:"application/json",upsert:false});
    if(error)throw error;
    return coleccion;
  } catch(e) {
    if(rutas.length) {
      try {
        const {error}=await bucket.remove(rutas);
        if(error) throw error;
      } catch {
        // Do not delete paths that were not confirmed as uploaded by this attempt.
        // A failed rollback requires reconciliation before another attempt.
        throw new AggregateError([e], "Carrusel incompleto: limpieza no confirmada; requiere conciliación");
      }
    }
    throw e;
  }
}
