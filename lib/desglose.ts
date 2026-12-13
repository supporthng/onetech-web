import { PERIODOS, PRODUCTOS, TASA, aUSD, extraIncluido, precioExtras, tarifa, type Periodo } from "./datos";

/**
 * Desglose de un precio para cotizaciones y propuestas: cada línea con su monto y el porqué.
 * Los montos son en RD$ y sin ITBIS: los sistemas se compran en línea sin ITBIS. Solo si se pide (conItbis) se suma el 18% aparte. Usa las mismas reglas que el cobro (lib/paypal.ts).
 */
export type LineaDesglose = { concepto: string; detalle: string; monto: number };
export type Desglose = { producto: string; plan: string; periodo: string; lineas: LineaDesglose[]; subtotal: number; itbis: number; total: number; totalUsd: number };

const ITBIS = 0.18;

export function desglose(slug: string, edicion: string | null, nivel: string | null, periodo: Periodo, sucursales: number, extras: Record<string, number> = {}, licencias = 1, conItbis = false): Desglose | null {
  const p = PRODUCTOS.find((x) => x.slug === slug);
  if (!p) return null;
  const t = tarifa(p, edicion, nivel);
  const base = t.precios[periodo];
  if (base == null) return null;
  const n = p.porNegocio ? 1 : Math.max(1, Math.min(t.nivel?.maxSucursales ?? 50, Math.floor(sucursales)));
  const per = PERIODOS.find((x) => x.id === periodo)!;
  const lic = Math.max(1, Math.min(20, Math.floor(licencias) || 1));
  const lineas: LineaDesglose[] = [];

  const reglaAnual = periodo === "anual" ? "12 meses por el precio de 11" : periodo === "mensual" ? "se paga cada mes" : "un solo pago";
  lineas.push({
    concepto: `${t.nombre} · ${per.nombre.toLowerCase()}`,
    detalle: `${p.porNegocio ? "Precio por negocio" : `RD$ ${base.toLocaleString("es-DO")} ${per.nota} por sucursal × ${n}`} (${reglaAnual}). ${t.nivel?.incluye ?? ""}`.trim(),
    monto: base * n,
  });

  for (const x of p.extras ?? []) {
    const q = Math.max(0, Math.min(x.max, Math.floor(Number(extras[x.id]) || 0)));
    if (periodo === "unico") continue;
    if (extraIncluido(x, t.nivel?.id)) {
      lineas.push({ concepto: x.nombre, detalle: `Incluida en el plan ${t.nivel?.nombre}.`, monto: 0 });
    } else if (q > 0) {
      lineas.push({
        concepto: `${x.nombre} × ${q}`,
        detalle: `RD$ ${x.mensual.toLocaleString("es-DO")} al mes por ${x.unidad}${periodo === "anual" ? " (11 meses: un mes gratis)" : ""}. ${x.texto}`,
        monto: precioExtras(p, { [x.id]: q }, periodo, t.nivel?.id),
      });
    }
  }
  // Una licencia por razón social: cada una lleva su propio RNC y su certificado, así que todo se repite por cada una
  if (lic > 1) for (const l of lineas) { l.detalle = l.detalle.replace(/\.?$/, ".") + ` Se repite en cada una de las ${lic} licencias (una por razón social).`; l.monto *= lic; l.concepto += ` × ${lic} licencias`; }
  const subtotal = lineas.reduce((a, l) => a + l.monto, 0);
  const itbis = conItbis ? Math.round(subtotal * ITBIS) : 0;
  return { producto: p.nombre, plan: t.nombre, periodo: per.nombre, lineas, subtotal, itbis, total: subtotal + itbis, totalUsd: aUSD(subtotal + itbis) };
}
export { TASA };
