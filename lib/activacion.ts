import "server-only";
import type { Periodo } from "./datos";

/**
 * Activación de licencias después del pago.
 * Onetech le avisa la venta al sistema que corresponde (FactPOS, FactServi o Prezcio) por su ruta /onetech/venta,
 * con la clave compartida ONETECH_VENTAS_SECRETO (la misma en los cuatro proyectos de Vercel). Cada sistema crea
 * o renueva la licencia y devuelve lo que hay que entregarle al cliente. Sin la clave, la venta queda para
 * activarla a mano y el cliente ve ese aviso.
 */

export type Cliente = { negocio: string; nombre: string; correo: string; telefono: string; rnc: string | null };
export type Entrega = { tipo: "clave" | "codigo" | "invitacion" | "pendiente"; valor?: string; mensaje: string };

const RUTAS: Record<string, string> = {
  factpos: process.env.FACTPOS_VENTAS_URL ?? "https://factpos.app/licencias/onetech/venta",
  fumipos: process.env.FUMIPOS_VENTAS_URL ?? "https://fumipos.app/api/onetech/venta",
  prezcio: process.env.PREZCIO_VENTAS_URL ?? "https://prezcio.app/api/onetech/venta",
};

const PENDIENTE: Entrega = { tipo: "pendiente", mensaje: "Pago recibido. Onetech activará tu licencia y te escribirá con los datos de acceso." };

export function leerCliente(x: unknown): Cliente {
  const o = (x ?? {}) as Record<string, unknown>;
  const s = (k: string, max: number) => String(o[k] ?? "").trim().slice(0, max);
  const c = { negocio: s("negocio", 120), nombre: s("nombre", 120), correo: s("correo", 120).toLowerCase(), telefono: s("telefono", 30), rnc: s("rnc", 11).replace(/\D/g, "") || null };
  if (c.negocio.length < 2 || c.nombre.length < 2) throw new Error("Faltan el nombre del negocio y tu nombre.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.correo)) throw new Error("El correo no es válido.");
  if (c.telefono.replace(/\D/g, "").length < 10) throw new Error("El teléfono no es válido.");
  if (c.rnc && !/^\d{9}(\d{2})?$/.test(c.rnc)) throw new Error("El RNC o la cédula deben tener 9 u 11 dígitos.");
  return c;
}

/** Hasta cuándo queda pagada la licencia (3 días de gracia por si el cobro se atrasa). Pago único = sin vencimiento. */
export function hasta(periodo: Periodo, desde?: string | null): string | null {
  if (periodo === "unico") return null;
  const d = desde ? new Date(desde) : new Date();
  if (!desde) d.setUTCMonth(d.getUTCMonth() + (periodo === "anual" ? 12 : 1));
  d.setUTCDate(d.getUTCDate() + 3);
  return d.toISOString().slice(0, 10);
}

export type Venta = {
  referencia: string; producto: string; edicion: string | null; nivel: string | null; periodo: Periodo;
  sucursales: number; extras: Record<string, number>; hasta: string | null; montoUsd: string; cliente?: Cliente;
};

async function avisar(producto: string, cuerpo: object): Promise<Entrega> {
  const secreto = process.env.ONETECH_VENTAS_SECRETO?.trim();
  const ruta = RUTAS[producto];
  if (!secreto || !ruta) return PENDIENTE;
  try {
    const r = await fetch(ruta, {
      method: "POST",
      headers: { Authorization: `Bearer ${secreto}`, "Content-Type": "application/json" },
      body: JSON.stringify(cuerpo),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    const d = (await r.json().catch(() => ({}))) as { entrega?: Entrega; error?: string };
    if (!r.ok || !d.entrega) {
      console.error("activación", producto, r.status, d.error);
      return PENDIENTE;
    }
    return d.entrega;
  } catch (e) {
    console.error("activación", producto, e);
    return PENDIENTE;
  }
}

/** Venta nueva: crea la licencia en el sistema. */
export const activar = (v: Venta) => avisar(v.producto, { tipo: "alta", ...v });

/** Cobro de renovación de una suscripción: extiende el vencimiento. */
export const renovar = (producto: string, referencia: string, hastaFecha: string) =>
  avisar(producto, { tipo: "renovacion", referencia, hasta: hastaFecha });

/** Lee el «custom_id» que la web le pone a cada compra: producto|edición|nivel|periodo|sucursales|extras */
export function leerReferencia(custom: string | undefined) {
  const [producto = "", edicion = "", nivel = "", periodo = "", n = "1", ex = ""] = String(custom ?? "").split("|");
  const extras: Record<string, number> = {};
  for (const x of ex.split(".").filter(Boolean)) { const m = /^([a-z]+)(\d+)$/.exec(x); if (m) extras[m[1]] = Number(m[2]); }
  if (!RUTAS[producto] || !["mensual", "anual", "unico"].includes(periodo)) return null;
  return { producto, edicion: edicion || null, nivel: nivel || null, periodo: periodo as Periodo, sucursales: Math.max(1, Number(n) || 1), extras };
}
