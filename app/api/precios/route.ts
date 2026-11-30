import { PRODUCTOS, SOPORTE_ANUAL, TASA } from "@/lib/datos";

/**
 * Precios públicos de Onetech en JSON. Onetech es la matriz: el portal de FactPOS baja de aquí sus planes y precios
 * (así los dos siempre muestran lo mismo). Los precios salen de lib/datos.ts, en RD$ y sin ITBIS.
 */
export const dynamic = "force-static";
export const revalidate = 300;

export function GET() {
  const productos = Object.fromEntries(
    PRODUCTOS.map((p) => [
      p.slug,
      {
        nombre: p.nombre,
        porNegocio: p.porNegocio ?? false,
        precios: p.precios,
        niveles: p.niveles?.map((n) => ({ id: n.id, nombre: n.nombre, incluye: n.incluye, precios: n.precios })) ?? null,
        ediciones: p.ediciones?.map((e) => ({
          id: e.id, nombre: e.nombre, precios: e.precios,
          niveles: e.niveles?.map((n) => ({ id: n.id, nombre: n.nombre, incluye: n.incluye, precios: n.precios })) ?? null,
        })) ?? null,
        extras: p.extras?.map(({ id, nombre, mensual, unidad }) => ({ id, nombre, mensual, unidad })) ?? null,
      },
    ]),
  );
  return Response.json(
    { moneda: "DOP", sinItbis: true, tasa: TASA, soporteAnual: SOPORTE_ANUAL, productos },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } },
  );
}
