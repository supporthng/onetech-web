import { planSuscripcion } from "@/lib/paypal";

export async function POST(request: Request) {
  try {
    const { producto, edicion, nivel, periodo, extras } = await request.json();
    if (periodo !== "mensual" && periodo !== "anual") throw new Error("Forma de pago no válida.");
    const id = await planSuscripcion(String(producto), edicion ? String(edicion) : null, nivel ? String(nivel) : null, periodo, extras && typeof extras === "object" ? extras : null);
    return Response.json({ id });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Error" }, { status: 400 });
  }
}
