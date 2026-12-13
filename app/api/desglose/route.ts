import { PERIODOS, type Periodo } from "@/lib/datos";
import { desglose } from "@/lib/desglose";

/**
 * Desglose de un precio para cotizaciones y propuestas (cada línea con su porqué). Los parámetros van en la dirección:
 * /api/desglose?producto=factpos&edicion=base&nivel=basico&periodo=anual&sucursales=1&licencias=2&extras=movil1
 * El ITBIS es opcional: con &itbis=no el desglose sale sin ITBIS (por defecto lo suma).
 */
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const periodo = q.get("periodo") as Periodo;
  if (!PERIODOS.some((p) => p.id === periodo)) return Response.json({ error: "Periodo no válido" }, { status: 400 });
  const extras: Record<string, number> = {};
  for (const x of (q.get("extras") ?? "").split(".").filter(Boolean)) { const m = /^([a-z]+)(\d+)$/.exec(x); if (m) extras[m[1]] = Number(m[2]); }
  const d = desglose(q.get("producto") ?? "", q.get("edicion"), q.get("nivel"), periodo, Number(q.get("sucursales")) || 1, extras, Number(q.get("licencias")) || 1, q.get("itbis") !== "no");
  if (!d) return Response.json({ error: "Ese producto, edición o nivel no tiene precio" }, { status: 404 });
  return Response.json(d, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } });
}
