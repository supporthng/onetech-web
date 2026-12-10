import { writeFileSync, readFileSync } from "fs";
import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500 } from "./lib/marca-og";
const buf = (b: string) => Buffer.from(b, "base64");
const svg = (f: string) => `data:image/svg+xml;base64,${readFileSync(f).toString("base64")}`;
const P = [
  { n: "FactPOS", f: "factpos", t: "Colmados, supermercados y licorerías", c: "#2DD4BF" },
  { n: "FactHome", f: "facthome", t: "Mueblerías y electrodomésticos", c: "#E9A23B" },
  { n: "FactServi", f: "fumipos", t: "Empresas de servicios a domicilio", c: "#5EEAD4" },
  { n: "Prezcio", f: "prezcio", t: "Verificador de precios para tiendas", c: "#FFD23F" },
];
(async () => {
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: "72px 72px 64px", color: "#fff", fontFamily: "Plex",
      background: "#0B1430", backgroundImage: "radial-gradient(circle at 15% 8%, #3D7BFF66, transparent 45%), radial-gradient(circle at 95% 100%, #1559B555, transparent 50%)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <img src={svg("public/logo.svg")} style={{ height: 52 }} />
        <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: "2px solid rgba(255,255,255,.18)", fontSize: 26, color: "#c9d2e3" }}>Hecho en RD · desde 2016</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 80 }}>
        <div style={{ fontFamily: "Sora", fontSize: 56, color: "#c9d2e3", letterSpacing: -1 }}>Te presentamos</div>
        <div style={{ fontFamily: "Sora", fontSize: 128, lineHeight: 1, letterSpacing: -4, color: "#fff", marginTop: 6 }}>Onetech</div>
        <div style={{ width: 120, height: 8, borderRadius: 4, background: "#3D7BFF", marginTop: 26 }} />
        <div style={{ fontSize: 36, lineHeight: 1.35, color: "#dbe4f5", marginTop: 26, maxWidth: 860 }}>Sistemas para que tu negocio venda, cobre y se organice mejor.</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 22, marginTop: 70 }}>
        {P.map((p) => (
          <div key={p.n} style={{ width: 457, display: "flex", alignItems: "center", gap: 20, padding: "30px 24px", borderRadius: 24, background: "rgba(255,255,255,.06)", border: `2px solid ${p.c}55` }}>
            <img src={svg(`public/productos/${p.f}.svg`)} style={{ width: 76, height: 76, borderRadius: 18 }} />
            <div style={{ display: "flex", flexDirection: "column", width: 320 }}>
              <div style={{ fontFamily: "Sora", fontSize: 34, color: "#fff" }}>{p.n}</div>
              <div style={{ fontSize: 24, lineHeight: 1.3, color: "#c9d2e3", marginTop: 4 }}>{p.t}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18, marginTop: "auto" }}>
        <div style={{ display: "flex", padding: "20px 44px", borderRadius: 999, background: "#3D7BFF", fontFamily: "Sora", fontSize: 34 }}>Síguenos: te los presentamos uno a uno</div>
        <div style={{ fontSize: 28, color: "#c9d2e3" }}>WhatsApp 809-723-0340 · onetechrd.com</div>
      </div>
    </div>,
    { width: 1080, height: 1350, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] });
  writeFileSync("/tmp/va-img/presentacion.png", Buffer.from(await r.arrayBuffer())); console.log("ok");
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
