import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { OBJETIVOS, ZONAS, cambiarEstado, crearPromocion, cuenta, enlacePagos, resultados } from "@/lib/meta-anuncios";

export const runtime = "nodejs";
export const maxDuration = 60;

type Pedido = { accion?: "cuenta" | "crear" | "lista" | "pausar" | "reanudar"; publicacion?: string; objetivo?: keyof typeof OBJETIVOS; zona?: string; diario?: number; dias?: number; id?: string };

/** Promocionar publicaciones desde la app de Valeria. Solo el dueño; nada se gasta sin su confirmación (acción «crear»). */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo el dueño puede promocionar" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Pedido;
  try {
    if (b.accion === "cuenta") return NextResponse.json({ cuenta: await cuenta(), zonas: Object.fromEntries(Object.entries(ZONAS).map(([k, v]) => [k, v.nombre])), objetivos: Object.fromEntries(Object.entries(OBJETIVOS).map(([k, v]) => [k, v.nombre])) });

    if (b.accion === "crear") {
      const r = await crearPromocion(sb, b.publicacion ?? "", { objetivo: b.objetivo, zona: b.zona, diario: Number(b.diario), dias: Math.round(Number(b.dias)) });
      if ("error" in r) return NextResponse.json({ error: r.error }, { status: r.status });
      return NextResponse.json({ promocion: r.promocion });
    }

    if (b.accion === "lista") {
      const { data: lista } = await sb.from("mk_promociones").select("*").order("creado", { ascending: false }).limit(30);
      // Se actualizan con lo que dice Meta las que siguen vivas o terminaron y no se han medido después del final.
      for (const x of lista ?? []) {
        if (!x.campaign_id || x.estado === "error") continue;
        if (x.estado === "terminada" && x.medido && new Date(x.medido) > new Date(x.fin)) continue;
        const m = await resultados(x.campaign_id).catch(() => null);
        if (!m) continue;
        const estado = x.estado === "activa" && new Date(x.fin) < new Date() ? "terminada" : x.estado;
        const medido = new Date().toISOString();
        Object.assign(x, m, { estado, medido });
        await sb.from("mk_promociones").update({ ...m, estado, medido, actualizado: medido }).eq("id", x.id);
      }
      return NextResponse.json({ promociones: lista ?? [] });
    }

    if (b.accion === "pausar" || b.accion === "reanudar") {
      const { data: x } = await sb.from("mk_promociones").select("id,campaign_id,fin").eq("id", b.id ?? "").maybeSingle();
      if (!x?.campaign_id) return NextResponse.json({ error: "Promoción no encontrada" }, { status: 404 });
      if (b.accion === "reanudar" && new Date(x.fin) < new Date()) return NextResponse.json({ error: "Esa promoción ya terminó." }, { status: 400 });
      await cambiarEstado(x.campaign_id, b.accion === "reanudar");
      await sb.from("mk_promociones").update({ estado: b.accion === "reanudar" ? "activa" : "pausada", actualizado: new Date().toISOString() }).eq("id", x.id);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
  } catch (e) {
    // El enlace a los pagos de Meta va siempre: casi todos los rechazos de la cuenta se arreglan ahí.
    return NextResponse.json({ error: (e as Error).message, pagos: enlacePagos() }, { status: 400 });
  }
}
