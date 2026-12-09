import { randomUUID } from "crypto";
import { crearCarruselAutonomo } from "@/lib/marketing-carrusel-autonomo";
import { SECRETO, servidor } from "@/lib/marketing";
import { planear, type Perfil } from "@/lib/marketing-plan";
import { filasFestivos } from "@/lib/marketing-festivos";
import { avisarVentas } from "@/lib/agente";
import { actualizarMetricas, mejoresHoras, resultados, type Resultado } from "@/lib/marketing-metricas";

type Pendiente = { campanas?: { palabra: string; sistema: string | null }[]; perfil: Perfil & { piloto_auto: boolean; piloto_feed: number; piloto_historias: number; piloto_reels: number; piloto_enfoque: string; piloto_indicaciones: string }; previas: string[]; hechos: string[]; conectado: boolean };

const SITIO = "https://www.onetechrd.com";
/** Las historias en video de los productos: el agente pone una cada semana, rotando. */
const VIDEOS = [
  ["onetech", "¿Conoces Onetech? (video)"], ["factpos-v2", "¿Conoces FactPOS? (video)"],
  ["prezcio-v2", "¿Conoces Prezcio? (video)"], ["fumipos-v2", "¿Conoces FumiPOS? (video)"],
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
function reporte(res: Resultado[]) {
  if (!res.length) return "";
  const t = res.reduce((a, r) => ({ alcance: a.alcance + (r.m.alcance ?? 0), inter: a.inter + (r.m.reacciones ?? 0) + (r.m.comentarios ?? 0) + (r.m.guardados ?? 0) + (r.m.compartidos ?? 0), clics: a.clics + r.clics }), { alcance: 0, inter: 0, clics: 0 });
  const mejor = res[0];
  return `<h3 style="margin:0 0 6px">📊 Tus últimas 4 semanas</h3><p style="margin:0 0 4px">${res.length} publicaciones · <b>${t.alcance.toLocaleString("es-DO")}</b> de alcance acumulado · <b>${t.inter.toLocaleString("es-DO")}</b> interacciones · <b>${t.clics}</b> clics a WhatsApp</p>
  <p style="margin:0 0 16px">🏆 La mejor: <b>«${escH(mejor.tema)}»</b> (alcance ${mejor.m.alcance ?? 0}, ${mejor.clics} a WhatsApp). Se usará como señal, no como garantía de resultados.</p>${promocionar(res)}<hr>`;
}

/** Orientación conservadora: compara promedios, no confunde falta de datos con bajo rendimiento. */
function estrategia(res: Resultado[]) {
  const medidas = res.filter(r => (r.m?.alcance ?? 0) > 0);
  const productos = ["FactPOS", "FactHome", "FumiPOS", "Prezcio"];
  const grupos = productos.map(nombre => {
    const piezas = res.filter(r => productos.filter(p => r.tema.toLowerCase().includes(p.toLowerCase())).length === 1 && r.tema.toLowerCase().includes(nombre.toLowerCase()));
    const validas = piezas.filter(r => (r.m?.alcance ?? 0) > 0);
    return { nombre, piezas: piezas.length, medidas: validas.length, clics: validas.reduce((a,r)=>a+r.clics,0), alcance: validas.reduce((a,r)=>a+(r.m.alcance??0),0) };
  });
  const formatos = ["feed","historia","reel","carrusel"].map(nombre => {
    const l = medidas.filter(r=>r.formato===nombre);
    return { nombre, n:l.length, alcance:l.reduce((a,r)=>a+(r.m.alcance??0),0), inter:l.reduce((a,r)=>a+(r.m.reacciones??0)+(r.m.comentarios??0)+(r.m.guardados??0)+(r.m.compartidos??0),0) };
  });
  const evidencia = grupos.filter(g=>g.medidas>=3 && g.alcance>=100).sort((a,b)=>b.clics/b.alcance-a.clics/a.alcance);
  const explorar = grupos.filter(g=>g.piezas<2).map(g=>g.nombre);
  const datos = grupos.map(g=>g.nombre+": "+g.piezas+" piezas identificadas por título, "+g.medidas+" medidas"+(g.medidas>=3&&g.alcance>=100?", "+(100*g.clics/g.alcance).toFixed(2)+" clics por 100 de alcance":"; muestra insuficiente")).join("; ");
  const comparacion = formatos.filter(f=>f.n>=3&&f.alcance>=100).map(f=>f.nombre+": "+(100*f.inter/f.alcance).toFixed(2)+" interacciones por 100 de alcance ("+f.n+" piezas)").join("; ");
  const prioridad = evidencia.length>=2 && evidencia[0].clics>0 ? "Explora más ángulos de "+evidencia[0].nombre+" sin abandonar los demás productos." : "No hay evidencia suficiente para declarar un producto ganador.";
  return "Métricas observadas, no ventas atribuidas. "+datos+". "+prioridad+(explorar.length?" Productos con poca presencia identificable: "+explorar.join(", ")+". Considera una pieza de exploración si el enfoque lo permite.":"")+(comparacion?" Formatos comparables: "+comparacion+".":"")+" Respeta las cantidades, el enfoque y las instrucciones del administrador. No aumentes gasto ni frecuencia por estas recomendaciones. Mantén variedad y no repitas titulares.";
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
      const linea = (r: Resultado) => `«${r.tema}» (${r.formato}): alcance ${r.m.alcance ?? 0}, reacciones ${r.m.reacciones ?? 0}, comentarios ${r.m.comentarios ?? 0}, guardados ${r.m.guardados ?? 0}, clics a WhatsApp ${r.clics}`;
      const medidas = res.filter(r => (r.m?.alcance ?? 0) > 0 || r.clics > 0);
      const aprendidoBase = medidas.length >= 6 ? `Mejores: ${medidas.slice(0, 3).map(linea).join("; ")}.\nPeores: ${medidas.slice(-3).map(linea).join("; ")}.` : "";
      const aprendido = [aprendidoBase, estrategia(res)].filter(Boolean).join("\n");
      const carruselesActivos = process.env.MK_CARRUSELES_AUTO === "true" && !!process.env.MK_STORAGE_SERVER_KEY?.trim();
      const { filas, fin } = await planear(p, { desde: semana, cantidad: p.piloto_feed, historias: p.piloto_historias, enfoque: p.piloto_enfoque, indicaciones: p.piloto_indicaciones, previas: n.previas, aprendido, reels: p.piloto_reels, campanas: n.campanas, horas: mejoresHoras(res), sugerirCarruseles: carruselesActivos });
      const fiestas = await filasFestivos(p.id, semana, fin, p.nombre, n.hechos);
      const estado = p.piloto_auto ? "aprobada" : "borrador";
      const todas: Array<Omit<import("@/lib/marketing-plan").Fila,"formato"> & {id:string; formato:string; imagen:string; festivo:string|null; carrusel?:string[]}> = [...filas, ...fiestas].map((f) => {
        const id = randomUUID();
        return { ...f, id, estado, imagen: f.formato === "reel" ? `${SITIO}/api/marketing/reel/${id}.mp4` : `${SITIO}/api/marketing/img/${id}.png`, festivo: (f as { festivo?: string }).festivo ?? null };
      });
      const incidencias: string[] = [];
      if (carruselesActivos) {
        for (const f of todas) {
          if (f.formato !== "feed" || !f.laminas) continue;
          const marcas = ["FactPOS","FactHome","FumiPOS","Prezcio"];
          const contexto = `${f.tema} ${f.texto}`.toLowerCase();
          const coincidencias = marcas.filter(m=>contexto.includes(m.toLowerCase()));
          if (coincidencias.length > 1) continue;
          try {
            const coleccion = await crearCarruselAutonomo(p.id,f.id,coincidencias[0] ?? "Onetech",f.laminas);
            f.formato = "carrusel";
            f.carrusel = coleccion.imagenes;
            f.imagen = coleccion.imagenes[0];
          } catch (error) {
            // An uncertain rollback must never become an automatically approved feed.
            if (error instanceof AggregateError) {
              f.estado = "borrador";
              incidencias.push(`Carrusel «${f.tema}» (${f.id}): requiere conciliación; publicación individual retenida en borrador.`);
            } else {
              incidencias.push(`No se pudo generar el carrusel «${f.tema}»; se conserva como publicación individual.`);
            }
          }
        }
      }
      // Una historia en video por semana, rotando entre Onetech y los productos (miércoles 7:30 p.m.).
      const semanaN = Math.floor(new Date(`${semana}T12:00:00Z`).getTime() / (7 * 86400000));
      const [archivo, tema] = VIDEOS[semanaN % VIDEOS.length];
      todas.push({ id: randomUUID(), negocio_id: p.id, formato: "historia", redes: ["facebook", "instagram"], estado, tema, texto: tema, prompt_imagen: "", festivo: null,
        fecha: new Date(new Date(`${semana}T19:30:00-04:00`).getTime() + 2 * 86400000).toISOString(), imagen: `${SITIO}/materiales/historia-${archivo}.mp4` });
      todas.sort((a, b) => a.fecha.localeCompare(b.fecha));
      const r = await sb.rpc("mk_piloto_guardar", { p_secreto: SECRETO(), p_negocio: p.id, p_semana: semana, p_filas: todas });
      if (r.error) throw new Error(r.error.message);
      hechos.push({ negocio: p.nombre, total: todas.length });
      const lista = todas.map((f) => `<li><b>${fechaCorta(f.fecha)}</b> · ${f.formato === "historia" ? "Historia" : f.formato === "reel" ? "🎬 Reel" : f.formato === "carrusel" ? "Carrusel" : f.festivo ? "🎉 Fecha especial" : "Publicación"} — ${f.tema.replace(/</g, "&lt;")}</li>`).join("");
      await avisarVentas(
        p.piloto_auto ? `🤖 Agente de marketing: ${todas.length} publicaciones programadas` : `🤖 Agente de marketing: ${todas.length} publicaciones esperan tu aprobación`,
        `${reporte(res)}<p><b>Orientación estratégica:</b> ${escH(estrategia(res))}</p><p>Hola 👋 Ya planifiqué la semana del <b>${semana}</b> para <b>${p.nombre}</b>:</p><ul>${lista}</ul>
        <p>${p.piloto_auto ? "Se publicarán solas a su hora. Si quieres cambiar o quitar alguna, entra al portal antes de esa hora." : "Están en borrador: revísalas y apruébalas en el portal para que salgan a su hora."}</p>
        ${incidencias.map(i=>`<p>${escH(i)}</p>`).join("")}
        ${n.conectado ? "" : "<p><b>Ojo:</b> la página de Facebook no está conectada; conéctala en Marketing para que se puedan publicar.</p>"}
        <p><a href="https://portal.onetechrd.com/?pestana=marketing">Abrir Marketing en el portal</a></p>`);
    } catch (e) {
      hechos.push({ negocio: p.nombre, total: 0, error: (e as Error).message });
      await avisarVentas("⚠️ El agente de marketing no pudo planificar la semana", `<p>${p.nombre}: ${(e as Error).message.replace(/</g, "&lt;")}</p><p>Puedes intentarlo desde el portal con «Planificar ahora».</p>`);
    }
  }
  return { semana, hechos };
}
