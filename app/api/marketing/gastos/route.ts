import { NextResponse } from "next/server";
import { gateway } from "@ai-sdk/gateway";
import { adminDe, cupoFotosIa } from "@/lib/marketing";
import { cupoWhatsApp } from "@/lib/whatsapp-campanas";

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
