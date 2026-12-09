import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { PRECIO_MARKETING_RD, cupoWhatsApp, enviarCampana, faltaToken, numerosDeWaba, plantillas, registrarNumero, suscribirWaba } from "@/lib/whatsapp-campanas";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Campañas de WhatsApp desde el portal (solo administradores): plantillas, números, cupo y envío por lotes. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { accion?: string; waba?: string; campana?: string; negocio?: string; numero?: string; pin?: string };
  try {
    if (b.accion === "cupo" && b.negocio) return NextResponse.json({ ...(await cupoWhatsApp(sb, b.negocio)), precio: PRECIO_MARKETING_RD, token: !faltaToken() });
    const falta = faltaToken();
    if (falta) return NextResponse.json({ error: falta }, { status: 400 });
    if (b.accion === "plantillas" && b.waba) return NextResponse.json({ plantillas: await plantillas(b.waba) });
    if (b.accion === "numeros" && b.waba) return NextResponse.json({ numeros: await numerosDeWaba(b.waba) });
    if (b.accion === "registrar" && b.numero && b.pin) { await registrarNumero(b.numero, b.pin); return NextResponse.json({ ok: true }); }
    if (b.accion === "suscribir" && b.waba) { await suscribirWaba(b.waba); return NextResponse.json({ ok: true }); }
    if (b.accion === "enviar" && b.campana) return NextResponse.json(await enviarCampana(sb, b.campana));
    return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
