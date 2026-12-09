import { ImageResponse } from "next/og";
import { SORA_800, PLEX_500, LOGO } from "@/lib/marca-og";
import { PRODUCTOS } from "@/lib/imagen-marca";

/**
 * Piezas de presentación del lanzamiento («Te presentamos…», «¿Qué es…?», «Hola, somos Onetech»): diseño propio,
 * lleno y ordenado (sin huecos), con el logo, para quién es y qué resuelve. Feed 1080×1350 (4:5) e historia 1080×1920.
 */
const buf = (b: string) => Buffer.from(b, "base64");
const svg = (b: string) => `data:image/svg+xml;base64,${b}`;
const fuentes = () => [{ name: "Sora", data: buf(SORA_800), weight: 800 as const, style: "normal" as const }, { name: "Plex", data: buf(PLEX_500), weight: 500 as const, style: "normal" as const }];

const INFO: Record<string, { para: string; puntos: [string, string][]; web: string; fondo: string }> = {
  FactPOS: { para: "Para colmados, supermercados, licorerías, farmacias y restaurantes", web: "onetechrd.com/factpos", fondo: "#0E1B26",
    puntos: [["Cobra rápido", "aunque se vaya el internet"], ["Caja e inventario", "cuadrados y al día"], ["Factura electrónica e-CF", "lista para la DGII"]] },
  FactHome: { para: "Para mueblerías, tiendas de electrodomésticos y por departamento", web: "facthome.app", fondo: "#0F2744",
    puntos: [["Vende al contado o a crédito", "con cuotas y contratos"], ["Cobranza y rutas de cobro", "sin libretas"], ["Entregas y garantías", "con factura e-CF"]] },
  FumiPOS: { para: "Para fumigadoras, limpieza, mantenimiento y servicios técnicos", web: "onetechrd.com/fumipos", fondo: "#0B2530",
    puntos: [["La ruta de cada técnico", "en su celular, aunque no haya señal"], ["Clientes y servicios recurrentes", "sin que se te olvide ninguno"], ["Órdenes, contratos y garantías", "con factura e-CF"]] },
  Prezcio: { para: "Para supermercados, farmacias y tiendas", web: "prezcio.app", fondo: "#0B1F33",
    puntos: [["Tu cliente escanea", "y ve el precio al instante"], ["Precios desde Excel", "o desde tu sistema"], ["Todas tus sucursales", "desde un solo panel"]] },
};

const ORDEN = ["FactPOS", "FactHome", "FumiPOS", "Prezcio"];
const CORTO: Record<string, string> = { FactPOS: "Colmados y súper", FactHome: "Mueblerías", FumiPOS: "Fumigadoras", Prezcio: "Precios en tienda" };
const sistemas = () => [...PRODUCTOS].sort((a, b) => ORDEN.indexOf(a.nombre) - ORDEN.indexOf(b.nombre));

/** ¿Es una pieza de presentación? (por el tema). */
export const esPresentacion = (tema: string) => /^\s*(te presentamos|¿?\s*qu[eé] es|hola,? somos|conoce a|presentamos|hoy les presentamos)/i.test(tema);

export async function imagenPresentacion(tema: string, historia = false): Promise<Uint8Array> {
  const p = PRODUCTOS.find((x) => x.re.test(tema));
  const alto = historia ? 1920 : 1350;
  if (p) return producto(p, alto);
  if (/hoy les presentamos/i.test(tema)) return adelanto(alto);
  if (/hola,? somos/i.test(tema)) return saludo(alto);
  return onetech(tema, alto);
}

const FONDO = { background: "#0B1430", backgroundImage: "radial-gradient(circle at 50% 30%, #3D7BFF66, transparent 50%), radial-gradient(circle at 50% 110%, #1559B566, transparent 55%)" };

/** El adelanto de la mañana: genera curiosidad sin revelar los sistemas (eso es al mediodía). */
async function adelanto(alto: number) {
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "space-between", padding: "150px 80px 170px", color: "#fff", fontFamily: "Plex", ...FONDO }}>
      <div style={{ display: "flex", padding: "12px 26px", borderRadius: 999, border: "2px solid rgba(255,255,255,.2)", fontSize: 30, color: "#c9d2e3" }}>Hoy, jueves</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ fontFamily: "Sora", fontSize: 78, color: "#c9d2e3", letterSpacing: -2 }}>Hoy les presentamos</div>
        <img src={svg(LOGO)} style={{ width: 860, marginTop: 70 }} />
        <div style={{ width: 140, height: 10, borderRadius: 5, background: "#3D7BFF", marginTop: 80 }} />
        <div style={{ fontSize: 46, lineHeight: 1.4, color: "#dbe4f5", marginTop: 60, textAlign: "center", display: "flex", maxWidth: 860 }}>Una empresa dominicana que crea sistemas para que tu negocio venda, cobre y se organice mejor.</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 26 }}>
        <div style={{ fontFamily: "Sora", fontSize: 54, display: "flex" }}>Al mediodía te contamos más</div>
        <div style={{ display: "flex", padding: "22px 50px", borderRadius: 999, background: "#3D7BFF", fontFamily: "Sora", fontSize: 40 }}>Activa las notificaciones</div>
      </div>
    </div>,
    { width: 1080, height: alto, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}

/** El cierre de la noche: saludo cercano y la invitación a seguir la cuenta y escribir. */
async function saludo(alto: number) {
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "150px 80px 170px", color: "#fff", fontFamily: "Plex", ...FONDO }}>
      <img src={svg(LOGO)} style={{ height: 60, alignSelf: "flex-start" }} />
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Sora", fontSize: 170, lineHeight: 1, letterSpacing: -6 }}>Hola,</div>
        <div style={{ fontFamily: "Sora", fontSize: 120, lineHeight: 1.05, letterSpacing: -4, color: "#8DB8FF", marginTop: 10 }}>somos Onetech</div>
        <div style={{ fontSize: 46, lineHeight: 1.4, color: "#dbe4f5", marginTop: 50, display: "flex" }}>Desde 2016 hacemos tecnología para el comercio dominicano.</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
        {[["Mañana", "te presentamos FactPOS"], ["Esta semana", "un sistema para cada negocio"], ["Siempre", "respondemos por WhatsApp"]].map(([a, b]) => (
          <div key={a} style={{ display: "flex", alignItems: "center", gap: 24, padding: "28px 30px", borderRadius: 24, background: "rgba(255,255,255,.07)", border: "2px solid rgba(141,184,255,.3)" }}>
            <div style={{ fontFamily: "Sora", fontSize: 36, color: "#8DB8FF", width: 250, display: "flex" }}>{a}</div>
            <div style={{ fontSize: 38, display: "flex" }}>{b}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
        <div style={{ display: "flex", padding: "22px 50px", borderRadius: 999, background: "#3D7BFF", fontFamily: "Sora", fontSize: 40 }}>Síguenos @onetechrd</div>
        <div style={{ fontSize: 32, color: "#c9d2e3", display: "flex" }}>WhatsApp 809-723-0340</div>
      </div>
    </div>,
    { width: 1080, height: alto, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}

/** Onetech: la marca y sus cuatro sistemas. */
async function onetech(tema: string, alto: number) {
  const vertical = alto > 1500;
  const hoy = /hoy les presentamos/i.test(tema);
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: vertical ? "120px 72px 110px" : "72px 72px 64px", color: "#fff", fontFamily: "Plex",
      background: "#0B1430", backgroundImage: "radial-gradient(circle at 15% 8%, #3D7BFF66, transparent 45%), radial-gradient(circle at 95% 100%, #1559B555, transparent 50%)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <img src={svg(LOGO)} style={{ height: 52 }} />
        <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: "2px solid rgba(255,255,255,.18)", fontSize: 26, color: "#c9d2e3" }}>Hecho en RD · desde 2016</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Sora", fontSize: 56, color: "#c9d2e3", letterSpacing: -1 }}>{hoy ? "Hoy les presentamos" : "Te presentamos"}</div>
        <div style={{ fontFamily: "Sora", fontSize: vertical ? 150 : 128, lineHeight: 1, letterSpacing: -4, marginTop: 6 }}>Onetech</div>
        <div style={{ width: 120, height: 8, borderRadius: 4, background: "#3D7BFF", marginTop: 26 }} />
        <div style={{ fontSize: vertical ? 42 : 36, lineHeight: 1.35, color: "#dbe4f5", marginTop: 26, maxWidth: 880 }}>Sistemas para que tu negocio venda, cobre y se organice mejor.</div>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 22 }}>
        {sistemas().map((x) => (
          <div key={x.nombre} style={{ width: 457, display: "flex", alignItems: "center", gap: 20, padding: vertical ? "40px 24px" : "30px 24px", borderRadius: 24, background: "rgba(255,255,255,.06)", border: `2px solid ${x.color}55` }}>
            <img src={svg(x.logo)} style={{ width: 76, height: 76, borderRadius: 18 }} />
            <div style={{ display: "flex", flexDirection: "column", width: 320 }}>
              <div style={{ fontFamily: "Sora", fontSize: 34 }}>{x.nombre}</div>
              <div style={{ fontSize: 24, lineHeight: 1.3, color: "#c9d2e3", marginTop: 4 }}>{INFO[x.nombre].para.replace(/^Para /, "").replace(/^./, (c) => c.toUpperCase())}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <div style={{ display: "flex", padding: "20px 44px", borderRadius: 999, background: "#3D7BFF", fontFamily: "Sora", fontSize: 34 }}>{hoy ? "Al mediodía te contamos quiénes somos" : "Síguenos: te los presentamos uno a uno"}</div>
        <div style={{ fontSize: 28, color: "#c9d2e3" }}>WhatsApp 809-723-0340 · onetechrd.com</div>
      </div>
    </div>,
    { width: 1080, height: alto, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}

/** Un sistema: su logo, para quién es y tres cosas que resuelve. */
async function producto(p: (typeof PRODUCTOS)[number], alto: number) {
  const i = INFO[p.nombre];
  const vertical = alto > 1500;
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: vertical ? "120px 72px 110px" : "72px 72px 64px", color: "#fff", fontFamily: "Plex",
      background: i.fondo, backgroundImage: `radial-gradient(circle at 12% 6%, ${p.color}55, transparent 45%), radial-gradient(circle at 100% 100%, ${p.color}33, transparent 50%)` }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <img src={svg(LOGO)} style={{ height: 46 }} />
        <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: `2px solid ${p.color}66`, fontSize: 26, color: "#dbe4f5" }}>Hecho en RD</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontFamily: "Sora", fontSize: 54, color: "#c9d2e3", letterSpacing: -1 }}>Te presentamos</div>
        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 14 }}>
          <img src={svg(p.logo)} style={{ width: vertical ? 150 : 128, height: vertical ? 150 : 128, borderRadius: 30 }} />
          <div style={{ fontFamily: "Sora", fontSize: vertical ? 130 : 116, lineHeight: 1, letterSpacing: -4 }}>{p.nombre}</div>
        </div>
        <div style={{ width: 120, height: 8, borderRadius: 4, background: p.color, marginTop: 30 }} />
        <div style={{ fontSize: vertical ? 42 : 36, lineHeight: 1.35, color: "#dbe4f5", marginTop: 24, maxWidth: 900, display: "flex" }}>{`${i.para}.`}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        {i.puntos.map(([t, s], n) => (
          <div key={t} style={{ display: "flex", alignItems: "center", gap: 22, padding: vertical ? "30px 28px" : "22px 26px", borderRadius: 22, background: "rgba(255,255,255,.06)", border: `2px solid ${p.color}44` }}>
            <div style={{ width: 54, height: 54, borderRadius: 27, background: p.color, color: i.fondo, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "Sora", fontSize: 28 }}>{n + 1}</div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontFamily: "Sora", fontSize: 34 }}>{t}</div>
              <div style={{ fontSize: 26, color: "#c9d2e3", marginTop: 2 }}>{s}</div>
            </div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
        <div style={{ display: "flex", padding: "20px 44px", borderRadius: 999, background: p.color, color: i.fondo, fontFamily: "Sora", fontSize: 34 }}>Conócelo: escríbenos o visita la web</div>
        <div style={{ fontSize: 28, color: "#dbe4f5", display: "flex" }}>{`WhatsApp 809-723-0340 · ${i.web}`}</div>
      </div>
    </div>,
    { width: 1080, height: alto, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}

/**
 * Piezas generales de Onetech (consejos, marca, preguntas) sin un producto: el titular grande, la idea en una frase y,
 * abajo, la franja con los cuatro sistemas, para que no queden espacios vacíos.
 */
export async function imagenOnetech(titular: string, texto: string, historia = false): Promise<Uint8Array> {
  const alto = historia ? 1920 : 1350;
  const vertical = historia;
  const limpio = (v: string) => v.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D|#\S+/gu, "").replace(/\s+/g, " ").trim();
  const t = limpio(titular).slice(0, 80);
  const idea = limpio(texto).split(/(?<=[.!?])\s+/).find((x) => x.length > 25 && x.length < 150 && !x.includes(t.slice(0, 20))) ?? "";
  const r = new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", padding: vertical ? "120px 72px 110px" : "72px 72px 64px", color: "#fff", fontFamily: "Plex",
      background: "#0B1430", backgroundImage: "radial-gradient(circle at 85% 10%, #3D7BFF55, transparent 45%), radial-gradient(circle at 0% 100%, #1559B544, transparent 50%)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <img src={svg(LOGO)} style={{ height: 50 }} />
        <div style={{ display: "flex", padding: "10px 22px", borderRadius: 999, border: "2px solid rgba(255,255,255,.18)", fontSize: 26, color: "#c9d2e3" }}>Tecnología para tu negocio</div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: vertical ? 90 : 64 }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ width: 120, height: 8, borderRadius: 4, background: "#3D7BFF", marginBottom: 30 }} />
          <div style={{ fontFamily: "Sora", fontSize: t.length > 42 ? (vertical ? 92 : 78) : (vertical ? 112 : 98), lineHeight: 1.04, letterSpacing: -3, display: "flex" }}>{t}</div>
          {idea && <div style={{ fontSize: vertical ? 44 : 37, lineHeight: 1.38, color: "#dbe4f5", marginTop: 34, display: "flex" }}>{idea}</div>}
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ fontSize: vertical ? 32 : 28, color: "#8DB8FF", fontFamily: "Sora", display: "flex" }}>Un sistema para cada negocio</div>
          <div style={{ display: "flex", gap: 16 }}>
            {sistemas().map((x) => (
              <div key={x.nombre} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: vertical ? "30px 10px" : "24px 10px", borderRadius: 22, background: "rgba(255,255,255,.06)", border: `2px solid ${x.color}44` }}>
                <img src={svg(x.logo)} style={{ width: vertical ? 80 : 68, height: vertical ? 80 : 68, borderRadius: 18 }} />
                <div style={{ fontFamily: "Sora", fontSize: vertical ? 30 : 27 }}>{x.nombre}</div>
                <div style={{ fontSize: vertical ? 23 : 21, color: "#c9d2e3", display: "flex", textAlign: "center" }}>{CORTO[x.nombre]}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: "#c9d2e3" }}>WhatsApp 809-723-0340 · onetechrd.com</div>
    </div>,
    { width: 1080, height: alto, fonts: fuentes() });
  return new Uint8Array(await r.arrayBuffer());
}
