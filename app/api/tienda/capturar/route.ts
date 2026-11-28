import { capturarOrden } from "@/lib/paypal";
import { publico } from "@/lib/tienda";
import { aUSD } from "@/lib/datos";

/** Cobra la orden de PayPal y marca el pedido como pagado (con la clave de ventas). */
export async function POST(req: Request) {
  try {
    const { id, clave, orden } = await req.json();
    const s = publico();
    const { data } = await s.rpc("tienda_ver_pedido", { p_id: String(id), p_clave: String(clave) });
    const p = data as { total: number } | null;
    if (!p) throw new Error("Pedido no encontrado.");
    const r = await capturarOrden(String(orden));
    if (r.estado !== "COMPLETED" || r.custom !== `tienda|${id}`) throw new Error("PayPal no confirmó el pago de este pedido.");
    if (Number(r.monto) + 0.01 < aUSD(Number(p.total))) throw new Error("El monto cobrado no coincide. Escríbenos y lo revisamos.");
    const { error } = await s.rpc("tienda_pagar", { p_id: String(id), p_paypal: String(orden), p_usd: Number(r.monto), p_secreto: process.env.ONETECH_VENTAS_SECRETO ?? "" });
    if (error) console.error("tienda_pagar", error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
