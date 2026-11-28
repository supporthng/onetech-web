import { leerSuscripcion } from "@/lib/paypal";
import { activar, hasta, leerCliente, leerReferencia } from "@/lib/activacion";

/** Suscripción aprobada: se confirma con PayPal y se activa la licencia en el sistema. */
export async function POST(request: Request) {
  try {
    const { suscripcion, cliente } = await request.json();
    const c = leerCliente(cliente);
    const s = await leerSuscripcion(String(suscripcion));
    if (!["ACTIVE", "APPROVED"].includes(s.status)) throw new Error("PayPal todavía no activa la suscripción. Si se cobró, escríbenos y la activamos.");
    const ref = leerReferencia(s.custom_id);
    if (!ref) throw new Error("Suscripción recibida, pero no se reconoció el plan. Escríbenos y lo activamos.");
    const fin = s.billing_info?.next_billing_time ? hasta(ref.periodo, s.billing_info.next_billing_time) : hasta(ref.periodo);
    const entrega = await activar({ referencia: s.id, ...ref, hasta: fin, montoUsd: s.billing_info?.last_payment?.amount?.value ?? "0", cliente: c });
    return Response.json({ entrega });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
