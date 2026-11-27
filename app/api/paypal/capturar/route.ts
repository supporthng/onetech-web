import { capturarOrden } from "@/lib/paypal";

export async function POST(request: Request) {
  try {
    const { orden } = await request.json();
    const r = await capturarOrden(String(orden));
    // Aquí se registrará la venta en Supabase y se activará la licencia.
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
