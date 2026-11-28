import { leerSuscripcion } from "@/lib/paypal";
import { hasta, leerReferencia, renovar } from "@/lib/activacion";

/**
 * Avisos de PayPal (Webhooks). Cada cobro de una suscripción extiende la licencia.
 * No se confía en el contenido del aviso: se vuelve a leer la suscripción en PayPal con su id.
 * En PayPal: Apps & Credentials › la app › Webhooks › Add webhook con esta dirección y el evento PAYMENT.SALE.COMPLETED.
 */
export async function POST(request: Request) {
  try {
    const e = (await request.json()) as { event_type?: string; resource?: { billing_agreement_id?: string } };
    if (e.event_type !== "PAYMENT.SALE.COMPLETED" || !e.resource?.billing_agreement_id) return Response.json({ ok: true });
    const s = await leerSuscripcion(e.resource.billing_agreement_id);
    const ref = leerReferencia(s.custom_id);
    const proximo = s.billing_info?.next_billing_time;
    if (ref && proximo && s.status === "ACTIVE") await renovar(ref.producto, s.id, hasta(ref.periodo, proximo)!);
    return Response.json({ ok: true });
  } catch (err) {
    console.error("webhook paypal", err);
    // 200 igual: PayPal reintenta los errores y no ganamos nada repitiendo un aviso que no entendemos
    return Response.json({ ok: false });
  }
}
