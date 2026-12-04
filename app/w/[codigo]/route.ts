import { NextResponse } from "next/server";
import { publico } from "@/lib/tienda";
import { CONTACTO } from "@/lib/datos";

export const runtime = "nodejs";
const BOT = /bot|crawler|spider|preview|facebookexternalhit|facebot|telegram|slack|discord|twitter|linkedin|skype|curl|wget|python|headless/i;

/** Enlace de WhatsApp de una publicación: cuenta el clic y abre WhatsApp con un mensaje que dice de qué publicación viene. */
export async function GET(req: Request, ctx: { params: Promise<{ codigo: string }> }) {
  const codigo = (await ctx.params).codigo.toLowerCase();
  const bot = BOT.test(req.headers.get("user-agent") ?? "");
  const { data: tema } = await publico().rpc("mk_clic", { p_codigo: codigo, p_contar: !bot });
  const texto = tema ? `Hola Onetech 👋 Vi su publicación «${String(tema).slice(0, 80)}» y quiero más información.` : "Hola Onetech 👋 Quiero más información.";
  return NextResponse.redirect(`https://api.whatsapp.com/send?phone=${CONTACTO.whatsapp}&text=${encodeURIComponent(texto)}`, 302);
}
