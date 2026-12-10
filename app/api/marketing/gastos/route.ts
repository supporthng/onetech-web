import { NextResponse } from "next/server";
import { gateway } from "@ai-sdk/gateway";
import { adminDe, cupoFotosIa } from "@/lib/marketing";
import { cupoWhatsApp } from "@/lib/whatsapp-campanas";
import { USOS_IA, nombreModelo } from "@/lib/gasto-ia";

export const runtime = "nodejs";

/** Precio de un mensaje de marketing por WhatsApp entregado en RD (tarifa «Rest of Latin America» de Meta). */
const PRECIO_WA_USD = 0.0851;

/** Lo que va costando Valeria este mes: crédito de Vercel AI, fotos con IA, WhatsApp y promociones. Solo el dueño. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo el dueño" }, { status: 401 });
  const { data: n } = await sb.from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
  if (!n) return NextResponse.json({ error: "No hay negocio de marketing configurado" }, { status: 404 });
  const inicio = new Date(); inicio.setUTCDate(1); inicio.setUTCHours(4, 0, 0, 0);
  if (Date.now() < inicio.getTime()) inicio.setUTCMonth(inicio.getUTCMonth() - 1);
  const b = (await req.json().catch(() => ({}))) as { desglose?: boolean };
  if (b.desglose) return NextResponse.json(await desglose(inicio));
  const [ia, fotos, wa, promos] = await Promise.all([
    gateway.getCredits().then((c) => ({ saldo: Number(c.balance), usado: Number(c.totalUsed) }), (e: Error) => ({ error: e.message.slice(0, 160) })),
    cupoFotosIa(sb, n.id).catch(() => null),
    cupoWhatsApp(sb, n.id).catch(() => null),
    sb.from("mk_promociones").select("gasto,moneda,presupuesto_diario,dias,estado").gte("creado", inicio.toISOString()),
  ]);
  const porMoneda: Record<string, { gastado: number; comprometido: number }> = {};
  for (const x of (promos.data ?? []) as { gasto: number; moneda: string; presupuesto_diario: number; dias: number; estado: string }[]) {
    const m = (porMoneda[x.moneda] ??= { gastado: 0, comprometido: 0 });
    m.gastado += Number(x.gasto); m.comprometido += x.estado === "activa" ? Number(x.presupuesto_diario) * x.dias : Number(x.gasto);
  }
  return NextResponse.json({
    ia, fotos,
    whatsapp: wa ? { ...wa, costo_usd: Math.round(wa.usados * PRECIO_WA_USD * 100) / 100, precio_usd: PRECIO_WA_USD } : null,
    promociones: porMoneda,
  });
}

const dia = (d: Date) => new Date(d.getTime() - 4 * 3600_000).toISOString().slice(0, 10);
type Fila = { nombre: string; costo: number; usos: number };
const redondo = (n: number) => Math.round(n * 10000) / 10000;

/** En qué se fue el saldo de IA este mes: por uso (etiquetas «valeria:…»), por modelo y por día. */
async function desglose(inicio: Date) {
  const rango = { startDate: dia(inicio), endDate: dia(new Date()) };
  try {
    const [porTag, porModelo, porDia] = await Promise.all([
      gateway.getSpendReport({ ...rango, groupBy: "tag" }),
      gateway.getSpendReport({ ...rango, groupBy: "model" }),
      gateway.getSpendReport({ ...rango, groupBy: "day" }),
    ]);
    const total = porModelo.results.reduce((t, r) => t + Number(r.totalCost), 0);
    const usos: Fila[] = [];
    for (const r of porTag.results) {
      const k = (r.tag ?? "").replace(/^valeria:/, "") as keyof typeof USOS_IA;
      if (!(k in USOS_IA)) continue;
      usos.push({ nombre: USOS_IA[k], costo: redondo(Number(r.totalCost)), usos: Number(r.requestCount) });
    }
    const etiquetado = usos.reduce((t, u) => t + u.costo, 0);
    if (total - etiquetado > 0.005) usos.push({ nombre: "Sin detalle (antes del desglose)", costo: redondo(total - etiquetado), usos: 0 });
    const ordenar = (a: Fila, b: Fila) => b.costo - a.costo;
    const modelos = new Map<string, Fila>();
    for (const r of porModelo.results) {
      const n = nombreModelo(r.model ?? "otro");
      const m = modelos.get(n) ?? { nombre: n, costo: 0, usos: 0 };
      m.costo = redondo(m.costo + Number(r.totalCost)); m.usos += Number(r.requestCount);
      modelos.set(n, m);
    }
    return {
      desde: rango.startDate, total: redondo(total),
      usos: usos.sort(ordenar),
      modelos: [...modelos.values()].sort(ordenar),
      dias: porDia.results.map((r) => ({ dia: r.day ?? "", costo: redondo(Number(r.totalCost)) })).sort((a, b) => a.dia.localeCompare(b.dia)),
    };
  } catch (e) {
    return { error: `No pude leer el reporte de Vercel: ${(e as Error).message.slice(0, 160)}` };
  }
}
