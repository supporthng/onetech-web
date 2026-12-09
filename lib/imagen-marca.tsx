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

export function titularVisual(valor: string, alternativo = "Tecnología para tu negocio"): string {
  const limpiar = (v: string) => v.replace(/[*_`#~]/g, "").replace(/\p{Extended_Pictographic}|\p{Cf}|\uFE0F/gu, "").replace(/\s+/g, " ").trim();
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
  if (p && oferta && foto && diseno !== 0) {
    const resultado = new ImageResponse(
      <div style={{width:1080,height:alto,display:"flex",position:"relative",background:papel,color:tinta,fontFamily:"Plex",overflow:"hidden"}}>
        <img src={foto} width={1080} height={alto} style={{position:"absolute",top:0,left:0,width:1080,height:alto,objectFit:"cover"}}/>
        <div style={{position:"absolute",display:"flex",width:240,height:38,background:acento,...(superior?{bottom:30}:{top:30}),right:-35,transform:"rotate(-35deg)"}}/>
        {/* El panel crece con el contenido: el fondo inclinado va dentro del bloque, así el texto nunca se sale del borde. */}
        <div style={css({position:"absolute",display:"flex",flexDirection:"column",gap:cuadrada?10:14,
          ...(lateral?{left:55,top:65,width:475}:{left:0,width:1080,...(superior?{top:0}:{bottom:0}),
            padding:superior?`${cuadrada?44:230}px 55px ${cuadrada?88:100}px`:`${cuadrada?104:110}px 55px ${cuadrada?44:250}px`})})}>
          <div style={css({position:"absolute",display:"flex",background:papel,
            ...(lateral?{width:790,height:alto+400,left:-245,top:-245,borderRadius:90,transform:"rotate(13deg)",borderRight:`18px solid ${acento}`}
              :{left:-120,width:1320,borderRadius:180,...(superior?{top:-400,bottom:0,transform:"rotate(-5deg)",borderBottom:`14px solid ${acento}`}:{top:0,bottom:-400,transform:"rotate(-6deg)",borderTop:`14px solid ${acento}`})})})}/>
          <div style={{display:"flex",alignItems:"center",gap:14,fontFamily:"Sora",fontSize:lateral?54:cuadrada?54:68}}>{p.logo&&<img src={svg(p.logo)} width={cuadrada?62:76} height={cuadrada?62:76}/>}<span style={{display:"flex"}}>{p.nombre}</span></div>
          {/* Cada palabra es un bloque: «e-CF» no se parte en dos líneas. */}
          <div style={{display:"flex",flexWrap:"wrap",columnGap:(lateral?46:cuadrada?48:68)*0.26,fontFamily:"Sora",fontSize:lateral?46:cuadrada?48:68,lineHeight:1.05,color:claro?"#142337":acento}}>{f.split(" ").map((w,i)=><span key={i} style={{display:"flex",whiteSpace:"nowrap"}}>{w}</span>)}</div>
          {beneficios.slice(0,cuadrada&&!lateral?2:3).map(v=><div key={v} style={{display:"flex",alignItems:"center",gap:12,fontSize:lateral?25:cuadrada?26:30}}><span style={{display:"flex",width:16,height:16,borderRadius:8,background:acento}}/>{v}</div>)}
          <div style={{display:"flex",alignSelf:"flex-start",background:acento,color:"#0E1B26",borderRadius:14,padding:cuadrada?"12px 20px":"14px 22px",fontFamily:"Sora",fontSize:cuadrada?24:27}}>{cta}</div>
          <div style={{display:"flex",alignItems:"center",gap:20}}>
            <div style={{display:"flex",background:claro?"#0E1B26":"transparent",padding:claro?8:0,borderRadius:10}}><img src={svg(LOGO)} height={cuadrada?48:58} style={{height:cuadrada?48:58,maxWidth:290,objectFit:"contain"}}/></div>
            {!lateral&&<div style={{display:"flex",fontSize:cuadrada?22:24}}>809-723-0340 · onetechrd.com</div>}
          </div>
          {lateral&&<div style={{display:"flex",fontSize:23}}>809-723-0340 · onetechrd.com</div>}
        </div>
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
