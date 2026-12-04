import { atuendoDe, valeriaSvg } from "@/lib/valeria-avatar";

export const dynamic = "force-dynamic";

/** Valeria vestida para hoy (Navidad, fiestas patrias, verano, viernes casual…). La usan la web y las apps. */
export function GET(req: Request) {
  const f = new URL(req.url).searchParams.get("fecha");
  const fecha = f && /^\d{4}-\d{2}-\d{2}$/.test(f) ? new Date(`${f}T16:00:00Z`) : new Date();
  return new Response(valeriaSvg(atuendoDe(fecha)), {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "public, max-age=1800, s-maxage=1800", "access-control-allow-origin": "*" },
  });
}
