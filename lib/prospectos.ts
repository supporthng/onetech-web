/** Captación de clientes: etapas del embudo, temperatura y cuándo volver a contactar. Sin código de servidor. */
export type Temperatura = "caliente" | "tibio" | "frio";

export const ETAPAS_PROSPECTO: [string, string, string][] = [
  ["nuevo", "Nuevo", "#8DB8FF"], ["contactado", "Contactado", "#FBBF24"], ["demo", "Demo", "#C4B5FD"],
  ["propuesta", "Propuesta", "#F9A8D4"], ["cliente", "Cliente", "#A3E635"], ["descartado", "Perdido", "#9aa6bd"],
];
export const ABIERTOS = ["nuevo", "contactado", "demo", "propuesta"];

export const TEMPERATURAS: Record<Temperatura, { nombre: string; icono: string }> = {
  caliente: { nombre: "Caliente", icono: "🔥" }, tibio: { nombre: "Tibio", icono: "🌤️" }, frio: { nombre: "Frío", icono: "❄️" },
};

export const ORIGENES: Record<string, string> = {
  web: "Chat de la web", formulario: "Formulario", registro: "Descarga", tienda: "Tienda", cotizacion: "Cotización",
  messenger: "Messenger", instagram: "Instagram (DM)", whatsapp: "WhatsApp",
  "comentario-facebook": "Comentario en Facebook", "comentario-instagram": "Comentario en Instagram",
};

const H = 3600_000, RD = -4 * H; // República Dominicana no cambia la hora: UTC−4.
/** Horario de ventas: lunes a viernes de 9:00 a 17:00 y sábados de 9:00 a 12:00 (hora de RD). */
const habil = (x: Date) => {
  const d = x.getUTCDay(), h = x.getUTCHours() + x.getUTCMinutes() / 60;
  return d >= 1 && d <= 5 ? h >= 9 && h < 17 : d === 6 ? h >= 9 && h < 12 : false;
};

/** Cuándo volver a contactar: caliente en la próxima hora hábil, tibio el siguiente día hábil y frío en 3 días hábiles. */
export function proximoContacto(t: Temperatura, desde = new Date()): Date {
  let x = new Date(desde.getTime() + RD + (t === "caliente" ? H : 0)); // los campos UTC de x son la hora de RD
  let dias = t === "caliente" ? 0 : t === "tibio" ? 1 : 3;
  while (dias > 0) { x = new Date(x.getTime() + 24 * H); if (x.getUTCDay() !== 0) dias--; }
  if (t !== "caliente") x.setUTCHours(10, 0, 0, 0);
  for (let i = 0; i < 200 && !habil(x); i++) { x = new Date(x.getTime() + H); x.setUTCMinutes(0, 0, 0); }
  return new Date(x.getTime() - RD);
}
