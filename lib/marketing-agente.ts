import { ORIGENES } from "@/lib/prospectos";
import { laminasDe } from "@/lib/imagen-carrusel";
import { revisarPlan } from "@/lib/marketing-revision";

import { randomUUID } from "crypto";
import { SECRETO, servidor } from "@/lib/marketing";
import { planear, type Perfil } from "@/lib/marketing-plan";
import { filasFestivos } from "@/lib/marketing-festivos";
import { avisarVentas } from "@/lib/agente";
import { actualizarMetricas, mejoresHoras, puntaje, resultados, type Resultado } from "@/lib/marketing-metricas";
import { noticiaDeLaSemana } from "@/lib/marketing-noticias";
import type { Testimonio } from "@/lib/marketing-plan";

/** Del feed de la semana, cuántos van en carrusel (el formato principal): 4 de 7; el resto, una sola imagen. */
const carruselesDe = (feed: number) => Math.round((feed * 4) / 7);

type Pendiente = { campanas?: { palabra: string; sistema: string | null }[]; perfil: Perfil & { piloto_auto: boolean; piloto_feed: number; piloto_historias: number; piloto_reels: number; piloto_enfoque: string; piloto_indicaciones: string }; previas: string[]; hechos: string[]; conectado: boolean };

const SITIO = "https://www.onetechrd.com";
/** Las historias en video de los productos: el agente pone una cada semana, rotando. */
const VIDEOS = [
  ["onetech", "¿Conoces Onetech? (video)"], ["factpos-v2", "¿Conoces FactPOS? (video)"],
  ["prezcio-v2", "¿Conoces Prezcio? (video)"], ["factservi", "¿Conoces FactServi? (video)"],
] as const;

/** El lunes de la semana que toca planificar, en hora dominicana. */
export function proximoLunes(ahora = new Date()) {
  const local = new Date(ahora.getTime() - 4 * 3600000);
  const dow = local.getUTCDay(); // 0 domingo
  const faltan = ((8 - dow) % 7) || 7;
  return new Date(local.getTime() + faltan * 86400000).toISOString().slice(0, 10);
}
const fechaCorta = (iso: string) => new Date(iso).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const escH = (t: string) => t.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
/** La publicación de feed que más vale la pena promocionar: buena interacción o clics, y publicada en Facebook. */
function promocionar(res: Resultado[]) {
  const p = res.find((r) => r.fb && r.formato !== "historia" && ((r.m.reacciones ?? 0) + (r.m.comentarios ?? 0) + (r.m.guardados ?? 0) + (r.m.compartidos ?? 0) >= 5 || r.clics >= 2));
  if (!p) return "";
  const enlace = `https://www.facebook.com/${p.fb}`;
  return `<p style="margin:0 0 16px;padding:12px;border-radius:10px;background:#eef4ff">💡 <b>Te recomiendo promocionar «${escH(p.tema)}».</b> Ya demostró que interesa: con US$2–3 al día por 5 días, dirigido a dueños de negocios en Santo Domingo y Santiago, llega a muchas más personas. <a href="${enlace}">Abrir la publicación</a> y toca «Promocionar publicación».</p>`;
}

/** Reporte corto de las últimas 4 semanas para el correo. */
type ResumenProspectos = { total: number; semana: number; calientes: number; demos: number; clientes: number; por_origen: Record<string, number>;
  por_producto: Record<string, number>; por_campana: Record<string, number>; por_publicacion: { tema: string; prospectos: number }[]; motivos_perdida: string[] };

/** Lo que aprende de la captación: qué canales, campañas y publicaciones trajeron prospectos (no solo «me gusta»). */
function aprendidoProspectos(p: ResumenProspectos | null) {
  if (!p || !p.total) return "";
  const lista = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${ORIGENES[k] ?? k} ${n}`).join(", ");
  return `PROSPECTOS DE LAS ÚLTIMAS 4 SEMANAS (lo que más importa: personas que pidieron información): ${p.total} en total, ${p.calientes} calientes, ${p.demos} llegaron a demostración, ${p.clientes} clientes.
Por canal: ${lista(p.por_origen)}. Por producto: ${lista(p.por_producto)}.${Object.keys(p.por_campana).length ? ` Campañas «Comenta»: ${lista(p.por_campana)}.` : ""}${p.por_publicacion.length ? `\nPublicaciones que trajeron prospectos: ${p.por_publicacion.map((x) => `«${x.tema}» (${x.prospectos})`).join("; ")}. Haz más de ese estilo.` : ""}${p.motivos_perdida.length ? `\nPor qué se perdieron algunos: ${p.motivos_perdida.join("; ")}. Responde a esas dudas en el contenido.` : ""}`;
}

function reporteProspectos(p: ResumenProspectos | null) {
  if (!p || !p.total) return "";
  const canales = Object.entries(p.por_origen).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${ORIGENES[k] ?? k} ${n}`).join(" · ");
  return `<h3 style="margin:0 0 6px">🎯 Clientes potenciales</h3><p style="margin:0 0 4px"><b>${p.semana}</b> esta semana · <b>${p.total}</b> en 4 semanas · 🔥 ${p.calientes} calientes · 📅 ${p.demos} demos · ✅ ${p.clientes} clientes</p>
  <p style="margin:0 0 16px">Por dónde llegaron: ${canales}${p.por_publicacion[0] ? `<br>La publicación que más trajo: <b>«${escH(p.por_publicacion[0].tema)}»</b> (${p.por_publicacion[0].prospectos})` : ""}</p><hr>`;
}

function reporte(res: Resultado[]) {
  if (!res.length) return "";
  const t = res.reduce((a, r) => ({ alcance: a.alcance + (r.m.alcance ?? 0), inter: a.inter + (r.m.reacciones ?? 0) + (r.m.comentarios ?? 0) + (r.m.guardados ?? 0) + (r.m.compartidos ?? 0), clics: a.clics + r.clics }), { alcance: 0, inter: 0, clics: 0 });
  const mejor = res[0];
  return `<h3 style="margin:0 0 6px">📊 Tus últimas 4 semanas</h3><p style="margin:0 0 4px">${res.length} publicaciones · <b>${t.alcance.toLocaleString("es-DO")}</b> personas alcanzadas · <b>${t.inter.toLocaleString("es-DO")}</b> interacciones · <b>${t.clics}</b> clics a WhatsApp</p>
  <p style="margin:0 0 16px">🏆 La mejor: <b>«${escH(mejor.tema)}»</b> (alcance ${mejor.m.alcance ?? 0}, ${mejor.clics} a WhatsApp). Esta semana hago más de lo que funcionó.</p>${promocionar(res)}<hr>`;
}

/** El agente de marketing: planifica la semana, escribe, pone imagen, programa y avisa. */
export async function correrAgente(forzar?: string) {
  const sb = servidor(), semana = proximoLunes();
  const { data, error } = await sb.rpc("mk_piloto_pendientes", { p_secreto: SECRETO(), p_semana: semana, p_forzar: forzar ?? null });
  if (error) throw new Error(error.message);
  const hechos: { negocio: string; total: number; error?: string }[] = [];
  for (const n of (data ?? []) as Pendiente[]) {
    const p = n.perfil;
    try {
      // Primero aprende: métricas al día y lo que mejor y peor funcionó en las últimas 4 semanas.
      await actualizarMetricas(p.id).catch(() => 0);
      const res = await resultados(p.id).catch(() => [] as Resultado[]);
      const linea = (r: Resultado) => `«${r.tema}» (${r.formato}): alcance ${r.m.alcance ?? 0}, reacciones ${r.m.reacciones ?? 0}, comentarios ${r.m.comentarios ?? 0}, guardados ${r.m.guardados ?? 0}, clics a WhatsApp ${r.clics}${r.prospectos ? `, prospectos ${r.prospectos}` : ""}`;
      const aprendido = res.length >= 4 ? `Mejores: ${res.slice(0, 3).map(linea).join("; ")}.\nPeores: ${res.slice(-3).map(linea).join("; ")}.` : "";
      // A/B de ganchos: puntaje promedio por estilo (solo estilos con 2 o más publicaciones medidas).
      const porGancho = new Map<string, number[]>();
      for (const r of res) if (r.gancho && r.formato !== "historia") porGancho.set(r.gancho, [...(porGancho.get(r.gancho) ?? []), puntaje(r)]);
      const ganchos = [...porGancho].filter(([, v]) => v.length >= 2).map(([g, v]) => ({ g, p: v.reduce((a, b) => a + b, 0) / v.length, n: v.length }))
        .sort((a, b) => b.p - a.p).map((x) => `${x.g} (${Math.round(x.p)} pts, ${x.n} publicaciones)`).join(", ");
      // Una noticia de actualidad y un testimonio real aprobado, si los hay.
      const resumenP = await sb.rpc("mk_prospectos_resumen", { p_secreto: SECRETO() }).then(({ data }) => (data as ResumenProspectos | null) ?? null, () => null);
      const deProspectos = aprendidoProspectos(resumenP);
      const [noticias, testimonio] = await Promise.all([
        noticiaDeLaSemana(),
        sb.rpc("mk_testimonio_siguiente", { p_secreto: SECRETO() }).then(({ data }) => (data as Testimonio | null) ?? null, () => null),
      ]);
      const { filas, fin } = await planear(p, { desde: semana, cantidad: p.piloto_feed, historias: p.piloto_historias, enfoque: p.piloto_enfoque, indicaciones: p.piloto_indicaciones, previas: n.previas, aprendido: [aprendido, deProspectos].filter(Boolean).join("\n"), reels: p.piloto_reels, carruseles: carruselesDe(p.piloto_feed), campanas: n.campanas, horas: mejoresHoras(res), ganchos, noticias, testimonio });
      const fiestas = await filasFestivos(p.id, semana, fin, p.nombre, n.hechos);
      const estado = p.piloto_auto ? "aprobada" : "borrador";
      const todas = [...filas, ...fiestas].map((f) => {
        const id = randomUUID();
        return { ...f, id, estado, imagen: f.formato === "reel" ? `${SITIO}/api/marketing/reel/${id}.mp4`
          : `${SITIO}/api/marketing/img/${id}.png${(() => { const l = laminasDe((f as { guion?: unknown }).guion); return l ? `?carrusel=${l.length}` : ""; })()}`, festivo: (f as { festivo?: string }).festivo ?? null };
      });
      // Una historia en video por semana, rotando entre Onetech y los productos (miércoles 7:30 p.m.).
      const semanaN = Math.floor(new Date(`${semana}T12:00:00Z`).getTime() / (7 * 86400000));
      const [archivo, tema] = VIDEOS[semanaN % VIDEOS.length];
      todas.push({ id: randomUUID(), negocio_id: p.id, formato: "historia", redes: ["facebook", "instagram"], estado, tema, texto: tema, prompt_imagen: "", festivo: null,
        fecha: new Date(new Date(`${semana}T19:30:00-04:00`).getTime() + 2 * 86400000).toISOString(), imagen: `${SITIO}/materiales/historia-${archivo}.mp4` });
      todas.sort((a, b) => a.fecha.localeCompare(b.fecha));
      // Revisión antes de guardar: arregla lo que puede y deja en borrador lo dudoso.
      const { notas } = revisarPlan(todas);
      const r = await sb.rpc("mk_piloto_guardar", { p_secreto: SECRETO(), p_negocio: p.id, p_semana: semana, p_filas: todas });
      if (r.error) throw new Error(r.error.message);
      hechos.push({ negocio: p.nombre, total: todas.length });
      const lista = todas.map((f) => `<li><b>${fechaCorta(f.fecha)}</b> · ${f.formato === "historia" ? "Historia" : f.formato === "reel" ? "🎬 Reel" : f.festivo ? "🎉 Fecha especial" : "Publicación"} — ${f.tema.replace(/</g, "&lt;")}</li>`).join("");
      await avisarVentas(
        p.piloto_auto ? `Valeria: tu semana en redes · ${todas.length} publicaciones programadas` : `Valeria: tu semana en redes · ${todas.length} publicaciones esperan tu aprobación`,
        `${reporteProspectos(resumenP)}${reporte(res)}${notas.length ? `<h3 style="margin:0 0 6px">🔎 Revisé el plan</h3><ul>${notas.map((x) => `<li>${x.replace(/</g, "&lt;")}</li>`).join("")}</ul><hr>` : ""}<p>Hola 👋 Soy Valeria. Ya planifiqué la semana del <b>${semana}</b> para <b>${p.nombre}</b>:</p><ul>${lista}</ul>
        <p>${p.piloto_auto ? "Se publicarán solas a su hora. Si quieres cambiar o quitar alguna, entra al portal antes de esa hora." : "Están en borrador: revísalas y apruébalas en el portal para que salgan a su hora."}</p>
        ${n.conectado ? "" : "<p><b>Ojo:</b> la página de Facebook no está conectada; conéctala en Marketing para que se puedan publicar.</p>"}
        <p><a href="https://portal.onetechrd.com/?pestana=marketing">Abrir Marketing en el portal</a></p>`);
    } catch (e) {
      hechos.push({ negocio: p.nombre, total: 0, error: (e as Error).message });
      await avisarVentas("⚠️ Valeria no pudo planificar la semana", `<p>${p.nombre}: ${(e as Error).message.replace(/</g, "&lt;")}</p><p>Puedes intentarlo desde el portal con «Planificar ahora».</p>`);
    }
  }
  return { semana, hechos };
}
