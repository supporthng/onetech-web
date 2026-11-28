import { capturarOrden } from "@/lib/paypal";
import { activar, hasta, leerCliente, leerReferencia } from "@/lib/activacion";

/** Pago único: se cobra la orden en PayPal y se activa la licencia en el sistema. */
export async function POST(request: Request) {
  try {
    const { orden, cliente } = await request.json();
    const c = leerCliente(cliente);
    const r = await capturarOrden(String(orden));
    if (r.estado !== "COMPLETED") throw new Error("PayPal no completó el pago.");
    const ref = leerReferencia(r.custom);
    if (!ref) throw new Error("Pago recibido, pero no se reconoció el plan. Escríbenos y lo activamos.");
    const entrega = await activar({ referencia: String(orden), ...ref, hasta: hasta(ref.periodo), montoUsd: r.monto, cliente: c });
    return Response.json({ entrega });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
