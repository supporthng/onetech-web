import { NextResponse } from "next/server";
import { adminDe } from "@/lib/marketing";
import { avisarEquipo, llavesVapid } from "@/lib/push";

export const runtime = "nodejs";

/** Notificaciones del equipo: clave pública, activar en este teléfono, desactivar y probar. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo el equipo" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { accion?: string; sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } };
  try {
    if (b.accion === "clave") return NextResponse.json({ clave: (await llavesVapid()).publica });
    if (b.accion === "activar") {
      const s = b.sub;
      if (!s?.endpoint || !s.keys?.p256dh || !s.keys?.auth) return NextResponse.json({ error: "Suscripción incompleta" }, { status: 400 });
      const { error } = await sb.from("mk_push").upsert({ endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth }, { onConflict: "endpoint" });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      await avisarEquipo("🔔 Notificaciones activadas", "Te avisaremos aquí cuando escriban al WhatsApp de Onetech.");
      return NextResponse.json({ ok: true });
    }
    if (b.accion === "desactivar" && b.sub?.endpoint) {
      await sb.from("mk_push").delete().eq("endpoint", b.sub.endpoint);
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
  return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
}
