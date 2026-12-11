import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO } from "@/lib/marca-og";
import { PRODUCTOS, productoDe } from "@/lib/imagen-marca";

/**
 * Láminas de un carrusel del feed (1080×1350, 4:5). La historia va de lámina en lámina:
 * portada con el gancho → el problema → lo que cuesta → la solución → e-CF → el llamado por WhatsApp.
 * Todas llevan el logo, el número de lámina y la barra de avance, con los colores del sistema del que habla.
 */
export type Lamina = { titulo: string; texto: string };

const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;
const fuentes = () => [{ name: "Sora", data: buf(SORA_800), weight: 800 as const, style: "normal" as const }, { name: "Plex", data: buf(PLEX_500), weight: 500 as const, style: "normal" as const }];

const FONDOS: Record<string, string> = { FactHome: "#0F2744", FactPOS: "#0E1B26", FactServi: "#0B2530", Prezcio: "#0B1F33" };

/** Las láminas que trae una publicación (en guion), o null si no es un carrusel. */
export function laminasDe(guion: unknown): Lamina[] | null {
  const l = (guion as { laminas?: unknown } | null)?.laminas;
  if (!Array.isArray(l)) return null;
  const ok = l.filter((x): x is Lamina => !!x && typeof (x as Lamina).titulo === "string" && typeof (x as Lamina).texto === "string" && !!(x as Lamina).titulo.trim());
  return ok.length >= 2 ? ok.slice(0, 10) : null;
}

/** Ajusta el tamaño de la letra al largo del texto para que nunca se salga. */
const tam = (t: string, grande: number, pasos: [number, number][]) => pasos.reduce((s, [largo, v]) => (t.length > largo ? v : s), grande);

export async function imagenLamina(laminas: Lamina[], indice: number, tema: string, texto: string): Promise<Uint8Array> {
  const i = Math.max(0, Math.min(laminas.length - 1, indice));
  const l = laminas[i];
  const total = laminas.length;
  const portada = i === 0, cierre = i === total - 1;
  const nombre = productoDe(`${tema} ${texto} ${laminas.map((x) => x.titulo).join(" ")}`);
  const p = PRODUCTOS.find((x) => x.nombre === nombre);
  const acento = p?.color ?? "#3D7BFF";
  const fondo = p ? FONDOS[p.nombre] : "#0B1430";
  const ecf = /e-?cf|facturaci[oó]n electr[oó]nica/i.test(`${l.titulo} ${l.texto}`);
  const fTitulo = portada ? tam(l.titulo, 104, [[34, 92], [52, 80], [70, 68]]) : tam(l.titulo, 80, [[40, 70], [60, 60], [80, 52]]);
  const fTexto = tam(l.texto, 46, [[110, 42], [160, 38], [220, 34]]);
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "70px 76px 64px", color: "#fff", fontFamily: "Plex",
      background: fondo, backgroundImage: `radial-gradient(circle at ${portada ? "15% 10%" : cierre ? "50% 100%" : "100% 0%"}, ${acento}55, transparent 50%), radial-gradient(circle at 0% 100%, ${acento}22, transparent 45%)` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        {p
          ? <div style={{ display: "flex", alignItems: "center", gap: 18, fontFamily: "Sora", fontSize: 38 }}><img src={svg(p.logo)} width={64} height={64} style={{ borderRadius: 16 }} />{p.nombre}</div>
          : <img src={svg(LOGO)} style={{ height: 50 }} />}
        <div style={{ display: "flex", padding: "10px 24px", borderRadius: 999, border: `2px solid ${acento}77`, fontSize: 28, color: "#dbe4f5" }}>{`${i + 1}/${total}`}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {!portada && !cierre && <div style={{ display: "flex", fontFamily: "Sora", fontSize: 120, lineHeight: 1, color: `${acento}`, opacity: 0.35, letterSpacing: -4 }}>{String(i).padStart(2, "0")}</div>}
        {ecf && !portada && <div style={{ display: "flex", alignSelf: "flex-start", padding: "10px 24px", borderRadius: 999, background: acento, color: fondo, fontFamily: "Sora", fontSize: 28, marginBottom: 24 }}>Factura electrónica e-CF</div>}
        <div style={{ display: "flex", fontFamily: "Sora", fontSize: fTitulo, lineHeight: 1.08, letterSpacing: -2, maxWidth: 930 }}>{l.titulo}</div>
        <div style={{ width: 120, height: 10, borderRadius: 5, background: acento, marginTop: 36 }} />
        {l.texto.trim() && <div style={{ display: "flex", fontSize: fTexto, lineHeight: 1.4, color: "#dbe4f5", marginTop: 34, maxWidth: 920 }}>{l.texto}</div>}
        {cierre && <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 50, padding: "24px 46px", borderRadius: 999, background: "#25D366", color: "#062b16", fontFamily: "Sora", fontSize: 40 }}>WhatsApp 809-835-5499</div>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
        <div style={{ display: "flex", gap: 10 }}>
          {laminas.map((_, k) => <div key={k} style={{ display: "flex", flex: 1, height: 8, borderRadius: 4, background: k <= i ? acento : "rgba(255,255,255,.18)" }} />)}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30, color: "#c9d2e3" }}>
          {p ? <img src={svg(LOGO)} style={{ height: 34 }} /> : <div style={{ display: "flex" }}>@onetechrd</div>}
          {cierre ? <div style={{ display: "flex" }}>onetechrd.com</div> : <div style={{ display: "flex", alignItems: "center", gap: 14, fontFamily: "Sora", color: "#fff" }}>Desliza<svg width="40" height="24" viewBox="0 0 40 24"><path d="M2 12h34M26 3l10 9-10 9" fill="none" stroke={acento} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></svg></div>}
        </div>
      </div>
    </div>,
    { width: 1080, height: 1350, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}
