import { writeFileSync } from "fs";
import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO } from "./lib/marca-og";
import { PRODUCTOS } from "./lib/imagen-marca";
const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;
const ORDEN = ["FactPOS", "FactHome", "FactServi", "Prezcio"];
const PARA: Record<string, string> = { FactPOS: "Colmados y supermercados", FactHome: "Mueblerías", FactServi: "Empresas de servicios", Prezcio: "Precios en tienda" };
const sis = [...PRODUCTOS].sort((a, b) => ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre));
const fuentes = [{ name: "Sora", data: buf(SORA_800), weight: 800 as const, style: "normal" as const }, { name: "Plex", data: buf(PLEX_500), weight: 500 as const, style: "normal" as const }];
const clamp = (x: number) => Math.max(0, Math.min(1, x));
async function cuadro(p: number) {
  const listo = p >= 1;
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "150px 80px 170px", color: "#fff", fontFamily: "Plex",
      background: "#0B1430", backgroundImage: "radial-gradient(circle at 50% 35%, #3D7BFF55, transparent 50%), radial-gradient(circle at 50% 110%, #1559B566, transparent 55%)" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
        <img src={svg(LOGO)} style={{ height: 74 }} />
        <div style={{ display: "flex", padding: "12px 28px", borderRadius: 999, border: "2px solid rgba(255,255,255,.2)", fontSize: 32, color: "#c9d2e3" }}>Algo nuevo para los negocios de RD</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
        <div style={{ fontFamily: "Sora", fontSize: 108, letterSpacing: -3, display: "flex" }}>{listo ? "¡Listo!" : "Cargando…"}</div>
        <div style={{ display: "flex", width: 860, height: 30, borderRadius: 15, background: "rgba(255,255,255,.1)", marginTop: 54, border: "2px solid rgba(141,184,255,.35)" }}>
          <div style={{ display: "flex", width: Math.round(856 * clamp(p)), height: 26, borderRadius: 13, background: "#3D7BFF" }} />
        </div>
        <div style={{ fontFamily: "Sora", fontSize: 48, color: "#8DB8FF", marginTop: 24, display: "flex" }}>{`${Math.round(clamp(p) * 100)}%`}</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, width: 920, marginTop: 80 }}>
          {sis.map((x, i) => {
            const o = clamp((p - (0.12 + i * 0.22)) / 0.08);
            return (
              <div key={x.nombre} style={{ width: 448, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, padding: "34px 10px", borderRadius: 28, opacity: o,
                background: "rgba(255,255,255,.07)", border: `2px solid ${x.color}66`, transform: `translateY(${Math.round((1 - o) * 30)}px)` }}>
                <img src={svg(x.logo)} style={{ width: 110, height: 110, borderRadius: 26 }} />
                <div style={{ fontFamily: "Sora", fontSize: 40, display: "flex" }}>{x.nombre}</div>
                <div style={{ fontSize: 28, color: "#c9d2e3", display: "flex" }}>{PARA[x.nombre]}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ display: "flex", padding: "22px 54px", borderRadius: 999, background: "#3D7BFF", fontFamily: "Sora", fontSize: 40, opacity: listo ? 1 : 0 }}>Síguenos @onetechrd</div>
    </div>,
    { width: 1080, height: 1920, fonts: fuentes });
  return Buffer.from(await r.arrayBuffer());
}
(async () => {
  const fps = 15, carga = 7.5, final = 2.5;
  const n = Math.round((carga + final) * fps);
  for (let f = 0; f < n; f++) {
    const t = f / fps;
    // Avanza con pausas pequeñas, como una carga real.
    const lin = t / carga;
    const p = t >= carga ? 1 : Math.min(0.99, lin + 0.03 * Math.sin(lin * 9));
    writeFileSync(`/tmp/cargando/f${String(f).padStart(4, "0")}.png`, await cuadro(p));
  }
  console.log("cuadros", n);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
