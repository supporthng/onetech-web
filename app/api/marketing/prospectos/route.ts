import { NextResponse } from "next/server";
import { SECRETO, servidor } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";
import { ORIGENES, TEMPERATURAS, type Temperatura } from "@/lib/prospectos";

export const runtime = "nodejs";

type Fila = { id: string; nombre: string; negocio: string | null; telefono: string | null; producto: string | null; interes: string | null; origen: string | null;
  temperatura: Temperatura | null; estado: string; proximo_contacto: string | null; demo_fecha: string | null; creado: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const hora = (s: string) => new Date(s).toLocaleString("es-DO", { timeZone: "America/Santo_Domingo", hour: "numeric", minute: "2-digit" });
const hoyRD = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const diaRD = (s: string) => new Date(new Date(s).getTime() - 4 * 3600_000).toISOString().slice(0, 10);

/** Cada mañana: a quién llamar hoy. Primero las demos del día, luego los calientes, los que toca seguir y los nuevos sin atender. */
export async function POST() {
  const { data, error } = await servidor().rpc("mk_prospectos_hoy", { p_secreto: SECRETO() });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const filas = (data ?? []) as Fila[];
  if (!filas.length) return NextResponse.json({ enviados: 0 });

  const hoy = hoyRD();
  const demos = filas.filter((f) => f.demo_fecha && diaRD(f.demo_fecha) === hoy).sort((a, b) => a.demo_fecha!.localeCompare(b.demo_fecha!));
  const resto = filas.filter((f) => !demos.includes(f));
  const atrasados = resto.filter((f) => f.proximo_contacto && diaRD(f.proximo_contacto) < hoy).length;

  const linea = (f: Fila) => {
    const t = f.temperatura ? `${TEMPERATURAS[f.temperatura].icono} ` : "";
    const wa = f.telefono ? ` · <a href="https://wa.me/${f.telefono}">WhatsApp ${esc(f.telefono)}</a>` : f.origen && f.origen !== "web" ? ` · escríbele por ${esc(ORIGENES[f.origen] ?? f.origen)}` : "";
    const cuando = f.demo_fecha && diaRD(f.demo_fecha) === hoy ? `<b>${hora(f.demo_fecha)}</b> · ` : f.proximo_contacto && diaRD(f.proximo_contacto) < hoy ? "<b>atrasado</b> · " : "";
    return `<li>${cuando}${t}<b>${esc(f.nombre || "Sin nombre")}</b>${f.negocio ? ` · ${esc(f.negocio)}` : ""}${f.producto ? ` · ${esc(f.producto)}` : ""}${wa}
      ${f.interes ? `<br><small>${esc(f.interes.slice(0, 220))}</small>` : ""}</li>`;
  };
  const bloque = (titulo: string, xs: Fila[]) => xs.length ? `<h3 style="margin:18px 0 6px">${titulo}</h3><ul>${xs.map(linea).join("")}</ul>` : "";

  await avisarVentas(`☀️ Hoy: ${filas.length} prospecto${filas.length === 1 ? "" : "s"} por atender${demos.length ? ` · ${demos.length} demo${demos.length === 1 ? "" : "s"}` : ""}`,
    `<p>Buenos días 👋 Soy Valeria. Esto es lo que toca hoy para no dejar enfriar a nadie${atrasados ? ` (${atrasados} ya están atrasados)` : ""}:</p>
    ${bloque("📅 Demostraciones de hoy", demos)}
    ${bloque("🔥 Calientes: llámalos primero", resto.filter((f) => f.temperatura === "caliente"))}
    ${bloque("🌤️ Para dar seguimiento", resto.filter((f) => f.temperatura !== "caliente" && f.estado !== "nuevo"))}
    ${bloque("🆕 Nuevos sin atender", resto.filter((f) => f.temperatura !== "caliente" && f.estado === "nuevo"))}
    <p>Al hablar con cada uno, cámbiale la etapa y la fecha del próximo contacto en el portal; así mañana te digo a quién volver.</p>
    <p><a href="https://portal.onetechrd.com/?pestana=prospectos">Abrir Prospectos en el portal</a></p>`);
  return NextResponse.json({ enviados: filas.length });
}
