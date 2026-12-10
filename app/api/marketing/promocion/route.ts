import { NextResponse } from "next/server";
import { adminDe, servidor } from "@/lib/marketing";
import { OBJETIVOS, ZONAS, cambiarEstado, cuenta, enlacePagos, promover, resultados } from "@/lib/meta-anuncios";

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
      const { data: p } = await sb.from("mk_publicaciones").select("id,negocio_id,tema,texto,imagen,estado,resultado").eq("id", b.publicacion ?? "").maybeSingle();
      if (!p) return NextResponse.json({ error: "Publicación no encontrada" }, { status: 404 });
      const fb = (p.resultado as { facebook?: string } | null)?.facebook;
      if (p.estado !== "publicada" || !fb) return NextResponse.json({ error: "Solo se puede promocionar una publicación que ya salió en Facebook." }, { status: 400 });
      const { data: con } = await sb.from("mk_conexiones").select("ig_id").eq("negocio_id", p.negocio_id).maybeSingle();
      const objetivo = b.objetivo && OBJETIVOS[b.objetivo] ? b.objetivo : "interaccion";
      const zona = b.zona && ZONAS[b.zona] ? b.zona : "rd";
      const diario = Number(b.diario), dias = Math.round(Number(b.dias));
      let whatsapp: { telefono: string; texto: string; imagen: string } | undefined;
      if (objetivo === "whatsapp") {
        const { data: n } = await servidor().from("mk_wa_numeros").select("telefono").eq("negocio_id", p.negocio_id).eq("activo", true).order("predeterminado", { ascending: false }).limit(1).maybeSingle();
        if (!n?.telefono) return NextResponse.json({ error: "Conecta primero un número de WhatsApp en la pestaña WhatsApp del portal." }, { status: 400 });
        if (!p.imagen) return NextResponse.json({ error: "Esa publicación no tiene imagen para el anuncio." }, { status: 400 });
        // Sin la línea de «escríbenos al…»: el botón del anuncio ya abre el chat.
        const texto = String(p.texto ?? p.tema).split("\n").filter((l) => !/whatsapp al|wa\.me|809-\d{3}-\d{4}/i.test(l)).join("\n").trim();
        whatsapp = { telefono: String(n.telefono).replace(/\D/g, ""), texto, imagen: String(p.imagen) };
      }
      const r = await promover({ fb, igId: con?.ig_id ?? null, nombre: p.tema, objetivo, zona, diario, dias, whatsapp });
      const { data, error } = await sb.from("mk_promociones").insert({ negocio_id: p.negocio_id, publicacion_id: p.id, tema: p.tema, objetivo, zona, presupuesto_diario: diario, moneda: r.moneda, dias,
        inicio: r.inicio, fin: r.fin, campaign_id: r.campaign_id, adset_id: r.adset_id, creative_id: r.creative_id, ad_id: r.ad_id }).select().single();
      if (error) return NextResponse.json({ error: `La promoción quedó creada en Meta, pero no se guardó aquí: ${error.message}` }, { status: 500 });
      return NextResponse.json({ promocion: data });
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
