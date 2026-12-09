import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO, FACTPOS, FUMIPOS, PREZCIO } from "@/lib/marca-og";

/** Imagen de marca 1080×1080 para una publicación: el titular sobre los colores de Onetech (gratis, sin IA). */
const FACTHOME = "PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA1MTIgNTEyIj48dGl0bGU+RmFjdEhvbWU8L3RpdGxlPjxyZWN0IHdpZHRoPSI1MTIiIGhlaWdodD0iNTEyIiByeD0iMTE2IiBmaWxsPSIjMEYyNzQ0Ii8+PHBhdGggZD0iTTE1NiA0MDIgVjIwMiBMMjU2IDExOCBMMzU2IDIwMiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjRjdGMEU2IiBzdHJva2Utd2lkdGg9IjQ2IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiLz48cGF0aCBkPSJNMTU2IDI5MiBIMjcyIiBmaWxsPSJub25lIiBzdHJva2U9IiNFOUEyM0IiIHN0cm9rZS13aWR0aD0iNDYiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPjwvc3ZnPgo=";
const PRODUCTOS = [
  { re: /facthome/i, nombre: "FactHome", logo: FACTHOME, color: "#E9A23B" },
  { re: /factpos/i, nombre: "FactPOS", logo: FACTPOS, color: "#2DD4BF" },
  { re: /fumipos|fumigad/i, nombre: "FumiPOS", logo: FUMIPOS, color: "#5EEAD4" },
  { re: /prezcio|verificador/i, nombre: "Prezcio", logo: PREZCIO, color: "#FFD23F" },
];
const BENEFICIOS: Record<string, { frase: string; puntos: string[] }> = {
  FactPOS: { frase: "Moderniza tu negocio con FactPOS", puntos: ["Agiliza tus cobros", "Control de inventario", "Facturación electrónica e-CF"] },
  FactHome: { frase: "Impulsa tu mueblería con FactHome", puntos: ["Ventas y financiamiento", "Gestión de cobros", "Control de entregas"] },
  FumiPOS: { frase: "Organiza tus servicios con FumiPOS", puntos: ["Órdenes de servicio", "Gestión de técnicos", "Planificación de rutas"] },
  Prezcio: { frase: "Facilita la consulta con Prezcio", puntos: ["Consulta de precios", "Lectura de códigos de barras", "Gestión por sucursales"] },
};
const COLORES = ["#3D7BFF", "#2DD4BF", "#8DB8FF", "#A3E635"];
const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;
/** Satori (next/og) falla con «reading 'trim'» si un estilo trae undefined: se quitan esas claves. */
const css = (o: Record<string, string | number | undefined>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as React.CSSProperties;

/** Cantidad de estilos con foto; «Otra imagen» los recorre en orden. */
export const ESTILOS = 6;

/**
 * Espacio de la foto en cada estilo y la proporción con la que la IA debe generarla, para que encaje
 * sin recortar cabezas. 0 «arriba», 1 «lado» (feed) o «tarjeta» (historia), 2 «abajo», 3 «marco» (claro),
 * 4 «degradado» y 5 «degradado-claro»: persona a la derecha y texto a la izquierda sobre un degradado.
 */
export function zonaFoto(variante: number, cuadrada: boolean) {
  const d = ((variante % ESTILOS) + ESTILOS) % ESTILOS;
  type Z = { estilo: "arriba" | "abajo" | "lado" | "tarjeta" | "marco" | "degradado" | "degradado-claro"; x: number; y: number; w: number; h: number; radio: number; proporcion: `${number}:${number}` };
  const z: Z[] = cuadrada ? [
    { estilo: "arriba", x: 0, y: 0, w: 1080, h: 560, radio: 0, proporcion: "16:9" },
    { estilo: "lado", x: 500, y: 0, w: 580, h: 1080, radio: 0, proporcion: "9:16" },
    { estilo: "abajo", x: 0, y: 520, w: 1080, h: 560, radio: 0, proporcion: "16:9" },
    { estilo: "marco", x: 55, y: 250, w: 970, h: 500, radio: 34, proporcion: "16:9" },
    { estilo: "degradado", x: 470, y: 0, w: 610, h: 1080, radio: 0, proporcion: "9:16" },
    { estilo: "degradado-claro", x: 470, y: 0, w: 610, h: 1080, radio: 0, proporcion: "9:16" },
  ] : [
    { estilo: "arriba", x: 0, y: 0, w: 1080, h: 1000, radio: 0, proporcion: "1:1" },
    { estilo: "tarjeta", x: 55, y: 560, w: 970, h: 728, radio: 40, proporcion: "4:3" },
    { estilo: "abajo", x: 0, y: 900, w: 1080, h: 1020, radio: 0, proporcion: "1:1" },
    { estilo: "marco", x: 55, y: 560, w: 970, h: 728, radio: 40, proporcion: "4:3" },
    { estilo: "degradado", x: 0, y: 0, w: 1080, h: 1040, radio: 0, proporcion: "1:1" },
    { estilo: "degradado-claro", x: 0, y: 0, w: 1080, h: 1040, radio: 0, proporcion: "1:1" },
  ];
  return z[d];
}

export function titularVisual(valor: string, alternativo = "Tecnología para tu negocio"): string {
  const limpiar = (v: string) => v.replace(/[*_`#~]/g, "").replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "").replace(/\s+/g, " ").trim();
  const t = limpiar(valor || "");
  const a = limpiar(alternativo);
  const elegido = t && t.length <= 64 && t.split(" ").length <= 10 ? t : a || "Tecnología para tu negocio";
  if (elegido.length <= 64 && elegido.split(" ").length <= 10) return elegido;
  const palabras = elegido.split(" ").slice(0,10).join(" ");
  return palabras.length <= 64 ? palabras : palabras.slice(0,61).replace(/\s+\S*$/, "") + "…";
}

export async function imagenMarca(titular: string, texto: string, variante = 0): Promise<Uint8Array> {
  const p = PRODUCTOS.find((x) => x.re.test(titular)) ?? PRODUCTOS.find((x) => x.re.test(texto));
  const acento = p?.color ?? COLORES[variante % COLORES.length];
  const t = titularVisual(titular).replace(/[.。]+$/, "");
  const tam = t.length > 60 ? 70 : t.length > 38 ? 84 : 100;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0d121b",
        backgroundImage: `radial-gradient(circle at ${variante % 2 ? "85% 15%" : "15% 10%"}, ${acento}55, transparent 55%), radial-gradient(circle at 90% 95%, #3D7BFF33, transparent 50%)`, fontFamily: "Plex", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <img src={svg(LOGO)} height={54} style={{ height: 54 }} />
          {p && (
            <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 26px 12px 12px", borderRadius: 999, background: "rgba(255,255,255,0.07)", border: "2px solid rgba(255,255,255,0.12)", fontSize: 34 }}>
              {p.logo && <img src={svg(p.logo)} width={58} height={58} style={{ borderRadius: 14 }} />}{p.nombre}
            </div>
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
          <div style={{ width: 120, height: 12, borderRadius: 6, background: acento }} />
          <div style={{ fontFamily: "Sora", fontSize: tam, lineHeight: 1.06, letterSpacing: -2, display: "flex" }}>{t}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 32, color: "#c9d2e3" }}>
          <span>onetechrd.com</span>
          <span style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ width: 18, height: 18, borderRadius: 9, background: "#25D366" }} />809-723-0340</span>
        </div>
      </div>
    ),
    { width: 1080, height: 1080, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
  );
  return new Uint8Array(await r.arrayBuffer());
}

/**
 * Imagen de historia 1080×1920: la foto (o los colores de la marca) de fondo y la frase escrita encima.
 * Deja libres arriba y abajo las zonas que tapan los botones de Instagram y Facebook.
 */
export async function imagenHistoria(frase: string, texto: string, fondo?: { datos: Uint8Array; tipo: string }, variante = 0, cuadrada = false): Promise<Uint8Array> {
  const p = PRODUCTOS.find((x) => x.re.test(frase)) ?? PRODUCTOS.find((x) => x.re.test(texto));
  const acento = p?.color ?? COLORES[variante % COLORES.length];
  const base = p ? BENEFICIOS[p.nombre] : undefined;
  const contexto = (frase + " " + texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const enfoque = /a mano|sin sistema|filas largas|errores|descontrol/.test(contexto) ? "problema"
    : /como |aprende|conoce|guia|consejo/.test(contexto) ? "educativo"
    : /demo|solicita|descubre|contrata/.test(contexto) ? "conversion"
    : /crece|crecer|futuro|nivel|tranquilidad/.test(contexto) ? "aspiracional"
    : /inventario|factur|cobro|ruta|precio|entrega|tecnico/.test(contexto) ? "funcional"
    : "beneficio";
  const puntos = base?.puntos ?? [];
  const palabras = contexto.split(/[^a-z]+/).filter(x => x.length > 3);
  const relevancia = (v: string) => palabras.filter(x => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(x)).length;
  const orden = [...puntos].sort((a,b) => relevancia(b)-relevancia(a));
  const oferta = base ? { frase: enfoque === "aspiracional" ? "Crece con " + p!.nombre : enfoque === "educativo" ? "Conoce " + p!.nombre : enfoque === "funcional" ? p!.nombre + " para tu negocio" : base.frase,
    puntos: enfoque === "problema" || enfoque === "conversion" ? orden : enfoque === "aspiracional" ? [] : orden.slice(0, enfoque === "funcional" ? 1 : 2) } : undefined;
  const cta = enfoque === "educativo" ? "Conoce más" : enfoque === "aspiracional" ? "Hablemos de tu negocio" : enfoque === "funcional" ? "Descubre cómo funciona" : enfoque === "beneficio" ? "Conoce la solución" : "Solicita tu demo hoy";
  const f = /^(caja que cobra a mano)$/i.test(frase.trim()) ? "¿Todavía cobras a mano?" : titularVisual(frase).replace(/[.。]+$/, "");
  const tam = cuadrada ? (f.length > 40 ? 48 : 60) : f.length > 40 ? 64 : 78;
  const alto = cuadrada ? 1080 : 1920;
  const centrado = enfoque === "aspiracional" || enfoque === "educativo";
  const fondoMarca = p?.nombre === "FactHome" ? "#0F2744" : p?.nombre === "FumiPOS" ? "#0B2530" : "#0E1B26";
  const foto = fondo ? `data:${fondo.tipo};base64,${Buffer.from(fondo.datos).toString("base64")}` : null;
  const diseno = ((variante % 4) + 4) % 4;
  const lateral = cuadrada && diseno === 1;
  const superior = diseno === 2;
  const claro = diseno === 3 && !!p;
  const tinta = claro ? "#142337" : "#FFFFFF";
  const papel = claro ? "#F4F8FC" : fondoMarca;
  const normal = (v:string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const beneficios = orden.filter(v => !normal(f).includes(normal(v))).slice(0, enfoque === "aspiracional" ? 1 : 3);
  if (foto) {
    // La foto tiene su propio espacio: ningún panel ni texto pasa por encima de las personas.
    const z = zonaFoto(variante, cuadrada);
    const marca = p?.nombre ?? "Onetech";
    const nombreP = p?.nombre ?? "Onetech";
    const colorBoton = ({ FactPOS: "#FBBF24", FactHome: "#E9A23B", FumiPOS: "#5EEAD4", Prezcio: "#FFB81C" } as Record<string,string>)[nombreP] ?? acento;
    const colorFuerte = ({ FactPOS: "#0E7490", FactHome: "#B44D27", FumiPOS: "#0F766E", Prezcio: "#1D4470" } as Record<string,string>)[nombreP] ?? "#1D4ED8";
    if (z.estilo === "degradado" || z.estilo === "degradado-claro") {
      const luz = z.estilo === "degradado-claro";
      const nombre = p?.nombre ?? "Onetech";
      const fuerte = luz ? colorFuerte : acento;
      const boton = colorBoton;
      const fondo3 = luz ? "#F4F8FC" : fondoMarca;
      const tinta3 = luz ? "#142337" : "#FFFFFF";
      const rgb = (h: string) => [1,3,5].map(i => parseInt(h.slice(i, i+2), 16)).join(",");
      const palabras = f.split(" ");
      const corte = Math.max(1, Math.ceil(palabras.length * 0.55));
      const tamT = cuadrada ? (f.length > 30 ? 50 : 58) : (f.length > 30 ? 78 : 88);
      const items = beneficios.slice(0, cuadrada ? 3 : 2);
      const check = (c: string) => svg(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="${c}" stroke-width="2"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`).toString("base64"));
      const wa = svg(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#25D366" d="M16 2a14 14 0 0 0-12 21L2 30l7-2a14 14 0 1 0 7-26Z"/><path fill="white" d="M11 8c-2 0-3 2-3 4 0 5 6 11 11 12 2 0 5-2 5-4l-5-3-2 2c-3-1-5-3-6-6l2-2-2-3Z"/></svg>`).toString("base64"));
      // Feed: foto a la derecha y degradado horizontal; historia: foto arriba y degradado hacia abajo.
      const velo = cuadrada
        ? `linear-gradient(90deg, rgba(${rgb(fondo3)},1) 0%, rgba(${rgb(fondo3)},0.85) 14%, rgba(${rgb(fondo3)},0) 42%)`
        : `linear-gradient(180deg, rgba(${rgb(fondo3)},0) 62%, rgba(${rgb(fondo3)},0.9) 90%, rgba(${rgb(fondo3)},1) 100%)`;
      const columna = cuadrada ? { left: 56, top: 52, bottom: 48, width: 520 } : { left: 60, top: z.h - 190, bottom: 240, width: 960 };
      const r3 = new ImageResponse(
        <div style={{width:1080,height:alto,display:"flex",position:"relative",background:fondo3,color:tinta3,fontFamily:"Plex",overflow:"hidden"}}>
          <img src={foto} width={z.w} height={z.h} style={{position:"absolute",left:z.x,top:z.y,width:z.w,height:z.h,objectFit:"cover",objectPosition:"center 35%"}}/>
          <div style={{position:"absolute",display:"flex",left:z.x,top:z.y,width:z.w,height:z.h,backgroundImage:velo}}/>
          {/* Brillo de color detrás del texto: da profundidad al fondo liso. */}
          <div style={{position:"absolute",display:"flex",left:0,top:0,width:1080,height:alto,backgroundImage:cuadrada
            ? `radial-gradient(circle at 18% 78%, rgba(${rgb(fuerte)},${luz?0.14:0.30}) 0%, rgba(${rgb(fuerte)},0) 45%), radial-gradient(circle at 8% 8%, rgba(${rgb(boton)},${luz?0.10:0.16}) 0%, rgba(${rgb(boton)},0) 30%)`
            : `radial-gradient(circle at 20% 82%, rgba(${rgb(fuerte)},${luz?0.14:0.30}) 0%, rgba(${rgb(fuerte)},0) 42%)`}}/>
          {/* Curvas de color en la esquina inferior derecha. */}
          <div style={{position:"absolute",display:"flex",right:-260,bottom:-330,width:620,height:460,borderRadius:310,background:boton,transform:"rotate(-28deg)"}}/>
          <div style={{position:"absolute",display:"flex",right:-300,bottom:-380,width:620,height:460,borderRadius:310,background:fuerte,transform:"rotate(-28deg)"}}/>
          {cuadrada && <div style={{position:"absolute",display:"flex",left:luz?46:56,top:luz?38:46,background:luz?"#0E1B26":"transparent",padding:luz?"8px 12px":0,borderRadius:12}}><img src={svg(LOGO)} height={50} style={{height:50,maxWidth:260,objectFit:"contain"}}/></div>}
          <div style={{position:"absolute",display:"flex",flexDirection:"column",justifyContent:cuadrada?"center":"flex-start",gap:cuadrada?16:22,...columna,...(cuadrada?{top:110}:{})}}>
            {!cuadrada && <div style={{display:"flex",alignSelf:"flex-start",background:luz?"#0E1B26":"transparent",padding:luz?"8px 12px":0,borderRadius:12}}><img src={svg(LOGO)} height={52} style={{height:52,maxWidth:280,objectFit:"contain"}}/></div>}
            <div style={{display:"flex",alignItems:"center",gap:16,fontFamily:"Sora",fontSize:cuadrada?52:76}}>{p?.logo ? <img src={svg(p.logo)} width={cuadrada?64:90} height={cuadrada?64:90} style={{borderRadius:16}}/> : null}<span style={{display:"flex"}}>{nombre}</span></div>
            <div style={{display:"flex",flexWrap:"wrap",columnGap:tamT*0.26,fontFamily:"Sora",fontSize:tamT,lineHeight:1.08}}>{palabras.map((w,i)=><span key={i} style={{display:"flex",whiteSpace:"nowrap",color:i<corte?tinta3:fuerte}}>{w}</span>)}</div>
            <div style={{display:"flex",flexDirection:"column",gap:cuadrada?10:14}}>{items.map(v=><div key={v} style={{display:"flex",alignItems:"center",gap:14,fontSize:cuadrada?26:38}}><img src={check(fuerte)} width={cuadrada?30:42} height={cuadrada?30:42}/>{v}</div>)}</div>
            <div style={{display:"flex",alignSelf:"flex-start",background:boton,color:"#0E1B26",borderRadius:999,padding:cuadrada?"16px 34px":"22px 46px",fontFamily:"Sora",fontSize:cuadrada?30:40,marginTop:6}}>{cta}</div>
            <div style={{display:"flex",alignItems:"center",gap:12,fontSize:cuadrada?24:32,color:luz?"#3A4A5E":"#DCE3EF"}}><img src={wa} width={cuadrada?32:42} height={cuadrada?32:42}/>809-723-0340  |  onetechrd.com</div>
          </div>
        </div>,{width:1080,height:alto,fonts:[{name:"Sora",data:buf(SORA_800),weight:800,style:"normal"},{name:"Plex",data:buf(PLEX_500),weight:500,style:"normal"}]});
      return new Uint8Array(await r3.arrayBuffer());
    }
    const lista = beneficios.slice(0, cuadrada ? 2 : (z.estilo === "tarjeta" || z.estilo === "marco") ? 2 : 3);
    const t = { producto: cuadrada ? 52 : 64, titulo: cuadrada ? (f.length > 34 ? 46 : 53) : (f.length > 34 ? 60 : 68), punto: cuadrada ? 26 : 30, cta: cuadrada ? 24 : 27, logo: cuadrada ? 46 : 56, tel: cuadrada ? 21 : 24 };
    const claro2 = z.estilo === "marco";
    const fondo2 = claro2 ? "#F4F8FC" : fondoMarca;
    const tinta2 = claro2 ? "#142337" : "#FFFFFF";
    const titulo2 = claro2 ? "#142337" : acento;
    const Producto = () => <div style={{display:"flex",alignItems:"center",gap:14,fontFamily:"Sora",fontSize:t.producto}}>{p?.logo ? <img src={svg(p.logo)} width={t.producto+8} height={t.producto+8} style={{borderRadius:14}}/> : null}<span style={{display:"flex"}}>{marca}</span></div>;
    const corteT = Math.max(1, Math.ceil(f.split(" ").length * 0.5));
    const Titulo = () => <div style={{display:"flex",flexWrap:"wrap",columnGap:t.titulo*0.26,fontFamily:"Sora",fontSize:t.titulo,lineHeight:1.06}}>{f.split(" ").map((w,i)=><span key={i} style={{display:"flex",whiteSpace:"nowrap",color:i<corteT?tinta2:(claro2?colorFuerte:titulo2)}}>{w}</span>)}</div>;
    const Puntos = () => <div style={{display:"flex",flexDirection:"column",gap:8}}>{lista.map(v=><div key={v} style={{display:"flex",alignItems:"center",gap:12,fontSize:t.punto}}><span style={{display:"flex",width:16,height:16,borderRadius:8,background:acento}}/>{v}</div>)}</div>;
    const Cierre = () => <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:20}}>
      <div style={{display:"flex",background:acento,color:"#0E1B26",borderRadius:14,padding:cuadrada?"12px 20px":"14px 24px",fontFamily:"Sora",fontSize:t.cta}}>{cta}</div>
      <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:6}}>
        <div style={{display:"flex",background:claro2?"#0E1B26":"transparent",padding:claro2?"6px 10px":0,borderRadius:10}}><img src={svg(LOGO)} height={t.logo} style={{height:t.logo,maxWidth:260,objectFit:"contain"}}/></div>
        <div style={{display:"flex",fontSize:t.tel,color:claro2?"#3A4A5E":"#C9D2E3"}}>809-723-0340 · onetechrd.com</div>
      </div>
    </div>;
    const Foto = () => <div style={{position:"absolute",display:"flex",left:z.x,top:z.y,width:z.w,height:z.h,borderRadius:z.radio,overflow:"hidden"}}>
      <img src={foto} width={z.w} height={z.h} style={{width:z.w,height:z.h,objectFit:"cover",objectPosition:"center 40%"}}/>
    </div>;
    // Borde diagonal: una franja que entra como máximo ~65 px en el borde de la foto, nunca sobre el centro.
    const Corte = ({arriba}:{arriba:boolean}) => <>
      <div style={{position:"absolute",display:"flex",left:-60,width:1200,height:120,background:fondo2,top:arriba ? z.y+z.h-40 : z.y-80, transform:"rotate(-2.4deg)"}}/>
      {/* Dos franjas de color en el corte: la de marca y la del botón, más gruesas que una línea. */}
      <div style={{position:"absolute",display:"flex",left:-60,width:1200,height:22,background:acento,top:arriba ? z.y+z.h-48 : z.y+26, transform:"rotate(-2.4deg)"}}/>
      <div style={{position:"absolute",display:"flex",left:-60,width:1200,height:10,background:colorBoton,top:arriba ? z.y+z.h-66 : z.y+56, transform:"rotate(-2.4deg)"}}/>
    </>;
    const pie = cuadrada ? 44 : 250;   // historias: los botones de Instagram tapan la parte de abajo
    const cabeza = cuadrada ? 44 : 220;
    let cuerpo: React.ReactNode;
    if (z.estilo === "arriba") cuerpo = <>
      <Foto/><Corte arriba/>
      <div style={{position:"absolute",display:"flex",flexDirection:"column",gap:cuadrada?10:40,left:55,width:970,top:z.y+z.h+(cuadrada?8:24),bottom:pie,justifyContent:cuadrada?"space-between":"flex-start"}}>
        <div style={{display:"flex",flexDirection:"column",gap:cuadrada?8:14}}><Producto/><Titulo/><Puntos/></div><Cierre/>
      </div></>;
    else if (z.estilo === "abajo") cuerpo = <>
      <Foto/><Corte arriba={false}/>
      <div style={{position:"absolute",display:"flex",flexDirection:"column",gap:cuadrada?10:40,left:55,width:970,top:cabeza,bottom:alto-z.y+(cuadrada?16:40),justifyContent:cuadrada?"space-between":"flex-start"}}>
        <div style={{display:"flex",flexDirection:"column",gap:cuadrada?8:14}}><Producto/><Titulo/><Puntos/></div><Cierre/>
      </div></>;
    else if (z.estilo === "lado") cuerpo = <>
      <Foto/>
      <div style={{position:"absolute",display:"flex",top:-40,bottom:-40,left:z.x-70,width:110,background:fondo2,transform:"rotate(4deg)",borderRight:`12px solid ${acento}`}}/>
      <div style={{position:"absolute",display:"flex",flexDirection:"column",left:48,width:z.x-90,top:48,bottom:44,justifyContent:"space-between"}}>
        <div style={{display:"flex",flexDirection:"column",gap:10}}><Producto/><div style={{display:"flex",flexWrap:"wrap",columnGap:12,fontFamily:"Sora",fontSize:f.length>30?42:48,lineHeight:1.06,color:acento}}>{f.split(" ").map((w,i)=><span key={i} style={{display:"flex",whiteSpace:"nowrap"}}>{w}</span>)}</div><Puntos/></div>
        <div style={{display:"flex",flexDirection:"column",gap:14}}>
          <div style={{display:"flex",alignSelf:"flex-start",background:acento,color:"#0E1B26",borderRadius:14,padding:"12px 20px",fontFamily:"Sora",fontSize:t.cta}}>{cta}</div>
          <img src={svg(LOGO)} height={t.logo} style={{height:t.logo,maxWidth:240,objectFit:"contain"}}/>
          <div style={{display:"flex",fontSize:t.tel,color:"#C9D2E3"}}>809-723-0340 · onetechrd.com</div>
        </div>
      </div></>;
    else cuerpo = <>
      {/* «tarjeta» (oscuro) y «marco» (claro): la foto enmarcada con esquinas redondas entre el titular y el cierre. */}
      <div style={{position:"absolute",display:"flex",flexDirection:"column",gap:cuadrada?8:14,left:55,width:970,top:cabeza,height:z.y-cabeza-(cuadrada?14:28),justifyContent:"flex-end"}}><Producto/><Titulo/></div>
      <Foto/>
      <div style={{position:"absolute",display:"flex",flexDirection:"column",gap:cuadrada?10:40,left:55,width:970,top:z.y+z.h+(cuadrada?14:36),bottom:pie,justifyContent:cuadrada?"space-between":"flex-start"}}><Puntos/><Cierre/></div></>;
    const resultado = new ImageResponse(
      <div style={{width:1080,height:alto,display:"flex",position:"relative",background:fondo2,color:tinta2,fontFamily:"Plex",overflow:"hidden"}}>
        {/* Franja de acento en una esquina libre: nunca sobre el teléfono ni sobre la foto. */}
        {(z.estilo==="abajo"||z.estilo==="marco"||!cuadrada) && z.estilo!=="lado" && <div style={{position:"absolute",display:"flex",width:220,height:34,background:acento,...(z.estilo==="abajo"||z.estilo==="marco"?{top:28}:{bottom:28}),right:-40,transform:"rotate(-35deg)"}}/>}
        {cuerpo}
      </div>,{width:1080,height:alto,fonts:[{name:"Sora",data:buf(SORA_800),weight:800,style:"normal"},{name:"Plex",data:buf(PLEX_500),weight:500,style:"normal"}]});
    return new Uint8Array(await resultado.arrayBuffer());
  }
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#0d121b", fontFamily: "Plex", color: "#fff" }}>
        {foto
          ? <img src={foto} width={1080} height={alto} style={{ position: "absolute", top: 0, left: 0, width: 1080, height: alto, objectFit: "cover" }} />
          : <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: alto, display: "flex", backgroundImage: `radial-gradient(circle at 20% 15%, ${acento}66, transparent 55%), radial-gradient(circle at 85% 90%, #3D7BFF44, transparent 50%)` }} />}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: alto, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(8,12,20,.88) 0%, rgba(8,12,20,0) 22%, rgba(8,12,20,0) 40%, rgba(8,12,20,.94) 60%, rgba(8,12,20,.95) 100%)" }} />
        <div style={{ position:"absolute", right:-160, bottom:-190, width:560, height:340, borderRadius:280, background:acento, opacity:0.65, transform:"rotate(-24deg)", display:"flex" }}/>
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: alto, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: cuadrada ? "24px 70px 70px" : "90px 80px 280px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 20 }}>
            <img src={svg(LOGO)} height={78} style={{ height: 78, maxWidth: 330, objectFit: "contain" }} />
            {p && <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: "Sora", fontSize: 52, color: "#fff" }}>
              {p.logo && <img src={svg(p.logo)} width={86} height={86} style={{ borderRadius: 18 }} />}{p.nombre}
            </div>}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: cuadrada ? 12 : 20, alignItems: centrado ? "center" : "flex-start" }}>
            <div style={{ width: 130, height: 8, borderRadius: 7, background: acento }} />
            <div style={{ fontFamily: "Sora", fontSize: tam, lineHeight: 1.05, letterSpacing: -2, display: "flex", textAlign: centrado ? "center" : "left" }}>{f}</div>
            {oferta && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: cuadrada ? 32 : 42, color: acento, fontFamily: "Sora", display: "flex" }}>{oferta.frase}</div>
              {beneficios.map(punto => <div key={punto} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: cuadrada ? 26 : 34 }}><span style={{ width: 12, height: 12, borderRadius: 6, background: acento }} />{punto}</div>)}
            </div>}
            <div style={{ display: "flex", fontFamily: "Sora", fontSize: cuadrada ? 30 : 38 }}>{cta}</div>
            <div style={{ display: "flex", alignSelf: centrado ? "center" : "flex-start", alignItems: "center", gap: 14, padding: "18px 30px", borderRadius: 999, background: acento, color: "#0E1B26", fontSize: cuadrada ? 28 : 32 }}>
              <img width={36} height={36} src={svg(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#075e54" d="M16 2a14 14 0 0 0-12 21L2 30l7-2a14 14 0 1 0 7-26Z"/><path fill="white" d="M11 8c-2 0-3 2-3 4 0 5 6 11 11 12 2 0 5-2 5-4l-5-3-2 2c-3-1-5-3-6-6l2-2-2-3Z"/></svg>`).toString("base64"))} />809-723-0340 · onetechrd.com
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: alto, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
  );
  return new Uint8Array(await r.arrayBuffer());
}

/** Felicitación de una fecha especial: Valeria vestida para el día, el saludo en grande y la marca. 1080×1350. */
export async function imagenFestiva(saludo: string, fecha: string, frase = ""): Promise<Uint8Array> {
  const { atuendoDe, valeriaSvg } = await import("@/lib/valeria-avatar");
  const valeria = `data:image/svg+xml;base64,${Buffer.from(valeriaSvg(atuendoDe(new Date(`${fecha}T16:00:00Z`)))).toString("base64")}`;
  const patria = /independencia|duarte|restauraci|constituci/i.test(saludo);
  const acento = patria ? "#CE1126" : /navidad|nochebuena/i.test(saludo) ? "#D62839" : /madre|valent|mujer/i.test(saludo) ? "#FF8FB1" : "#3D7BFF";
  const tam = saludo.length > 32 ? 80 : 96;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "80px 80px 70px", background: "#0d121b",
        backgroundImage: `radial-gradient(circle at 50% 32%, ${acento}55, transparent 52%), radial-gradient(circle at 90% 95%, #3D7BFF33, transparent 50%)`, fontFamily: "Plex", color: "#fff" }}>
        <img src={svg(LOGO)} height={48} style={{ height: 48 }} />
        {patria && <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 18, display: "flex" }}><div style={{ flex: 1, background: "#002D62" }} /><div style={{ flex: 1, background: "#CE1126" }} /></div>}
        <img src={valeria} width={520} height={520} style={{ width: 520, height: 520, borderRadius: 260, border: `10px solid ${acento}` }} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <div style={{ fontFamily: "Sora", fontSize: tam, lineHeight: 1.05, letterSpacing: -2, textAlign: "center", display: "flex", justifyContent: "center" }}>{saludo}</div>
          {frase && <div style={{ fontSize: 38, color: "#c9d2e3", textAlign: "center", display: "flex", justifyContent: "center", maxWidth: 880 }}>{frase}</div>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, color: "#c9d2e3" }}>Valeria y todo el equipo de Onetech</div>
      </div>
    ),
    { width: 1080, height: 1350, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
  );
  return new Uint8Array(await r.arrayBuffer());
}

/** Capa transparente para poner encima de un video vertical: el gancho arriba sobre un degradado y la marca abajo. 1080×1920. */
export async function capaVideo(gancho: string): Promise<Uint8Array> {
  const tam = gancho.length > 40 ? 76 : gancho.length > 24 ? 88 : 104;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", fontFamily: "Plex", color: "#fff" }}>
        <div style={{ display: "flex", flexDirection: "column", padding: "250px 70px 120px", backgroundImage: "linear-gradient(180deg, rgba(5,10,20,0.85), rgba(5,10,20,0.55) 65%, rgba(5,10,20,0))" }}>
          <div style={{ fontFamily: "Sora", fontSize: tam, lineHeight: 1.05, letterSpacing: -2, display: "flex", textShadow: "0 4px 24px rgba(0,0,0,0.5)" }}>{gancho}</div>
        </div>
        <div style={{ display: "flex", justifyContent: "center", padding: "0 0 300px" }}>
          <div style={{ display: "flex", alignItems: "center", padding: "18px 34px", borderRadius: 999, background: "rgba(5,10,20,0.7)" }}>
            <img src={svg(LOGO)} height={44} style={{ height: 44 }} />
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
  );
  return new Uint8Array(await r.arrayBuffer());
}
