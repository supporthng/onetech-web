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
