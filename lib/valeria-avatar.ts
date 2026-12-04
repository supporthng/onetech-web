/**
 * Avatar de Valeria con atuendo según la temporada y el día (hora de República Dominicana).
 * Se arma como SVG: la base (cara, pelo, audífonos) más la ropa y los accesorios de la fecha.
 */
export type Atuendo = { id: string; nombre: string; ropa: string; cuello: string; extras: string; fondo?: string; delante?: string };

const ROPA_DIA = ["#10151F", "#10151F", "#1F2A44", "#10151F", "#24324F", "#16406B", "#3A2E5C"]; // dom..sáb: viernes y sábado más casual

/** Último domingo de mayo: Día de las Madres en RD. */
function diaMadres(y: number) { const d = new Date(Date.UTC(y, 4, 31)); d.setUTCDate(31 - d.getUTCDay()); return d.getUTCDate(); }

export function atuendoDe(fecha = new Date()): Atuendo {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Santo_Domingo", year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
    .formatToParts(fecha).map((x) => [x.type, x.value]));
  const y = +p.year, m = +p.month, d = +p.day;
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday);
  const base = { ropa: ROPA_DIA[dow], cuello: "#3D7BFF", extras: "" };
  const patria = (nombre: string) => ({ id: "patria", nombre, ...base, cuello: "#CE1126", extras: ESCARAPELA });
  if (m === 1 && d === 1) return { id: "ano-nuevo", nombre: "Año Nuevo", ...base, ropa: "#1B1B1F", cuello: "#E9C46A", extras: GORRO_FIESTA + CONFETI };
  if ((m === 12 && d >= 1) || (m === 1 && d <= 6)) return { id: "navidad", nombre: "Navidad", ...base, ropa: "#7A1020", cuello: "#E9E2D0", extras: "", fondo: NIEVE, delante: GORRO_NAVIDAD };
  if (m === 2 && d === 14) return { id: "san-valentin", nombre: "San Valentín", ...base, ropa: "#8E1D4A", cuello: "#FF8FB1", extras: CORAZON };
  if ((m === 1 && d === 26) || (m === 2 && d === 27) || (m === 8 && d === 16) || (m === 11 && d === 6)) return patria("Fiesta patria");
  if (m === 3 && d === 8) return { id: "mujer", nombre: "Día de la Mujer", ...base, ropa: "#5B2A6E", cuello: "#C9A0FF", extras: FLOR };
  if (m === 2) return { id: "carnaval", nombre: "Carnaval", ...base, cuello: "#F4C542", extras: CARNAVAL };
  if (m === 5 && d === diaMadres(y)) return { id: "madres", nombre: "Día de las Madres", ...base, ropa: "#5B2A6E", cuello: "#F7A8C4", extras: FLOR };
  if (m === 10 && d === 31) return { id: "halloween", nombre: "Halloween", ...base, ropa: "#1E1430", cuello: "#F28C28", extras: "", delante: SOMBRERO_BRUJA };
  if (m >= 6 && m <= 8) return { id: "verano", nombre: "Verano", ...base, ropa: dow === 5 || dow === 6 ? "#0E7490" : base.ropa, extras: LENTES };
  return { id: dow === 5 ? "viernes" : "diario", nombre: dow === 5 ? "Viernes casual" : "Diario", ...base };
}

// ---------------------------------------------------------------- piezas (lienzo de 512×512)
const ESCARAPELA = `<g transform="translate(318 418)"><circle r="24" fill="#fff"/><path d="M0 0L0-24A24 24 0 0 1 24 0z" fill="#002D62"/><path d="M0 0L24 0A24 24 0 0 1 0 24z" fill="#CE1126"/><path d="M0 0L0 24A24 24 0 0 1-24 0z" fill="#002D62"/><path d="M0 0L-24 0A24 24 0 0 1 0-24z" fill="#CE1126"/><rect x="-24" y="-4" width="48" height="8" fill="#fff"/><rect x="-4" y="-24" width="8" height="48" fill="#fff"/><path d="M-10 22l-6 30 16-10 16 10-6-30" fill="#002D62"/></g>`;
const CORAZON = `<path transform="translate(318 420) scale(1.5)" d="M0 8C-14-2-16-14-8-18-3-20 0-16 0-13 0-16 3-20 8-18 16-14 14-2 0 8z" fill="#FF4D7E" stroke="#fff" stroke-width="2.5"/>`;
const FLOR = `<g transform="translate(352 168)"><circle cx="0" cy="-16" r="12" fill="#FF8FB1"/><circle cx="15" cy="-5" r="12" fill="#FF8FB1"/><circle cx="9" cy="13" r="12" fill="#FF8FB1"/><circle cx="-9" cy="13" r="12" fill="#FF8FB1"/><circle cx="-15" cy="-5" r="12" fill="#FF8FB1"/><circle r="8" fill="#FFD23F"/></g>`;
const LENTES = `<g transform="translate(256 138)"><rect x="-74" y="-16" width="60" height="34" rx="14" fill="#10151F"/><rect x="14" y="-16" width="60" height="34" rx="14" fill="#10151F"/><path d="M-14-4h28" stroke="#10151F" stroke-width="6"/><rect x="-66" y="-10" width="20" height="8" rx="4" fill="#5B92FF" opacity=".7"/><rect x="22" y="-10" width="20" height="8" rx="4" fill="#5B92FF" opacity=".7"/></g>`;
const CARNAVAL = `<g transform="translate(256 240)"><path d="M-96-22c30-12 62-10 96 8 34-18 66-20 96-8-4 30-26 46-52 44-22-2-34-14-44-26-10 12-22 24-44 26-26 2-48-14-52-44z" fill="#F4C542" opacity=".95"/><ellipse cx="-36" cy="0" rx="20" ry="13" fill="#1B120D"/><ellipse cx="36" cy="0" rx="20" ry="13" fill="#1B120D"/><circle cx="-31" cy="-4" r="4" fill="#fff"/><circle cx="41" cy="-4" r="4" fill="#fff"/><path d="M96-24c20-24 36-50 30-80" fill="none" stroke="#CE1126" stroke-width="8" stroke-linecap="round"/><path d="M96-24c26-8 46-30 50-60" fill="none" stroke="#3D7BFF" stroke-width="8" stroke-linecap="round"/></g>`;
const GORRO_FIESTA = `<g transform="translate(300 64) rotate(14)"><path d="M-46 60L0-60 46 60z" fill="#3D7BFF"/><path d="M-30 18L22-28M-40 46L36-16" stroke="#E9C46A" stroke-width="9"/><circle cx="0" cy="-62" r="14" fill="#E9C46A"/></g>`;
const CONFETI = `<g><rect x="70" y="120" width="12" height="18" rx="3" fill="#E9C46A" transform="rotate(20 76 129)"/><rect x="420" y="210" width="12" height="18" rx="3" fill="#FF8FB1" transform="rotate(-25 426 219)"/><rect x="96" y="330" width="12" height="18" rx="3" fill="#8DB8FF" transform="rotate(40 102 339)"/><rect x="430" y="330" width="12" height="18" rx="3" fill="#A3E635"/><circle cx="120" cy="70" r="7" fill="#fff"/><circle cx="396" cy="120" r="6" fill="#E9C46A"/></g>`;
const NIEVE = `<g fill="#fff" opacity=".55"><circle cx="70" cy="110" r="6"/><circle cx="118" cy="60" r="4"/><circle cx="420" cy="80" r="5"/><circle cx="460" cy="190" r="7"/><circle cx="60" cy="250" r="4"/><circle cx="440" cy="300" r="4"/><circle cx="96" cy="360" r="6"/><circle cx="170" cy="40" r="5"/></g>`;
const GORRO_NAVIDAD = `<g><path d="M150 168c6-74 52-118 116-118 56 0 104 34 132 92-14-2-28 4-38 14-26-34-60-50-96-48-50 2-84 28-114 60z" fill="#D62839"/><path d="M262 52c62-8 116 26 150 90" fill="none" stroke="#B51D2E" stroke-width="10" stroke-linecap="round" opacity=".5"/><circle cx="414" cy="150" r="24" fill="#fff"/><path d="M136 170c40-30 86-46 130-46s92 16 132 46c6 4 6 14 0 20-6 6-14 6-20 2-34-24-72-38-112-38s-78 14-110 38c-6 4-14 4-20-2s-6-16 0-20z" fill="#fff"/></g>`;
const SOMBRERO_BRUJA = `<g><path d="M120 156c80-26 192-26 272 0-30 14-242 14-272 0z" fill="#2A1B40"/><path d="M188 150c8-60 30-104 92-130-14 34-10 70 16 128z" fill="#2A1B40"/><path d="M190 140c40 6 84 6 112 0" stroke="#F28C28" stroke-width="12"/></g>`;

/** El SVG completo de Valeria con el atuendo dado. */
export function valeriaSvg(a: Atuendo = atuendoDe()) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><title>Valeria · ${a.nombre}</title>
<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5B92FF"/><stop offset="1" stop-color="#1C3A8A"/></linearGradient>
<linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A2219"/><stop offset="1" stop-color="#1E110C"/></linearGradient><clipPath id="c"><circle cx="256" cy="256" r="256"/></clipPath></defs>
<g clip-path="url(#c)">
<rect width="512" height="512" fill="url(#f)"/><circle cx="430" cy="96" r="120" fill="#8DB8FF" opacity=".18"/>${a.fondo ?? ""}
<path d="M136 250c-8-112 52-176 124-176s128 60 122 170c-2 66 8 118 30 168-36 24-84 20-110 4l-84 0c-26 16-74 20-110-4 22-50 30-100 28-162z" fill="url(#p)"/>
<path d="M222 330h68v52h-68z" fill="#B97A4F"/>
<path d="M86 512c6-86 70-136 170-136s164 50 170 136z" fill="${a.ropa}"/>
<path d="M206 378l50 46 50-46" fill="none" stroke="${a.cuello}" stroke-width="14" stroke-linejoin="round"/><circle cx="256" cy="452" r="10" fill="${a.cuello}" opacity=".8"/>
<ellipse cx="168" cy="250" rx="18" ry="26" fill="#C88A5C"/><ellipse cx="344" cy="250" rx="18" ry="26" fill="#C88A5C"/>
<path d="M168 232c0-66 38-110 88-110s88 44 88 110c0 64-40 112-88 112s-88-48-88-112z" fill="#D69866"/>
<path d="M160 236c-6-82 42-130 104-130 56 0 96 38 94 116-30-6-62-30-80-64-20 40-64 70-118 78z" fill="url(#p)"/>
<path d="M200 214c12-8 28-9 40-3" fill="none" stroke="#2A1810" stroke-width="7" stroke-linecap="round"/><path d="M272 211c12-6 28-5 40 3" fill="none" stroke="#2A1810" stroke-width="7" stroke-linecap="round"/>
<ellipse cx="220" cy="240" rx="11" ry="13" fill="#1B120D"/><ellipse cx="292" cy="240" rx="11" ry="13" fill="#1B120D"/><circle cx="224" cy="236" r="3.5" fill="#fff"/><circle cx="296" cy="236" r="3.5" fill="#fff"/>
<ellipse cx="200" cy="276" rx="17" ry="10" fill="#E8826E" opacity=".45"/><ellipse cx="312" cy="276" rx="17" ry="10" fill="#E8826E" opacity=".45"/>
<path d="M256 250c-3 14-6 22-2 26" fill="none" stroke="#B0723F" stroke-width="5" stroke-linecap="round"/>
<path d="M226 294c16 18 44 18 60 0" fill="#fff" stroke="#8C3B33" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M150 248c0-82 46-140 106-140s106 58 106 140" fill="none" stroke="#0E1B26" stroke-width="16" stroke-linecap="round"/>
<rect x="140" y="226" width="34" height="58" rx="16" fill="#3D7BFF" stroke="#0E1B26" stroke-width="6"/><rect x="338" y="226" width="34" height="58" rx="16" fill="#3D7BFF" stroke="#0E1B26" stroke-width="6"/>
<path d="M156 282c4 34 30 52 66 50" fill="none" stroke="#0E1B26" stroke-width="7" stroke-linecap="round"/><rect x="216" y="322" width="22" height="16" rx="8" fill="#0E1B26"/>
${a.delante ?? ""}${a.extras}
${a.id === "diario" || a.id === "viernes" ? `<path d="M410 168l8 20 20 8-20 8-8 20-8-20-20-8 20-8z" fill="#fff" opacity=".9"/>` : ""}
</g></svg>`;
}
