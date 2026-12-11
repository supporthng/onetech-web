import { NextResponse } from "next/server";
import { SECRETO, adminDe, equipoDe, servidor } from "@/lib/marketing";
import { numeroWhatsApp } from "@/lib/meta-anuncios";
import { waEnviar } from "@/lib/redes";

export const runtime = "nodejs";

type Conv = { id: string; negocio_id: string; canal: string; usuario: string; nombre: string | null; mensajes: { rol: string; texto: string; humano?: string }[] | null; pausa_hasta: string | null; actualizado: string };

/** Chats de WhatsApp para el equipo: ver las conversaciones, contestar uno mismo y pausar o devolver a Valeria. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo el equipo puede ver los chats" }, { status: 401 });
  const { data: u } = await sb.auth.getUser((req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, ""));
  const quien = String((u.user?.user_metadata as Record<string, unknown> | undefined)?.nombre ?? u.user?.email?.split("@")[0] ?? "Equipo");
  const b = (await req.json().catch(() => ({}))) as { accion?: string; id?: string; texto?: string; horas?: number };

  if (b.accion === "config" || b.accion === "valeria") {
    const eq = await equipoDe(req);
    const { data: cfg } = await servidor().rpc("mk_wa_config", { p_secreto: SECRETO() });
    const c0 = (cfg as { negocio_id: string; responder_whatsapp: boolean }[] | null)?.[0];
    const neg = c0 ? { id: c0.negocio_id, responder_whatsapp: c0.responder_whatsapp } : null;
    if (!neg) return NextResponse.json({ error: "No hay negocio configurado" }, { status: 404 });
    if (b.accion === "valeria") {
      if (!eq?.total) return NextResponse.json({ error: "Solo el dueño puede encender o apagar a Valeria" }, { status: 403 });
      const activo = !!(b as { activo?: boolean }).activo;
      const { error } = await sb.from("mk_negocios").update({ responder_whatsapp: activo }).eq("id", neg.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ valeria: activo, puede: true });
    }
    return NextResponse.json({ valeria: neg.responder_whatsapp !== false, puede: !!eq?.total });
  }

  if (b.accion === "lista") {
    const { data, error } = await sb.from("mk_conversaciones").select("id, canal, usuario, nombre, mensajes, pausa_hasta, actualizado")
      .eq("canal", "whatsapp").order("actualizado", { ascending: false }).limit(60);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ chats: (data ?? []) as Conv[] });
  }

  if (!b.id) return NextResponse.json({ error: "Falta el chat" }, { status: 400 });
  const { data: c } = await sb.from("mk_conversaciones").select("*").eq("id", b.id).maybeSingle();
  const conv = c as Conv | null;
  if (!conv || conv.canal !== "whatsapp") return NextResponse.json({ error: "No encontré ese chat de WhatsApp" }, { status: 404 });

  if (b.accion === "pausa") {
    const horas = Math.max(0, Math.min(72, Number(b.horas) || 0));
    const pausa_hasta = horas ? new Date(Date.now() + horas * 3600_000).toISOString() : null;
    const { error } = await sb.from("mk_conversaciones").update({ pausa_hasta }).eq("id", conv.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, pausa_hasta });
  }

  if (b.accion === "enviar") {
    const texto = (b.texto ?? "").trim().slice(0, 4000);
    if (!texto) return NextResponse.json({ error: "Escribe el mensaje" }, { status: 400 });
    if (!process.env.WHATSAPP_TOKEN) return NextResponse.json({ error: "Falta WHATSAPP_TOKEN en Vercel" }, { status: 500 });
    // Ventas no lee mk_wa_numeros (solo administración total): el número se busca con una función del servidor.
    const n = await numeroWhatsApp(conv.negocio_id);
    if (!n?.phone_number_id) return NextResponse.json({ error: "No hay un número de WhatsApp activo" }, { status: 400 });
    try { await waEnviar(n.phone_number_id, conv.usuario, texto, false); }
    catch (e) {
      const m = (e as Error).message;
      // Fuera de las 24 horas desde el último mensaje del cliente, WhatsApp solo deja mandar plantillas aprobadas.
      if (/131047|24 hours|re-engagement/i.test(m)) return NextResponse.json({ error: "Pasaron más de 24 horas desde el último mensaje del cliente: WhatsApp solo deja escribirle con una plantilla aprobada." }, { status: 400 });
      return NextResponse.json({ error: m }, { status: 502 });
    }
    // Quien contesta toma el chat: Valeria se pausa 4 horas para no responder encima.
    const pausa_hasta = new Date(Date.now() + 4 * 3600_000).toISOString();
    const mensajes = [...(conv.mensajes ?? []), { rol: "agente", texto, humano: quien }].slice(-30);
    const { error } = await sb.from("mk_conversaciones").update({ mensajes, pausa_hasta, actualizado: new Date().toISOString() }).eq("id", conv.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, pausa_hasta });
  }

  return NextResponse.json({ error: "Acción no válida" }, { status: 400 });
}
