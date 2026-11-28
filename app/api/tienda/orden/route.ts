import { crearOrdenMonto } from "@/lib/paypal";
import { publico } from "@/lib/tienda";
import { aUSD } from "@/lib/datos";

/** Orden de PayPal para un pedido de la tienda: el monto sale de la base, no del navegador. */
export async function POST(req: Request) {
  try {
    const { id, clave } = await req.json();
    const { data } = await publico().rpc("tienda_ver_pedido", { p_id: String(id), p_clave: String(clave) });
    const p = data as { numero: number; total: number; estado: string } | null;
    if (!p) throw new Error("Pedido no encontrado.");
    if (p.estado !== "nuevo") throw new Error("Este pedido ya está pagado o cerrado.");
    const orden = await crearOrdenMonto(aUSD(Number(p.total)).toFixed(2), `Pedido #${p.numero} · Tienda Onetech`, `tienda|${id}`);
    return Response.json({ id: orden });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
