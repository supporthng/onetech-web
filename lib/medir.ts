"use client";

type Win = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };

/**
 * Registra un evento en Google Analytics 4 y en el Pixel de Meta (si están configurados).
 * - contacto: clic a WhatsApp o al formulario.
 * - compra: pago de un sistema o pedido de la tienda (valor en RD$).
 * - prospecto: pedido sin pagar todavía, solicitud de demo, cotización aceptada.
 */
export function medir(evento: "contacto" | "compra" | "prospecto" | "inicio_compra", datos: { valor?: number; producto?: string; origen?: string } = {}) {
  if (typeof window === "undefined") return;
  const w = window as Win;
  const moneda = { currency: "DOP", value: datos.valor ?? 0 };
  try {
    const ga: Record<string, string> = { contacto: "contact", compra: "purchase", prospecto: "generate_lead", inicio_compra: "begin_checkout" };
    w.gtag?.("event", ga[evento], { ...moneda, item_name: datos.producto, origen: datos.origen });
    const fb: Record<string, string> = { contacto: "Contact", compra: "Purchase", prospecto: "Lead", inicio_compra: "InitiateCheckout" };
    w.fbq?.("track", fb[evento], { ...moneda, content_name: datos.producto });
  } catch {}
}
