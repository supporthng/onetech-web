import { crearOrden } from "@/lib/paypal";

export async function POST(request: Request) {
  try {
    const { producto, edicion, nivel, sucursales } = await request.json();
    const id = await crearOrden(String(producto), edicion ? String(edicion) : null, nivel ? String(nivel) : null, Number(sucursales) || 1);
    return Response.json({ id });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
