import "server-only";
import { PRODUCTOS, aUSD, extraIncluido, precioExtras, tarifa, type Periodo } from "./datos";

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
export function calcular(slug: string, edicion: string | null, nivel: string | null, periodo: Periodo, sucursales: number, extras?: Record<string, number> | null) {
  const p = PRODUCTOS.find((x) => x.slug === slug);
  if (!p) return null;
  const t = tarifa(p, edicion, nivel);
  const precio = t.precios[periodo];
  if (precio == null) return null;
  const n = p.porNegocio ? 1 : Math.max(1, Math.min(t.nivel?.maxSucursales ?? 50, Math.floor(sucursales)));
  const ex = precioExtras(p, extras, periodo, t.nivel?.id);
  const extrasTxt = periodo === "unico" ? "" : (p.extras ?? [])
    .filter((x) => !extraIncluido(x, t.nivel?.id))
    .map((x) => [x.id, Math.max(0, Math.min(x.max, Math.floor(Number(extras?.[x.id]) || 0)))] as const)
    .filter(([, q]) => q > 0).map(([id, q]) => `${id}${q}`).join(".");
  return { producto: p, nombre: t.nombre, edicion: t.edicion?.id ?? "", nivel: t.nivel?.id ?? "", n, extras: extrasTxt, total: aUSD(precio * n + ex).toFixed(2) };
}

/** GET/POST a la API de PayPal con el token del servidor. */
async function api<T>(ruta: string, opciones: { method?: string; body?: unknown } = {}): Promise<T> {
  const r = await fetch(`${BASE}${ruta}`, {
    method: opciones.method ?? "GET",
    headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json", Prefer: "return=representation" },
    body: opciones.body ? JSON.stringify(opciones.body) : undefined,
    cache: "no-store",
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = d as { message?: string; name?: string; details?: { issue?: string; description?: string }[] };
    throw new Error([e.name, e.details?.[0]?.issue, e.details?.[0]?.description ?? e.message].filter(Boolean).join(" · ") || "PayPal rechazó la solicitud.");
  }
  return d as T;
}

const planes = new Map<string, string>();

/**
 * Plan de suscripción de PayPal para este sistema, edición, nivel y forma de pago, al precio actual (US$ por sucursal).
 * Se crea solo la primera vez y después se reutiliza: se busca por su nombre, que incluye el precio.
 * Si se cambia un precio en lib/datos.ts, se crea un plan nuevo con el precio nuevo.
 */
export async function planSuscripcion(slug: string, edicion: string | null, nivel: string | null, periodo: "mensual" | "anual", extras?: Record<string, number> | null) {
  const c = calcular(slug, edicion, nivel, periodo, 1, extras);
  if (!c) throw new Error("Este plan todavía no tiene precio.");
  const fijo = tarifa(c.producto, edicion, nivel).planes[periodo]; // plan puesto a mano en lib/datos.ts
  if (fijo && !c.extras) return fijo;
  const nombre = `${c.nombre}${c.extras ? ` + ${c.extras}` : ""} · ${periodo} · US$ ${c.total}`.slice(0, 127);
  const clave = `${slug}|${c.edicion}|${c.nivel}|${c.extras}|${periodo}|${c.total}`;
  if (planes.has(clave)) return planes.get(clave)!;

  // Producto de catálogo del sistema (uno por sistema)
  const prodNombre = `Onetech · ${c.producto.nombre}`;
  const lista = await api<{ products?: { id: string; name: string }[] }>("/v1/catalogs/products?page_size=20");
  const prod = lista.products?.find((x) => x.name === prodNombre)
    ?? await api<{ id: string; name: string }>("/v1/catalogs/products", { method: "POST", body: { name: prodNombre, type: "DIGITAL", category: "SOFTWARE" } });

  // ¿Ya existe el plan con ese nombre y precio?
  for (let pag = 1; pag <= 10; pag++) {
    const r = await api<{ plans?: { id: string; name: string; status: string }[]; total_pages?: number }>(`/v1/billing/plans?product_id=${prod.id}&page_size=20&page=${pag}&total_required=true`);
    const ya = r.plans?.find((x) => x.name === nombre && x.status === "ACTIVE");
    if (ya) { planes.set(clave, ya.id); return ya.id; }
    if (!r.total_pages || pag >= r.total_pages) break;
  }
  const nuevo = await api<{ id: string }>("/v1/billing/plans", {
    method: "POST",
    body: {
      product_id: prod.id, name: nombre, status: "ACTIVE", quantity_supported: true,
      description: `Licencia ${periodo} por sucursal`.slice(0, 127),
      billing_cycles: [{ frequency: { interval_unit: periodo === "anual" ? "YEAR" : "MONTH", interval_count: 1 }, tenure_type: "REGULAR", sequence: 1, total_cycles: 0,
        pricing_scheme: { fixed_price: { value: c.total, currency_code: "USD" } } }],
      payment_preferences: { auto_bill_outstanding: true, payment_failure_threshold: 2 },
    },
  });
  planes.set(clave, nuevo.id);
  return nuevo.id;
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

/** Orden de PayPal por un monto ya calculado en el servidor (tienda). */
export async function crearOrdenMonto(usd: string, descripcion: string, custom: string) {
  const d = await api<{ id: string }>("/v2/checkout/orders", { method: "POST", body: {
    intent: "CAPTURE",
    purchase_units: [{ amount: { currency_code: "USD", value: usd }, description: descripcion.slice(0, 127), custom_id: custom.slice(0, 127) }],
    application_context: { brand_name: "Onetech", shipping_preference: "NO_SHIPPING", user_action: "PAY_NOW" },
  } });
  return d.id;
}

export async function capturarOrden(id: string) {
  if (!/^[A-Z0-9]{10,30}$/.test(id)) throw new Error("Orden no válida.");
  const d = await api<{ status: string; payer?: { email_address?: string }; purchase_units?: { custom_id?: string; payments?: { captures?: { amount?: { value?: string } }[] } }[] }>(
    `/v2/checkout/orders/${id}/capture`, { method: "POST" }).catch(async (e) => {
      // Si ya se capturó (el cliente recargó), se lee la orden tal como está
      const o = await api<{ status: string; payer?: { email_address?: string }; purchase_units?: { custom_id?: string; payments?: { captures?: { amount?: { value?: string } }[] } }[] }>(`/v2/checkout/orders/${id}`);
      if (o.status !== "COMPLETED") throw e;
      return o;
    });
  const u = d.purchase_units?.[0];
  return { estado: d.status, correo: d.payer?.email_address, custom: u?.custom_id, monto: u?.payments?.captures?.[0]?.amount?.value ?? "0" };
}

/** Suscripción tal como la tiene PayPal (para no fiarse de lo que diga el navegador). */
export async function leerSuscripcion(id: string) {
  if (!/^I-[A-Z0-9]{8,30}$/.test(id)) throw new Error("Suscripción no válida.");
  return api<{ id: string; status: string; custom_id?: string; plan_id: string; quantity?: string;
    billing_info?: { next_billing_time?: string; last_payment?: { amount?: { value?: string } } } }>(`/v1/billing/subscriptions/${id}`);
}
