import { NextResponse, type NextRequest } from "next/server";
import { publico } from "@/lib/tienda";
import { CONTACTO } from "@/lib/datos";
import { sistema, WEB_PRODUCTOS, type Que } from "@/lib/propuestas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Vistas previas de WhatsApp, Facebook y buscadores: reciben la tarjeta y no cuentan como apertura. */
const BOT = /bot|crawler|spider|preview|whatsapp|facebookexternalhit|facebot|telegram|slack|discord|twitter|linkedin|skype|curl|wget|python|headless/i;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function GET(req: NextRequest, ctx: { params: Promise<{ codigo: string; que: string }> }) {
  const { codigo, que } = await ctx.params;
  const q = (["video", "presentacion", "web", "hablar"].includes(que) ? que : "web") as Que;
  const bot = BOT.test(req.headers.get("user-agent") ?? "");
  const id = /^[a-f0-9]{6,20}$/.test(codigo) ? codigo : "";

  let sis: string | null = null;
  if (id) {
    // La vista previa solo pregunta de qué sistema es; una persona que abre el enlace se cuenta.
    const r = bot ? await publico().rpc("propuesta_sistema", { p_codigo: id }) : await publico().rpc("propuesta_abrir", { p_codigo: id, p_que: q });
    sis = r.data as string | null;
  }
  const s = sistema(sis ?? "factpos")!;
  const destino = q === "video" ? s.video : q === "presentacion" ? s.presentacion : q === "web" ? WEB_PRODUCTOS
    : `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(`Hola, vi la propuesta de ${s.nombre} y quiero más información`)}`;

  if (bot && q !== "web") {
    const t = q === "video" ? `${s.nombre} · Video (1 minuto)` : q === "presentacion" ? `${s.nombre} · ${s.id === "onetech" ? "Presentación de nuestros sistemas" : "Presentación con planes y precios"}` : `${s.nombre} · Solicite información por WhatsApp`;
    const img = q === "video" ? s.previaVideo : s.previaPresentacion;
    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${esc(t)}</title>
<meta property="og:type" content="website"><meta property="og:site_name" content="Onetech"><meta property="og:title" content="${esc(t)}">
<meta property="og:description" content="${esc(`${s.descripcion} Pruébalo gratis por ${s.dias} días.`)}">
<meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="robots" content="noindex">
<meta http-equiv="refresh" content="0;url=${esc(destino)}"></head><body><a href="${esc(destino)}">${esc(t)}</a></body></html>`;
    return new NextResponse(html, { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
  }
  return NextResponse.redirect(destino, 302);
}
