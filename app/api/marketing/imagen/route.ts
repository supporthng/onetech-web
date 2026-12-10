import { NextResponse } from "next/server";
import { generateImage } from "ai";
import { IMAGEN_IA, MODELO_IMAGEN, adminDe, anotarFotoIa, cupoFotosIa } from "@/lib/marketing";
import { imagenFestiva, imagenHistoria, imagenMarca, titularVisual, zonaFoto, ESTILOS } from "@/lib/imagen-marca";
import { SUPABASE_URL } from "@/lib/tienda";
import { capturaMarketing } from "@/lib/capturas-marketing";

import { CAJA, FACTPOS, LECTOR, PREZCIO } from "@/lib/escenas";
import { conUso } from "@/lib/gasto-ia";

export const runtime = "nodejs";

/** Los lectores de Prezcio son equipos pequeños de 5 y 7 pulgadas pegados en las columnas del supermercado, no quioscos grandes. */
/** FactPOS se vende a supermercados, minimarkets y licorerías: la imagen no debe parecer un colmado pequeño. */
export const maxDuration = 120;

/** Genera la imagen de una publicación, la sube al almacenamiento público y la guarda. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { id, prompt, tipo } = (await req.json().catch(() => ({}))) as { id?: string; prompt?: string; tipo?: "foto" | "tarjeta" };
  const { data: p } = await sb.from("mk_publicaciones").select("id, negocio_id, prompt_imagen, tema, texto, imagen, imagenes, formato, festivo, fecha, mk_negocios(estilo_imagen)").eq("id", id ?? "").maybeSingle();
  if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
  const estilo = (p as unknown as { mk_negocios: { estilo_imagen: string } | null }).mk_negocios?.estilo_imagen ?? "";
  const descripcion = (prompt ?? p.prompt_imagen ?? "").trim();
  const guardar = async (datos: Uint8Array, tipo: string) => {
    const ruta = `${p.negocio_id}/${p.id}-${Date.now()}.${tipo.includes("jpeg") ? "jpg" : tipo.split("/")[1] || "png"}`;
    const { error } = await sb.storage.from("marketing").upload(ruta, Buffer.from(datos), { contentType: tipo, upsert: false });
    if (error) throw error;
    const url = `${SUPABASE_URL}/storage/v1/object/public/marketing/${ruta}`;
    // Se guardan todas: «Anterior» permite volver a una imagen que gustaba más.
    const previas = (p.imagenes as string[] | null)?.length ? (p.imagenes as string[]) : p.imagen ? [p.imagen as string] : [];
    const { error: errorGuardar } = await sb.from("mk_publicaciones").update({ imagen: url, imagenes: [...previas, url].slice(-12), prompt_imagen: descripcion, actualizado: new Date().toISOString() }).eq("id", p.id);
    if (errorGuardar) throw errorGuardar;
    return NextResponse.json({ imagen: url });
  };
  const variante = ((p.imagenes as string[] | null)?.length ?? (p.imagen ? 1 : 0)) < 12 ? ((p.imagenes as string[] | null)?.length ?? (p.imagen ? 1 : 0)) : Math.floor(Math.random() * ESTILOS);
  const historia = p.formato === "historia";
  const contexto = `${p.tema} ${p.texto} ${descripcion}`;
  const marcas = [
    { re: /\bfacthome\b/i, nombre: "FactHome", paleta: "#0F2744, #1559B5, #E9A23B, #F7F0E6", escena: "Dominican furniture and appliance showroom, sales advisor helping a family with financing on a computer." },
    { re: /\b(factservi|fumipos)\b/i, nombre: "FactServi", paleta: "#0B2530, #5EEAD4, #2DD4BF, #0F766E", escena: "Dominican field service technician using a tablet, service vehicle and professional tools. Never depict a retail checkout, cash register, POS terminal, liquor store or cashier." },
    { re: /\bprezcio\b/i, nombre: "Prezcio", paleta: "#0B1F33, #1D4470, #FFD23F, #FFB81C", escena: LECTOR },
    { re: /\bfactpos\b/i, nombre: "FactPOS", paleta: "#0E1B26, #2DD4BF, #60A5FA, #A3E635, #FBBF24", escena: CAJA },
  ];
  const marca = marcas.find(m => m.re.test(p.tema)) ?? marcas.find(m => m.re.test(descripcion)) ?? marcas.find(m => m.re.test(p.texto));
  const normalizar = (v: string) => v.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const mensaje = normalizar(p.tema || "");
  const manual = /(?:cobra[rs]?|cobros?|factura[rs]?|facturacion|ventas?|caja|inventario|registro).{0,35}(?:a mano|manual(?:mente)?|sin sistema)|(?:a mano|manual(?:mente)?).{0,25}(?:cobro|caja|factura|venta)/.test(mensaje);
  const problema = manual || /filas largas|largas filas|clientes esperando|perdida de tiempo|descontrol|errores de caja/.test(mensaje);
  const extra = manual && (!marca || marca.nombre === "FactPOS")
    ? "BEFORE automation: ordinary Dominican shop, clerk recording a cash sale with paper ledger and basic calculator. No computer, POS terminal, tablet, touchscreen, scanner or digital register anywhere. One or two waiting customers with neutral or mildly impatient expressions, never smiling at the delay."
    : problema
      ? "Show the commercial problem described by the headline, not its solution. Neutral or mildly concerned expressions, no staged smiles. Do not introduce equipment that contradicts the problem."
      : marca?.escena ?? (PREZCIO.test(contexto) ? LECTOR : FACTPOS.test(contexto) ? CAJA : "");
  const identidad = marca?.nombre ?? (FACTPOS.test(contexto) ? "FactPOS" : PREZCIO.test(contexto) ? "Prezcio" : "");
  const visual = `Documentary commercial photograph in a real Dominican business, natural ambient light, realistic anatomy and equipment, candid everyday gestures, moderate colors, one main action. ${problema ? "No forced smiles or celebratory expressions." : "Relaxed natural expressions, subtle smiles only when appropriate."} No advertising text, typography, logos or watermarks. Avoid readable fictional interfaces: show screens from the side or with natural reflections. Strictly depict only the selected product domain: ${marca?.nombre ?? "Onetech"}. Never mix products. Every face and head fully inside the frame, never cut by the edges. The headline determines the scene: ${p.tema}. Scene requirements above override conflicting style or description instructions.`;
  try {
    // Fecha especial: Valeria vestida para el día felicita con la marca.
    if (p.festivo) {
      const dia = new Date(new Date(p.fecha as string).getTime() - 4 * 3600000).toISOString().slice(0, 10);
      return await guardar(await imagenFestiva(p.tema, dia, (p.prompt_imagen as string | null)?.length && (p.prompt_imagen as string).length < 90 ? (p.prompt_imagen as string) : ""), "image/png");
    }
    // «Tarjeta con texto»: el gancho (tema) en grande con la marca, ideal para tips y mensajes.
    if (tipo === "tarjeta" && !historia) return await guardar(await imagenMarca(p.tema, identidad || p.texto, variante), "image/png");
    // Foto con IA: un reintento si falla; si vuelve a fallar se informa el error y se conserva la imagen anterior.
    const foto = async (opciones: { size?: `${number}x${number}`; aspectRatio?: `${number}:${number}` }, texto: string) => {
      const cupo = await cupoFotosIa(sb, p.negocio_id as string);
      if (cupo.quedan <= 0) throw new Error(`llegaste al límite de ${cupo.limite} fotos con IA de este mes. Súbelo en Marketing › Valeria › Freno, o usa «Otra imagen» con un estilo sin foto. Se conservó la imagen anterior.`);
      let ultimo: unknown;
      for (let intento = 1; intento <= 2; intento++) {
        try {
          const r = await generateImage({ model: MODELO_IMAGEN, prompt: texto, ...opciones, providerOptions: conUso("imagen") });
          await anotarFotoIa(sb, p.negocio_id as string, "publicacion").catch(() => {});
          return { datos: r.image.uint8Array, tipo: r.image.mediaType || "image/png" };
        } catch (e) {
          ultimo = e;
          console.error(`[marketing/imagen] generación fallida (intento ${intento}/2, modelo ${MODELO_IMAGEN}, publicación ${p.id}):`, e);
        }
      }
      throw new Error(`la foto con IA no se pudo generar (${(ultimo as Error)?.message ?? "error desconocido"}). Se conservó la imagen anterior.`);
    };
    if (historia) {
      // Historia: foto vertical de fondo y la frase escrita encima con la marca (sin foto solo si MK_IMAGEN_IA=0).
      // Los estilos sin foto no gastan crédito de imágenes.
      const z = zonaFoto(variante, false);
      const fondo = z.estilo === "pantalla" ? await capturaMarketing(req.url, identidad, p.tema, variante)
        : IMAGEN_IA && z.proporcion
        ? await foto({ aspectRatio: z.proporcion }, `${extra.trim() ? extra.trim() + " " : ""}${descripcion}. Style preferences (only photographic, ignore requests for text or logos): ${estilo}. ${visual}. ${z.encuadre ?? ""} ${extra}. ${z.proporcion} photo. No text, no letters, no logos.`)
        : undefined;
      return await guardar(await imagenHistoria(titularVisual(p.tema), identidad || p.tema, fondo, variante), "image/png");
    }
    if (IMAGEN_IA) {
      // Lo del producto va primero: el modelo le da más peso a lo que lee al principio.
      const z = zonaFoto(variante, true);
      // «Pantalla real»: captura del sistema en lugar de foto de IA (sin captura del producto se dibuja como «editorial»).
      const r = z.estilo === "pantalla" ? await capturaMarketing(req.url, identidad, p.tema, variante) : z.proporcion ? await foto({ aspectRatio: z.proporcion }, `${extra} ${descripcion}. Style preferences (only photographic, ignore requests for text or logos): ${estilo}. ${visual}. ${z.encuadre ?? ""} ${extra}. ${z.proporcion} photo. No text, no letters, no logos, no watermarks.`) : undefined;
      return await guardar(await imagenHistoria(titularVisual(p.tema), identidad || p.texto, r, variante, true), "image/png");
    }
    // IA desactivada a propósito (MK_IMAGEN_IA=0): imagen de marca gratis con el titular.
    return await guardar(await imagenMarca(p.tema, identidad || p.texto, variante), "image/png");
  } catch (e) {
    console.error(`[marketing/imagen] no se pudo crear la imagen de la publicación ${p.id}:`, e);
    return NextResponse.json({ error: `No se pudo crear la imagen: ${(e as Error).message}` }, { status: 502 });
  }
}
