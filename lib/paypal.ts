import "server-only";
import { PRODUCTOS, aUSD, tarifa, type Periodo } from "./datos";

const BASE = process.env.PAYPAL_ENV === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

async function token(): Promise<string> {
  const id = process.env.PAYPAL_CLIENT_ID, secreto = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secreto) throw new Error("PayPal no está configurado.");
  const r = await fetch(`${BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: { Authorization: `Basic ${Buffer.from(`${id}:${secreto}`).toString("base64")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  if (!r.ok) throw new Error("No se pudo conectar con PayPal.");
  return (await r.json()).access_token;
}

/** El precio sale siempre del servidor, nunca del navegador. */
export function calcular(slug: string, edicion: string | null, nivel: string | null, periodo: Periodo, sucursales: number) {
  const p = PRODUCTOS.find((x) => x.slug === slug);
  if (!p) return null;
  const t = tarifa(p, edicion, nivel);
  const precio = t.precios[periodo];
  if (precio == null) return null;
  const n = p.porNegocio ? 1 : Math.max(1, Math.min(50, Math.floor(sucursales)));
  return { producto: p, nombre: t.nombre, edicion: t.edicion?.id ?? "", nivel: t.nivel?.id ?? "", n, total: aUSD(precio * n).toFixed(2) };
}

export async function crearOrden(slug: string, edicion: string | null, nivel: string | null, sucursales: number) {
  const c = calcular(slug, edicion, nivel, "unico", sucursales);
  if (!c) throw new Error("Este producto todavía no tiene precio.");
  const r = await fetch(`${BASE}/v2/checkout/orders`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [{
        description: `${c.nombre} · licencia pago único · ${c.n} sucursal(es)`,
        custom_id: `${c.producto.slug}|${c.edicion}|${c.nivel}|unico|${c.n}`,
        amount: { currency_code: "USD", value: c.total },
      }],
    }),
    cache: "no-store",
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.message ?? "PayPal rechazó la orden.");
  return d.id as string;
}

export async function capturarOrden(id: string) {
  if (!/^[A-Z0-9]{10,30}$/.test(id)) throw new Error("Orden no válida.");
  const r = await fetch(`${BASE}/v2/checkout/orders/${id}/capture`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  const d = await r.json();
  if (!r.ok) throw new Error(d?.message ?? "No se pudo completar el pago.");
  return { estado: d.status as string, correo: d.payer?.email_address as string | undefined };
}
