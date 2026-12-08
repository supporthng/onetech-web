import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO, FACTPOS, FUMIPOS, PREZCIO } from "@/lib/marca-og";

/** Imagen de marca 1080×1080 para una publicación: el titular sobre los colores de Onetech (gratis, sin IA). */
const PRODUCTOS = [
  { re: /factpos/i, nombre: "FactPOS", logo: FACTPOS, color: "#60A5FA" },
  { re: /fumipos|fumigad/i, nombre: "FumiPOS", logo: FUMIPOS, color: "#5EEAD4" },
  { re: /prezcio|verificador/i, nombre: "Prezcio", logo: PREZCIO, color: "#FFD23F" },
];
const COLORES = ["#3D7BFF", "#2DD4BF", "#8DB8FF", "#A3E635"];
const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;

export async function imagenMarca(titular: string, texto: string, variante = 0): Promise<Uint8Array> {
  const p = PRODUCTOS.find((x) => x.re.test(titular)) ?? PRODUCTOS.find((x) => x.re.test(texto));
  const acento = p?.color ?? COLORES[variante % COLORES.length];
  const t = titular.trim().replace(/[.。]+$/, "");
  const tam = t.length > 60 ? 70 : t.length > 38 ? 84 : 100;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#0d121b",
        backgroundImage: `radial-gradient(circle at ${variante % 2 ? "85% 15%" : "15% 10%"}, ${acento}55, transparent 55%), radial-gradient(circle at 90% 95%, #3D7BFF33, transparent 50%)`, fontFamily: "Plex", color: "#fff" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <img src={svg(LOGO)} height={54} style={{ height: 54 }} />
          {p && (
            <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 26px 12px 12px", borderRadius: 999, background: "rgba(255,255,255,0.07)", border: "2px solid rgba(255,255,255,0.12)", fontSize: 34 }}>
              <img src={svg(p.logo)} width={58} height={58} style={{ borderRadius: 14 }} />{p.nombre}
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
 * Convierte contenido editorial (incluso Markdown o párrafos largos de la IA)
 * en un titular corto que pueda leerse en una historia en tres segundos.
 * Preferimos una frase completa; nunca colocamos todo el cuerpo de la publicación.
 */
export function titularHistoria(frase: string, respaldo = ""): string {
  const limpiar = (valor: string) => valor
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/\*\*|__|[\x60*_#]/g, "")
    .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
    .replace(/\{enlace\}/gi, " ")
    .replace(/\s+/g, " ").trim();
  const fuente = limpiar(frase) || limpiar(respaldo);
  if (!fuente) return "Haz crecer tu negocio";
  const primero = fuente.split(/(?<=[.!?])\s+|\s*[\n\r]+\s*/)[0].trim();
  const palabras = (primero || fuente).split(/\s+/);
  // 11 palabras / 72 caracteres como máximo: legible y dentro de zona segura.
  const elegidas: string[] = [];
  for (const palabra of palabras) {
    if (elegidas.length >= 11 || (elegidas.join(" ").length + palabra.length + 1 > 72 && elegidas.length >= 4)) break;
    elegidas.push(palabra);
  }
  return elegidas.join(" ").replace(/[\s,;:…-]+$/, "") || "Haz crecer tu negocio";
}

/**
 * Imagen vertical 1080×1920: gancho breve, foto de fondo y márgenes seguros
 * para controles de Instagram, Facebook y WhatsApp.
 */
export async function imagenHistoria(frase: string, texto: string, fondo?: { datos: Uint8Array; tipo: string }, variante = 0): Promise<Uint8Array> {
  const p = PRODUCTOS.find((x) => x.re.test(frase)) ?? PRODUCTOS.find((x) => x.re.test(texto));
  const acento = p?.color ?? COLORES[variante % COLORES.length];
  const f = titularHistoria(frase, texto);
  const tam = f.length > 58 ? 60 : f.length > 40 ? 72 : f.length > 25 ? 84 : 96;
  const foto = fondo ? `data:${fondo.tipo};base64,${Buffer.from(fondo.datos).toString("base64")}` : null;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#0d121b", fontFamily: "Plex", color: "#fff" }}>
        {foto
          ? <img src={foto} width={1080} height={1920} style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1920, objectFit: "cover" }} />
          : <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1920, display: "flex", backgroundImage: `radial-gradient(circle at 20% 15%, ${acento}66, transparent 55%), radial-gradient(circle at 85% 90%, #3D7BFF44, transparent 50%)` }} />}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1920, display: "flex", backgroundImage: "linear-gradient(180deg, rgba(8,12,20,.65) 0%, rgba(8,12,20,.12) 30%, rgba(8,12,20,.68) 53%, rgba(8,12,20,.92) 82%, rgba(8,12,20,.96) 100%)" }} />
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 1920, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "250px 80px 300px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <img src={svg(LOGO)} height={56} style={{ height: 56 }} />
            {p && (
              <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "10px 24px 10px 10px", borderRadius: 999, background: "rgba(13,18,27,0.78)", border: "2px solid rgba(255,255,255,0.18)", fontSize: 34 }}>
                <img src={svg(p.logo)} width={56} height={56} style={{ borderRadius: 14 }} />{p.nombre}
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 36, maxWidth: 920, padding: "38px 0" }}>
            <div style={{ width: 130, height: 12, borderRadius: 6, background: acento }} />
            <div style={{ fontFamily: "Sora", fontSize: tam, lineHeight: 1.12, letterSpacing: -1.5, display: "flex", flexWrap: "wrap", overflowWrap: "anywhere", maxWidth: 920 }}>{f}</div>
            <div style={{ display: "flex", alignSelf: "flex-start", alignItems: "center", gap: 14, padding: "18px 28px", borderRadius: 999, background: "#25D366", color: "#062b16", fontSize: 31 }}>
              <span style={{ width: 18, height: 18, borderRadius: 9, background: "#062b16" }} />809-723-0340 · onetechrd.com
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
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
