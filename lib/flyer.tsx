import { ImageResponse } from "next/og";
import sharp from "sharp";
import { publico } from "@/lib/tienda";
import { SORA_800, PLEX_500, FACTPOS, FUMIPOS, PREZCIO } from "@/lib/marca-og";

/** Flyer 1080×1350 de cada producto para redes: foto arriba, beneficios, precio y cómo registrarse. */
export const FLYERS = {
  factpos: {
    nombre: "FactPOS", logo: FACTPOS, fondo: "#0E1B26", tarjeta: "#15283A", acento: "#60A5FA",
    t1: "Vende rápido y factura e-CF,", t2: "aunque se vaya el internet.",
    puntos: ["Caja rápida con ofertas y precios por cliente", "Facturación electrónica e-CF con la DGII", "Inventario y ventas en tu celular"],
    precio: "25", unidad: "al día", url: "onetechrd.com/factpos",
  },
  fumipos: {
    nombre: "FactServi", logo: FUMIPOS, fondo: "#0B2530", tarjeta: "#12333F", acento: "#5EEAD4",
    t1: "Tus técnicos, rutas y facturas", t2: "en un solo sistema.",
    puntos: ["Rutas y servicios recurrentes por técnico", "App del técnico que funciona sin internet", "Constancias, contratos y facturación e-CF"],
    precio: "2,190", unidad: "al mes", url: "onetechrd.com/factservi",
  },
  prezcio: {
    nombre: "Prezcio", logo: PREZCIO, fondo: "#0B1F33", tarjeta: "#13304C", acento: "#FFD23F",
    t1: "Que tus clientes vean", t2: "el precio al instante.",
    puntos: ["Escanean y ven el precio y tus ofertas", "Funciona aun sin internet", "Precios directo de tu sistema, solos"],
    precio: "1,990", unidad: "al mes", url: "onetechrd.com/prezcio",
  },
} as const;
export type Flyer = keyof typeof FLYERS;

const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;

export async function flyer(slug: Flyer, foto: string | null): Promise<Uint8Array> {
  const p = FLYERS[slug];
  const ALTO_FOTO = 700;
  const r = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: p.fondo, fontFamily: "Plex", color: "#fff", position: "relative" }}>
        <div style={{ display: "flex", position: "relative", width: 1080, height: ALTO_FOTO }}>
          {foto && <img src={foto} width={1080} height={ALTO_FOTO} style={{ position: "absolute", top: 0, left: 0, width: 1080, height: ALTO_FOTO, objectFit: "cover" }} />}
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 260, display: "flex", backgroundImage: `linear-gradient(to bottom, ${p.fondo}00, ${p.fondo})` }} />
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 200, display: "flex", backgroundImage: "linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0))" }} />
          <div style={{ position: "absolute", top: 48, left: 56, display: "flex", alignItems: "center", gap: 18, padding: "12px 30px 12px 12px", borderRadius: 999, background: "rgba(10,14,22,0.72)" }}>
            <img src={svg(p.logo)} width={72} height={72} style={{ borderRadius: 18 }} />
            <span style={{ fontFamily: "Sora", fontSize: 44, letterSpacing: -1 }}>{p.nombre}</span>
          </div>
          <div style={{ position: "absolute", top: 60, right: 56, display: "flex", padding: "14px 24px", borderRadius: 999, background: p.acento, color: p.fondo, fontFamily: "Sora", fontSize: 26, letterSpacing: 1 }}>15 DÍAS GRATIS</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "0 64px 56px", marginTop: -70, flex: 1 }}>
          <div style={{ display: "flex", flexDirection: "column", fontFamily: "Sora", fontSize: 60, lineHeight: 1.08, letterSpacing: -1.5 }}>
            <span>{p.t1}</span>
            <span style={{ color: p.acento }}>{p.t2}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 28 }}>
            {p.puntos.map((x) => (
              <div key={x} style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 31, color: "#E6ECF5" }}>
                <div style={{ width: 34, height: 34, borderRadius: 17, background: p.acento, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width="22" height="22" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke={p.fondo} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
                <span>{x}</span>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 18, marginTop: "auto" }}>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", width: 290, padding: "22px 26px", borderRadius: 24, background: p.tarjeta }}>
              <span style={{ fontSize: 22, color: "#B8C4D6" }}>Desde</span>
              <span style={{ fontFamily: "Sora", fontSize: 44, lineHeight: 1.1 }}>{`RD$ ${p.precio}`}</span>
              <span style={{ fontSize: 22, color: "#B8C4D6" }}>{`${p.unidad} · sin tarjeta`}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, padding: "22px 30px", borderRadius: 24, background: p.acento, color: p.fondo }}>
              <span style={{ fontSize: 24 }}>Registra tu empresa y descárgalo</span>
              <span style={{ fontFamily: "Sora", fontSize: 38, letterSpacing: -0.5 }}>{p.url}</span>
              <span style={{ fontSize: 26, display: "flex", alignItems: "center", gap: 10 }}>WhatsApp 809-835-5499</span>
            </div>
          </div>
        </div>
      </div>
    ),
    { width: 1080, height: 1350, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] },
  );
  return new Uint8Array(await r.arrayBuffer());
}

/** Foto del producto (de la cola mk_fotos) lista para el flyer: JPEG del tamaño justo, como data URL. */
export async function fotoFlyer(slug: Flyer): Promise<string | null> {
  const { data } = await publico().rpc("mk_foto", { p_nombre: slug });
  if (!data) return null;
  const jpg = await sharp(Buffer.from(data as string, "base64")).resize(1080, 700, { fit: "cover", position: "attention" }).jpeg({ quality: 86 }).toBuffer();
  return `data:image/jpeg;base64,${jpg.toString("base64")}`;
}

