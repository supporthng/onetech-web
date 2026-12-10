import { NextResponse } from "next/server";
import { SECRETO, adminDe, graph, servidor } from "@/lib/marketing";

export const runtime = "nodejs";
export const maxDuration = 60;

type Accion = { tipo: "reaccion" | "comentario" | "mensaje"; red: "facebook" | "instagram" | "whatsapp" | "messenger"; detalle?: string; pieza?: string; cuando?: string };
type Persona = { nombre: string; red: string; acciones: Accion[]; prospecto?: string | null };

const REACCION: Record<string, string> = { LIKE: "👍", LOVE: "❤️", CARE: "🤗", HAHA: "😆", WOW: "😮", SAD: "😢", ANGRY: "😠" };
const CANAL: Record<string, Accion["red"]> = { messenger: "messenger", instagram: "instagram", whatsapp: "whatsapp", "comentario-facebook": "facebook", "comentario-instagram": "instagram" };

/** Quiénes interactuaron en los últimos días: reacciones y comentarios en lo publicado (de Meta) y los que escribieron
 *  por mensaje (conversaciones de Valeria). Guardados, compartidos y «me gusta» de Instagram Meta no los nombra. Solo administradores. */
export async function POST(req: Request) {
  const sb = await adminDe(req);
  if (!sb) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const { dias: d } = (await req.json().catch(() => ({}))) as { dias?: number };
  const dias = Math.min(30, Math.max(1, Number(d) || 7));
  const desde = new Date(Date.now() - dias * 86400_000).toISOString();
  const { data: n } = await sb.from("mk_negocios").select("id").order("creado").limit(1).maybeSingle();
  if (!n) return NextResponse.json({ error: "No hay negocio de marketing configurado" }, { status: 404 });

  const personas = new Map<string, Persona>();
  const sumar = (clave: string, nombre: string, red: string, a: Accion, prospecto?: string | null) => {
    const p = personas.get(clave) ?? { nombre, red, acciones: [] };
    p.acciones.push(a);
    if (prospecto) p.prospecto = prospecto;
    personas.set(clave, p);
  };
  const avisos: string[] = [];

  // 1) Lo publicado: reacciones y comentarios con nombre.
  const { data: con } = await sb.from("mk_conexiones").select("page_id").eq("negocio_id", n.id).maybeSingle();
  const { data: c } = con?.page_id ? await servidor().rpc("mk_webhook_cuenta", { p_secreto: SECRETO(), p_id: con.page_id }) : { data: null };
  const tk = (c as { page_token: string }[] | null)?.[0]?.page_token;
  const { data: pubs } = await sb.from("mk_publicaciones").select("tema, resultado, fecha").eq("negocio_id", n.id).eq("estado", "publicada").gte("fecha", desde).order("fecha", { ascending: false }).limit(25);
  if (!tk) avisos.push("No hay página de Meta conectada: solo se muestran las conversaciones.");
  else {
    await Promise.all(((pubs ?? []) as { tema: string; resultado: { facebook?: string; instagram?: string } | null }[]).map(async (p) => {
      const fb = p.resultado?.facebook, ig = p.resultado?.instagram;
      if (fb) {
        await graph<{ data: { id?: string; name?: string; type?: string }[] }>(`${fb}/reactions`, { fields: "id,name,type", limit: "100", access_token: tk })
          .then((r) => r.data.forEach((x) => x.name && sumar(`fb:${x.id ?? x.name}`, x.name, "facebook", { tipo: "reaccion", red: "facebook", detalle: REACCION[x.type ?? ""] ?? "👍", pieza: p.tema })))
          .catch(() => {});
        await graph<{ data: { message?: string; created_time?: string; from?: { id: string; name: string } }[] }>(`${fb}/comments`, { fields: "from{id,name},message,created_time", filter: "stream", limit: "100", access_token: tk })
          .then((r) => r.data.forEach((x) => x.from && x.from.id !== con?.page_id && sumar(`fb:${x.from.id}`, x.from.name, "facebook", { tipo: "comentario", red: "facebook", detalle: x.message?.slice(0, 140), pieza: p.tema, cuando: x.created_time })))
          .catch(() => {});
      }
      if (ig) {
        await graph<{ data: { username?: string; text?: string; timestamp?: string }[] }>(`${ig}/comments`, { fields: "username,text,timestamp", limit: "100", access_token: tk })
          .then((r) => r.data.forEach((x) => x.username && sumar(`ig:${x.username}`, `@${x.username}`, "instagram", { tipo: "comentario", red: "instagram", detalle: x.text?.slice(0, 140), pieza: p.tema, cuando: x.timestamp })))
          .catch(() => {});
      }
    }));
  }

  // 2) Los que escribieron por mensaje o comentaron y Valeria les respondió.
  const { data: convs } = await sb.from("mk_conversaciones").select("canal, usuario, nombre, creado, prospecto").eq("negocio_id", n.id).gte("actualizado", desde).limit(200);
  const ids = [...new Set((convs ?? []).map((v) => v.prospecto).filter(Boolean))] as string[];
  const { data: pros } = ids.length ? await sb.from("prospectos").select("id, estado, temperatura").in("id", ids) : { data: [] };
  const estadoDe = new Map(((pros ?? []) as { id: string; estado?: string; temperatura?: string }[]).map((x) => [x.id, x]));
  for (const v of (convs ?? []) as { canal: string; usuario: string; nombre: string | null; creado: string; prospecto: string | null }[]) {
    const red = CANAL[v.canal] ?? "messenger";
    if (v.canal.startsWith("comentario-")) continue; // ya salen como comentario de la publicación
    const clave = red === "instagram" && v.nombre?.startsWith("@") ? `ig:${v.nombre.slice(1)}` : `${red}:${v.usuario}`;
    const x = v.prospecto ? estadoDe.get(v.prospecto) : undefined;
    const estado = x ? [x.temperatura, x.estado].filter(Boolean).join(" · ") : null;
    sumar(clave, v.nombre || (red === "whatsapp" ? `+${v.usuario}` : "Sin nombre"), red, { tipo: "mensaje", red, cuando: v.creado }, estado);
  }

  const peso = (p: Persona) => p.acciones.reduce((t, a) => t + (a.tipo === "mensaje" ? 5 : a.tipo === "comentario" ? 3 : 1), 0) + (p.prospecto ? 10 : 0);
  const lista = [...personas.values()].sort((a, b) => peso(b) - peso(a)).slice(0, 100);
  if (tk) avisos.push("Meta no dice quién guardó, compartió o dio «me gusta» en Instagram: esos solo se cuentan.");
  return NextResponse.json({ dias, personas: lista, avisos });
}
