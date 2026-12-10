import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO } from "@/lib/marca-og";

/**
 * Los cuatro estilos de pieza publicitaria de Valeria. «Otra imagen» los recorre en orden.
 * Regla común: ningún texto ni forma pasa por encima de las personas de la foto.
 */
export const ESTILOS = 5;

type Estilo = "premium" | "editorial" | "dinamico" | "minimalista" | "pantalla";
export type Zona = { estilo: Estilo; x: number; y: number; w: number; h: number; proporcion?: `${number}:${number}`; encuadre?: string };

/** Espacio de la foto de cada estilo, la proporción en que la IA debe generarla y cómo encuadrarla. Sin proporción: el estilo no usa foto de IA
 * («pantalla» usa una captura real del producto; si no hay, se dibuja como «editorial»). */
export function zonaFoto(variante: number, cuadrada: boolean): Zona {
  const d = ((variante % ESTILOS) + ESTILOS) % ESTILOS;
  const premium = "Main person on the right half of the frame, face and head in the upper half and fully inside the frame. Keep the lower-left quarter calm, dark and uncluttered (soft background, no people, no faces).";
  const pildora = "One main person centered horizontally, head and face in the upper-middle part, fully inside the frame with margin on both sides.";
  const zonas: Zona[] = cuadrada ? [
    { estilo: "premium", x: 150, y: 0, w: 930, h: 800, proporcion: "1:1", encuadre: premium },
    { estilo: "editorial", x: 0, y: 0, w: 0, h: 0 },
    { estilo: "dinamico", x: 56, y: 0, w: 430, h: 860, proporcion: "9:16", encuadre: pildora },
    { estilo: "minimalista", x: 0, y: 0, w: 0, h: 0 },
    { estilo: "pantalla", x: 90, y: 380, w: 900, h: 562 },
  ] : [
    { estilo: "premium", x: 150, y: 0, w: 930, h: 1240, proporcion: "3:4", encuadre: premium },
    { estilo: "editorial", x: 0, y: 0, w: 0, h: 0 },
    { estilo: "dinamico", x: 56, y: 0, w: 470, h: 1080, proporcion: "9:16", encuadre: pildora },
    { estilo: "minimalista", x: 0, y: 0, w: 0, h: 0 },
    { estilo: "pantalla", x: 56, y: 640, w: 968, h: 605 },
  ];
  return zonas[d];
}

const svg = (t: string) => `data:image/svg+xml;base64,${Buffer.from(t).toString("base64")}`;
const svgB64 = (b: string) => `data:image/svg+xml;base64,${b}`;
const buf = (b: string) => Buffer.from(b, "base64");
const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(",");
const sin = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const WA = svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path fill="#25D366" d="M16 2a14 14 0 0 0-12 21L2 30l7-2a14 14 0 1 0 7-26Z"/><path fill="white" d="M11 8c-2 0-3 2-3 4 0 5 6 11 11 12 2 0 5-2 5-4l-5-3-2 2c-3-1-5-3-6-6l2-2-2-3Z"/></svg>`);
const check = (c: string) => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.5" fill="none" stroke="${c}" stroke-width="2"/><path d="M7 12.5l3.2 3.2L17 9" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
const flecha = (c: string) => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);

/** Ícono sencillo según el beneficio (sin inventar interfaces ni logos). */
function icono(beneficio: string): string {
  const b = sin(beneficio);
  const trazo = (d: string) => svg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`);
  if (/inventario|entrega/.test(b)) return trazo(`<path d="M12 3 4 7l8 4 8-4-8-4Z"/><path d="M4 7v10l8 4 8-4V7"/><path d="M12 11v10"/>`);
  if (/factura|e-cf|orden/.test(b)) return trazo(`<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6M9 16h4"/>`);
  if (/tecnico|cliente/.test(b)) return trazo(`<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.8-3 3-4.6 5.5-4.6s4.7 1.6 5.5 4.6"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.6c2.3-.3 4.2 1 5 3.6"/>`);
  if (/ruta/.test(b)) return trazo(`<path d="M12 21s-6-5.6-6-10a6 6 0 1 1 12 0c0 4.4-6 10-6 10Z"/><circle cx="12" cy="11" r="2.3"/>`);
  if (/precio|codigo/.test(b)) return trazo(`<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>`);
  if (/sucursal/.test(b)) return trazo(`<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>`);
  return trazo(`<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 15v-4M12 15V8M16 15v-6"/>`);
}

export type Datos = {
  estilo: Zona; cuadrada: boolean; foto: string | null;
  nombre: string; logo?: string; titular: string; frase?: string; beneficios: string[]; cta: string;
  fondo: string; acento: string; boton: string; fuerte: string;
};

/** Titular en dos tonos: la primera parte en un color y la parte final destacada. Cada palabra es un bloque («e-CF» no se parte). */
function Titular({ texto, tam, a, b, mayus = false, alto = 1.04 }: { texto: string; tam: number; a: string; b: string; mayus?: boolean; alto?: number }) {
  const palabras = (mayus ? texto.toLocaleUpperCase("es") : texto).split(" ");
  const corte = Math.max(1, Math.ceil(palabras.length * 0.5));
  return <div style={{ display: "flex", flexWrap: "wrap", columnGap: tam * 0.26, fontFamily: "Sora", fontSize: tam, lineHeight: alto, letterSpacing: mayus ? -1 : -1.5 }}>
    {palabras.map((w, i) => <span key={i} style={{ display: "flex", whiteSpace: "nowrap", color: i < corte ? a : b }}>{w}</span>)}
  </div>;
}

export async function piezaEstilo(d: Datos): Promise<Uint8Array> {
  if (d.estilo.estilo === "pantalla" && !d.foto) return piezaEstilo({ ...d, estilo: { ...d.estilo, estilo: "editorial" } });
  const { estilo: z, cuadrada: q, foto } = d;
  const alto = q ? 1080 : 1920;
  const tam = (n: number) => d.titular.length > 40 ? Math.round(n * 0.8) : d.titular.length > 26 ? Math.round(n * 0.9) : n;
  const Producto = ({ t, color }: { t: number; color: string }) => <div style={{ display: "flex", alignItems: "center", gap: Math.round(t * 0.28), fontFamily: "Sora", fontSize: t, color }}>
    {d.logo ? <img src={svgB64(d.logo)} width={Math.round(t * 1.15)} height={Math.round(t * 1.15)} style={{ borderRadius: Math.round(t * 0.26) }} /> : null}<span style={{ display: "flex" }}>{d.nombre}</span>
  </div>;
  const Telefono = ({ t, color }: { t: number; color: string }) => <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: t, color }}><img src={WA} width={t + 8} height={t + 8} />809-835-5499  |  onetechrd.com</div>;
  const Logo = ({ h, chip = false }: { h: number; chip?: boolean }) => <div style={{ display: "flex", background: chip ? "#0E1B26" : "transparent", padding: chip ? "7px 12px" : 0, borderRadius: 12 }}><img src={svgB64(LOGO)} height={h} style={{ height: h, maxWidth: h * 5.2, objectFit: "contain" }} /></div>;
  let pieza: React.ReactNode;

  if (z.estilo === "premium") {
    // Foto grande a la derecha, marco oscuro en L y el titular enorme entrando por la esquina inferior izquierda.
    const banda = alto - (z.y + z.h);
    const T = tam(q ? 84 : 104);
    pieza = <div style={{ width: 1080, height: alto, display: "flex", position: "relative", background: d.fondo, color: "#fff", fontFamily: "Plex", overflow: "hidden" }}>
      <div style={{ position: "absolute", display: "flex", left: z.x, top: z.y, width: z.w, height: z.h, overflow: "hidden" }}>
        <img src={foto!} width={z.w} height={z.h} style={{ width: z.w, height: z.h, objectFit: "cover", objectPosition: "center 30%" }} />
        <div style={{ position: "absolute", display: "flex", left: 0, top: 0, width: z.w, height: z.h, backgroundImage: `radial-gradient(circle at 0% 100%, rgba(${rgb(d.fondo)},0.92) 0%, rgba(${rgb(d.fondo)},0.55) 32%, rgba(${rgb(d.fondo)},0) 58%)` }} />
      </div>
      <div style={{ position: "absolute", display: "flex", left: 44, top: q ? 44 : 220, width: 8, height: q ? 120 : 150, borderRadius: 4, background: d.acento }} />
      <div style={{ position: "absolute", display: "flex", left: 44, width: q ? 760 : 880, bottom: banda - (q ? 30 : 46) }}>
        <Titular texto={d.titular} tam={T} a="#FFFFFF" b={d.acento} mayus alto={0.98} />
      </div>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: 44, width: 992, top: z.y + z.h + (q ? 52 : 84), bottom: q ? 40 : 250, justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}><Producto t={q ? 40 : 54} color="#fff" /><Logo h={q ? 40 : 52} /></div>
        <div style={{ display: "flex", flexDirection: q ? "row" : "column", alignItems: q ? "center" : "flex-start", justifyContent: "space-between", gap: 26 }}>
          <div style={{ display: "flex", background: d.boton, color: "#0E1B26", borderRadius: 999, padding: q ? "14px 30px" : "22px 44px", fontFamily: "Sora", fontSize: q ? 27 : 40 }}>{d.cta}</div>
          <Telefono t={q ? 23 : 32} color="#DCE3EF" />
        </div>
      </div>
    </div>;
  } else if (z.estilo === "editorial") {
    // Sin foto: panel de vidrio sobre fondo azul con brillos y tarjetas de beneficio con íconos.
    const items = d.beneficios.slice(0, q ? 2 : 3);
    const T = tam(q ? 76 : 96);
    const tonos = [d.acento, d.boton, d.fuerte];
    pieza = <div style={{ width: 1080, height: alto, display: "flex", position: "relative", background: "#071530", color: "#fff", fontFamily: "Plex", overflow: "hidden",
      backgroundImage: `radial-gradient(circle at 85% 12%, rgba(${rgb(d.acento)},0.35) 0%, rgba(${rgb(d.acento)},0) 40%), radial-gradient(circle at 10% 92%, rgba(${rgb(d.boton)},0.30) 0%, rgba(${rgb(d.boton)},0) 40%), linear-gradient(160deg, #0A2350 0%, #071530 60%, #050E22 100%)` }}>
      {[0, 1, 2].map(i => <div key={i} style={{ position: "absolute", display: "flex", left: -200, top: (q ? 300 : 520) + i * (q ? 220 : 380), width: 1600, height: 2, backgroundImage: `linear-gradient(90deg, rgba(${rgb(tonos[i])},0) 0%, rgba(${rgb(tonos[i])},0.7) 50%, rgba(${rgb(tonos[i])},0) 100%)`, transform: `rotate(${-14 + i * 6}deg)` }} />)}
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: q ? 56 : 60, top: q ? 50 : 230, width: q ? 968 : 960, bottom: q ? 50 : 250, borderRadius: 44, padding: q ? "48px 50px" : "64px 60px",
        background: "rgba(255,255,255,0.06)", border: "2px solid rgba(255,255,255,0.22)", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: q ? 16 : 26 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}><Producto t={q ? 38 : 50} color="#fff" /><Logo h={q ? 34 : 46} /></div>
          <Titular texto={d.titular} tam={T} a="#FFFFFF" b={d.boton} />
          <div style={{ display: "flex", width: q ? 220 : 280, height: 6, borderRadius: 3, backgroundImage: `linear-gradient(90deg, ${d.acento}, ${d.boton})` }} />
          {d.frase ? <div style={{ display: "flex", fontSize: q ? 28 : 38, color: "#C9D6EE" }}>{d.frase}</div> : null}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: q ? 14 : 22 }}>
          {items.map((v, i) => <div key={v} style={{ display: "flex", alignItems: "center", gap: q ? 22 : 30, padding: q ? "16px 22px" : "24px 28px", borderRadius: 26,
            background: `rgba(${rgb(tonos[i % 3])},0.12)`, border: `2px solid rgba(${rgb(tonos[i % 3])},0.55)` }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: q ? 72 : 96, height: q ? 72 : 96, borderRadius: 22, backgroundImage: `linear-gradient(135deg, ${tonos[i % 3]}, rgba(${rgb(tonos[i % 3])},0.55))` }}>
              <img src={icono(v)} width={q ? 40 : 54} height={q ? 40 : 54} />
            </div>
            <div style={{ display: "flex", fontFamily: "Sora", fontSize: q ? 30 : 40 }}>{v}</div>
          </div>)}
        </div>
        <div style={{ display: "flex", flexDirection: q ? "row" : "column", alignItems: q ? "center" : "flex-start", justifyContent: "space-between", gap: 24 }}>
          <div style={{ display: "flex", background: d.boton, color: "#0E1B26", borderRadius: 999, padding: q ? "14px 30px" : "22px 44px", fontFamily: "Sora", fontSize: q ? 27 : 40 }}>{d.cta}</div>
          <Telefono t={q ? 22 : 30} color="#DCE3EF" />
        </div>
      </div>
    </div>;
  } else if (z.estilo === "dinamico") {
    // Fondo blanco con columnas en arco: la foto dentro de una, otra de color con el producto y un medio círculo oscuro.
    const radio = z.w / 2;
    const T = tam(q ? 60 : 84);
    const items = d.beneficios.slice(0, q ? 2 : 3);
    const xd = z.x + z.w + 40;
    const wd = 1080 - xd - 56;
    pieza = <div style={{ width: 1080, height: alto, display: "flex", position: "relative", background: "#FFFFFF", color: "#142337", fontFamily: "Plex", overflow: "hidden" }}>
      <div style={{ position: "absolute", display: "flex", left: z.x, top: z.y, width: z.w, height: z.h, overflow: "hidden", borderBottomLeftRadius: radio, borderBottomRightRadius: radio }}>
        <img src={foto!} width={z.w} height={z.h} style={{ width: z.w, height: z.h, objectFit: "cover", objectPosition: "center 30%" }} />
      </div>
      {q ? <div style={{ position: "absolute", display: "flex", left: z.x, top: z.y + z.h + 30, width: z.w, height: z.w, borderRadius: radio, background: d.fondo }} /> : null}
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", justifyContent: "flex-end", left: xd, top: 0, width: wd, height: q ? 250 : 460, padding: q ? "0 30px 34px" : "0 36px 50px",
        background: d.boton, borderBottomLeftRadius: wd / 2, borderBottomRightRadius: wd / 2, alignItems: "center" }}>
        <Producto t={q ? 38 : 52} color="#0E1B26" />
      </div>
      {q ? <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: xd, width: wd, top: 290, bottom: 44, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Titular texto={d.titular} tam={T} a="#142337" b={d.fuerte} />
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{items.map(v => <div key={v} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 25, color: "#334155" }}><img src={check(d.fuerte)} width={28} height={28} />{v}</div>)}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignSelf: "flex-start", background: d.fondo, color: "#fff", borderRadius: 999, padding: "14px 28px", fontFamily: "Sora", fontSize: 25 }}>{d.cta}</div>
          <Telefono t={20} color="#475569" />
          <Logo h={36} chip />
        </div>
      </div> : <>
        <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: xd, width: wd, top: 500, height: 600, padding: "60px 36px 0", gap: 22, background: d.fondo, borderTopLeftRadius: wd / 2, borderTopRightRadius: wd / 2, justifyContent: "flex-start", alignItems: "flex-start" }}>
          <div style={{ display: "flex", height: 90 }} />
          {items.map(v => <div key={v} style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, color: "#fff" }}><img src={check(d.acento)} width={36} height={36} />{v}</div>)}
        </div>
        <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: 56, width: 968, top: z.y + z.h + 70, bottom: 250, justifyContent: "space-between" }}>
          <Titular texto={d.titular} tam={T} a="#142337" b={d.fuerte} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", background: d.fondo, color: "#fff", borderRadius: 999, padding: "20px 40px", fontFamily: "Sora", fontSize: 36 }}>{d.cta}</div>
            <Logo h={46} chip />
          </div>
          <Telefono t={30} color="#475569" />
        </div>
      </>}
    </div>;
  } else if (z.estilo === "pantalla") {
    // Captura real del sistema dentro de una ventana, con el titular arriba y el cierre abajo.
    const T = tam(q ? 64 : 84);
    const items = d.beneficios.slice(0, q ? 0 : 3);
    pieza = <div style={{ width: 1080, height: alto, display: "flex", position: "relative", background: d.fondo, color: "#fff", fontFamily: "Plex", overflow: "hidden",
      backgroundImage: `radial-gradient(circle at 50% ${q ? 62 : 50}%, rgba(${rgb(d.acento)},0.32) 0%, rgba(${rgb(d.acento)},0) 55%), radial-gradient(circle at 100% 0%, rgba(${rgb(d.boton)},0.18) 0%, rgba(${rgb(d.boton)},0) 35%)` }}>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: q ? 14 : 22, left: 56, width: 968, top: q ? 44 : 220, height: z.y - 44 - (q ? 44 : 220) - (q ? 24 : 40), justifyContent: "flex-end" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}><Producto t={q ? 40 : 54} color="#fff" /><Logo h={q ? 38 : 50} /></div>
        <Titular texto={d.titular} tam={T} a="#FFFFFF" b={d.boton} />
      </div>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", left: z.x - 8, top: z.y - 44, width: z.w + 16, height: z.h + 52, borderRadius: 26, background: "#E7ECF3", border: "2px solid rgba(255,255,255,0.6)", overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, height: 44, padding: "0 20px", background: "#DDE3EC" }}>
          {["#FF5F57", "#FEBC2E", "#28C840"].map(c => <div key={c} style={{ display: "flex", width: 14, height: 14, borderRadius: 7, background: c }} />)}
          <div style={{ display: "flex", marginLeft: 18, fontSize: 18, color: "#64748B" }}>{d.nombre} · pantalla real del sistema</div>
        </div>
        <img src={foto!} width={z.w} height={z.h} style={{ width: z.w, height: z.h, marginLeft: 8, objectFit: "cover", objectPosition: "left top" }} />
      </div>
      {items.length ? <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: 14, left: 56, width: 968, top: z.y + z.h + 50 }}>
        {items.map(v => <div key={v} style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34 }}><img src={check(d.acento)} width={38} height={38} />{v}</div>)}
      </div> : null}
      <div style={{ position: "absolute", display: "flex", flexDirection: q ? "row" : "column", alignItems: q ? "center" : "flex-start", gap: 24, justifyContent: "space-between", left: 56, width: 968, bottom: q ? 44 : 250 }}>
        <div style={{ display: "flex", background: d.boton, color: "#0E1B26", borderRadius: 999, padding: q ? "14px 30px" : "20px 40px", fontFamily: "Sora", fontSize: q ? 27 : 36 }}>{d.cta}</div>
        <Telefono t={q ? 23 : 30} color="#DCE3EF" />
      </div>
    </div>;
  } else {
    // Sin foto: fondo claro con formas de vidrio, tarjeta con el titular y barra de acción.
    const T = tam(q ? 78 : 100);
    const items = d.beneficios.slice(0, 2);
    const hDeco = q ? 470 : 880;
    pieza = <div style={{ width: 1080, height: alto, display: "flex", position: "relative", background: "#EEF2F8", color: "#0F1B2D", fontFamily: "Plex", overflow: "hidden",
      backgroundImage: `radial-gradient(circle at 80% 18%, rgba(${rgb(d.fuerte)},0.22) 0%, rgba(${rgb(d.fuerte)},0) 45%), linear-gradient(180deg, #F7F9FC 0%, #E8EEF6 100%)` }}>
      {[0, 1, 2, 3].map(i => <div key={"l" + i} style={{ position: "absolute", display: "flex", left: -100, top: (q ? 80 : 240) + i * (q ? 110 : 190), width: 1400, height: 2, background: "rgba(255,255,255,0.9)", transform: "rotate(-26deg)" }} />)}
      <div style={{ position: "absolute", display: "flex", right: q ? -60 : -80, top: q ? 90 : 300, width: q ? 560 : 720, height: q ? 300 : 400, borderRadius: 44, transform: "rotate(-18deg)",
        backgroundImage: `linear-gradient(135deg, rgba(${rgb(d.fuerte)},0.55) 0%, rgba(${rgb(d.acento)},0.25) 100%)`, border: "3px solid rgba(255,255,255,0.85)" }} />
      <div style={{ position: "absolute", display: "flex", right: q ? 40 : 30, top: q ? 190 : 440, width: q ? 300 : 400, height: q ? 150 : 200, borderRadius: 30, transform: "rotate(-18deg)", background: "rgba(255,255,255,0.75)", border: "2px solid rgba(255,255,255,1)" }} />
      <div style={{ position: "absolute", display: "flex", left: q ? 48 : 60, top: q ? 44 : 220 }}><Logo h={q ? 38 : 48} chip /></div>
      <div style={{ position: "absolute", display: "flex", flexDirection: "column", gap: q ? 16 : 26, left: 40, width: 1000, top: hDeco, padding: q ? "40px 44px" : "60px 56px", borderRadius: 32, background: "rgba(255,255,255,0.82)", border: "2px solid rgba(255,255,255,1)" }}>
        <Producto t={q ? 34 : 46} color="#0F1B2D" />
        <Titular texto={d.titular} tam={T} a="#0F1B2D" b={d.fuerte} alto={1.06} />
        <div style={{ display: "flex", gap: q ? 26 : 34, flexWrap: "wrap" }}>{items.map(v => <div key={v} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: q ? 24 : 32, color: "#475569" }}><img src={check(d.fuerte)} width={q ? 26 : 34} height={q ? 26 : 34} />{v}</div>)}</div>
      </div>
      <div style={{ position: "absolute", display: "flex", alignItems: "center", gap: q ? 20 : 26, left: 40, width: 1000, bottom: q ? 40 : 250, padding: q ? "20px 30px" : "28px 40px", borderRadius: 28, background: "rgba(255,255,255,0.9)", border: "2px solid rgba(255,255,255,1)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: q ? 54 : 70, height: q ? 54 : 70, borderRadius: 999, border: "2px solid #CBD5E1" }}><img src={flecha("#0F1B2D")} width={q ? 28 : 36} height={q ? 28 : 36} /></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <div style={{ display: "flex", fontFamily: "Sora", fontSize: q ? 28 : 38 }}>{d.cta}</div>
          <Telefono t={q ? 20 : 26} color="#475569" />
        </div>
      </div>
    </div>;
  }
  const r = new ImageResponse(pieza as React.ReactElement, { width: 1080, height: alto, fonts: [{ name: "Sora", data: buf(SORA_800), weight: 800, style: "normal" }, { name: "Plex", data: buf(PLEX_500), weight: 500, style: "normal" }] });
  return new Uint8Array(await r.arrayBuffer());
}
