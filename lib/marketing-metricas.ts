import { SECRETO, graph, servidor } from "@/lib/marketing";

export type Metricas = { alcance: number; reacciones: number; comentarios: number; guardados: number; compartidos: number };
type Pendiente = { id: string; resultado: { facebook?: string; instagram?: string } | null; formato: string; page_token: string };

async function deFacebook(id: string, tk: string) {
  const m: Partial<Metricas> = {};
  try {
    const r = await graph<{ reactions?: { summary?: { total_count?: number } }; comments?: { summary?: { total_count?: number } }; shares?: { count?: number } }>(id, { fields: "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares", access_token: tk });
    m.reacciones = r.reactions?.summary?.total_count ?? 0; m.comentarios = r.comments?.summary?.total_count ?? 0; m.compartidos = r.shares?.count ?? 0;
  } catch { /* historias o sin permiso */ }
  try {
    const r = await graph<{ data: { name: string; values: { value: number }[] }[] }>(`${id}/insights`, { metric: "post_impressions_unique", access_token: tk });
    m.alcance = r.data[0]?.values?.[0]?.value ?? 0;
  } catch { /* sin read_insights */ }
  return m;
}
async function deInstagram(id: string, tk: string, historia: boolean) {
  const m: Partial<Metricas> = {};
  try {
    const r = await graph<{ data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[] }>(`${id}/insights`, { metric: historia ? "reach,replies,shares" : "reach,likes,comments,saved,shares", access_token: tk });
    const v = (n: string) => { const x = r.data.find((d) => d.name === n); return x?.total_value?.value ?? x?.values?.[0]?.value ?? 0; };
    m.alcance = v("reach"); m.reacciones = v("likes"); m.comentarios = v("comments") + v("replies"); m.guardados = v("saved"); m.compartidos = v("shares");
  } catch { /* sin instagram_manage_insights o historia vencida */ }
  return m;
}
const sumar = (a: Partial<Metricas>, b: Partial<Metricas>): Metricas => ({
  alcance: (a.alcance ?? 0) + (b.alcance ?? 0), reacciones: (a.reacciones ?? 0) + (b.reacciones ?? 0), comentarios: (a.comentarios ?? 0) + (b.comentarios ?? 0),
  guardados: (a.guardados ?? 0) + (b.guardados ?? 0), compartidos: (a.compartidos ?? 0) + (b.compartidos ?? 0),
});

/** Lee de Meta el alcance y la interacción de lo publicado (una vez al día por publicación). */
export async function actualizarMetricas(negocio?: string) {
  const { data, error } = await servidor().rpc("mk_metricas_pendientes", { p_secreto: SECRETO(), p_negocio: negocio ?? null });
  if (error) throw new Error(error.message);
  let n = 0;
  for (const p of (data ?? []) as Pendiente[]) {
    const fb = p.resultado?.facebook ? await deFacebook(p.resultado.facebook, p.page_token) : {};
    const ig = p.resultado?.instagram ? await deInstagram(p.resultado.instagram, p.page_token, p.formato === "historia") : {};
    await servidor().rpc("mk_metricas_guardar", { p_secreto: SECRETO(), p_id: p.id, p_metricas: sumar(fb, ig) });
    n++;
  }
  return n;
}

export type Resultado = { tema: string; formato: string; fecha: string; clics: number; m: Partial<Metricas>; fb?: string | null; gancho?: string | null;
  /** Prospectos que llegaron comentando esta publicación. */
  prospectos?: number };
/** Puntaje: lo que más vale es un cliente potencial, luego que escriban por WhatsApp, luego que interactúen, luego que lo vean. */
export const puntaje = (r: Resultado) => (r.m.alcance ?? 0) + 5 * ((r.m.reacciones ?? 0) + (r.m.comentarios ?? 0) * 2 + (r.m.guardados ?? 0) * 3 + (r.m.compartidos ?? 0) * 3) + 40 * r.clics + 150 * (r.prospectos ?? 0);

export async function resultados(negocio: string): Promise<Resultado[]> {
  const { data } = await servidor().rpc("mk_resultados", { p_secreto: SECRETO(), p_negocio: negocio });
  return ((data ?? []) as Resultado[]).sort((a, b) => puntaje(b) - puntaje(a));
}

/** Las franjas de 2 horas en que mejor le va al público (hora de RD), con al menos 8 publicaciones medidas. */
export function mejoresHoras(res: Resultado[]): string {
  const medidas = res.filter((r) => r.m && (r.m.alcance ?? 0) > 0 && r.formato !== "historia");
  if (medidas.length < 8) return "";
  const grupos = new Map<number, number[]>();
  for (const r of medidas) {
    const h = (new Date(r.fecha).getUTCHours() + 20) % 24; // UTC-4
    const f = Math.floor(h / 2) * 2;
    grupos.set(f, [...(grupos.get(f) ?? []), puntaje(r)]);
  }
  const prom = [...grupos].filter(([, v]) => v.length >= 2).map(([f, v]) => ({ f, p: v.reduce((a, b) => a + b, 0) / v.length })).sort((a, b) => b.p - a.p);
  if (prom.length < 2) return "";
  const hh = (n: number) => `${String(n % 24).padStart(2, "0")}:00`;
  return prom.slice(0, 2).map((x) => `${hh(x.f)}–${hh(x.f + 2)}`).join(" y ");
}
