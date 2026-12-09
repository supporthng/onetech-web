"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";
import { ABIERTOS, ETAPAS_PROSPECTO as ESTADOS, ORIGENES, TEMPERATURAS, type Temperatura } from "@/lib/prospectos";
import { fecha } from "./comun";

type Fila = {
  id: string; creado: string; nombre: string; negocio: string | null; telefono: string | null; correo: string | null; producto: string | null; interes: string | null;
  demo_fecha: string | null; pagina: string | null; tipo?: string; sistema?: string | null; conversacion: { rol: string; texto: string }[]; estado: string; nota: string | null;
  origen: string | null; temperatura: Temperatura | null; proximo_contacto: string | null; motivo: string | null; campana: string | null;
};
const cuando = (s: string) => new Intl.DateTimeFormat("es-DO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santo_Domingo" }).format(new Date(s));
/** AAAA-MM-DD en hora de RD (UTC−4). */
const diaRD = (s: string | number) => new Date(new Date(s).getTime() - 4 * 3600_000).toISOString().slice(0, 10);
const chip = (texto: string, fondo: string, color = "#0b0f17") => (
  <span style={{ display: "inline-block", marginRight: 6, padding: "1px 9px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: fondo, color }}>{texto}</span>
);
const FONDO_TEMP: Record<Temperatura, string> = { caliente: "#FF8A65", tibio: "#FCD34D", frio: "#93C5FD" };

/** Prospectos: lo que capta Valeria en la web, las redes y WhatsApp, con su embudo y a quién contactar hoy. */
export default function Prospectos() {
  const [lista, setLista] = useState<Fila[] | null>(null);
  const [filtro, setFiltro] = useState("hoy");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    const { data, error } = await sb().from("prospectos").select("*").order("creado", { ascending: false }).limit(500);
    if (error) setError(error.message);
    setLista((data ?? []) as Fila[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cambiar = async (f: Fila, cambios: Partial<Fila>) => {
    setLista((l) => l?.map((x) => (x.id === f.id ? { ...x, ...cambios } : x)) ?? l);
    const { error } = await sb().from("prospectos").update({ ...cambios, actualizado: new Date().toISOString() }).eq("id", f.id);
    if (error) { setError(error.message); cargar(); }
  };

  if (!lista) return <p className="suave">Cargando…</p>;
  const hoy = diaRD(Date.now());
  const ventas = lista.filter((f) => f.tipo !== "soporte");
  const paraHoy = (f: Fila) => f.tipo !== "soporte" && ABIERTOS.includes(f.estado)
    && ((f.proximo_contacto && diaRD(f.proximo_contacto) <= hoy) || (f.demo_fecha && diaRD(f.demo_fecha) === hoy) || (!f.proximo_contacto && f.estado === "nuevo"));
  const demos = lista.filter((f) => f.demo_fecha && new Date(f.demo_fecha).getTime() > Date.now() - 3600_000 && f.estado !== "descartado").sort((a, b) => a.demo_fecha!.localeCompare(b.demo_fecha!));
  const ver = lista.filter((f) => filtro === "todos" ? true : filtro === "hoy" ? paraHoy(f) : filtro === "soporte" ? f.tipo === "soporte"
    : filtro === "calientes" ? f.temperatura === "caliente" && ABIERTOS.includes(f.estado) && f.tipo !== "soporte"
    : filtro === "abiertos" ? ABIERTOS.includes(f.estado) : f.estado === filtro);
  if (filtro === "hoy") ver.sort((a, b) => (a.temperatura === "caliente" ? 0 : 1) - (b.temperatura === "caliente" ? 0 : 1) || (a.proximo_contacto ?? "").localeCompare(b.proximo_contacto ?? ""));

  // Embudo de los últimos 30 días: cuántos entraron, por dónde, y hasta dónde llegaron.
  const desde = Date.now() - 30 * 86400_000;
  const mes = ventas.filter((f) => new Date(f.creado).getTime() >= desde);
  const llego = (e: string) => mes.filter((f) => ESTADOS.findIndex(([v]) => v === f.estado) >= ESTADOS.findIndex(([v]) => v === e) && f.estado !== "descartado").length
    + (e === "nuevo" ? mes.filter((f) => f.estado === "descartado").length : 0);
  const porOrigen = Object.entries(mes.reduce<Record<string, number>>((a, f) => { const o = f.origen ?? "web"; a[o] = (a[o] ?? 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <p className="suave" style={{ margin: 0 }}>Personas que {NOMBRE_AGENTE} captó en la web, las redes y WhatsApp. Ella las califica (🔥 caliente, 🌤️ tibio, ❄️ frío), agenda cuándo volver a contactarlas y cada mañana te envía por correo a quién llamar.</p>
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}

      <div className="tarjeta" style={{ gap: 12 }}>
        <b>Embudo de los últimos 30 días</b>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {ESTADOS.filter(([v]) => v !== "descartado").map(([v, n, c]) => (
            <div key={v} style={{ flex: "1 1 90px", padding: "8px 10px", borderRadius: 10, border: `1px solid ${c}` }}>
              <div style={{ fontSize: 22, fontWeight: 800, color: c }}>{llego(v)}</div><small className="suave">{v === "nuevo" ? "Entraron" : `Llegaron a ${n.toLowerCase()}`}</small>
            </div>
          ))}
          <div style={{ flex: "1 1 90px", padding: "8px 10px", borderRadius: 10, border: "1px solid #FF8A65" }}>
            <div style={{ fontSize: 22, fontWeight: 800, color: "#FF8A65" }}>{mes.filter((f) => f.temperatura === "caliente").length}</div><small className="suave">Calientes</small>
          </div>
        </div>
        {porOrigen.length > 0 && <small className="suave">Por dónde llegaron: {porOrigen.map(([o, n]) => `${ORIGENES[o] ?? o} ${n}`).join(" · ")}</small>}
      </div>

      {demos.length > 0 && (
        <div className="tarjeta" style={{ gap: 10, borderColor: "var(--azul)" }}>
          <b>📅 Próximas demostraciones</b>
          {demos.map((f) => <span key={f.id}><b>{cuando(f.demo_fecha!)}</b> · {f.nombre}{f.producto ? ` · ${f.producto}` : ""}{f.telefono ? ` · ${f.telefono}` : ""}</span>)}
        </div>
      )}
      <div className="chips" role="group" aria-label="Filtrar">
        {[["hoy", `Para hoy (${lista.filter(paraHoy).length})`], ["calientes", "🔥 Calientes"], ["abiertos", "Abiertos"], ...ESTADOS.map(([v, n]) => [v, n]), ["soporte", "Soporte"], ["todos", "Todos"]].map(([v, n]) => (
          <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{n}</button>
        ))}
      </div>
      {ver.length === 0 && <p className="suave">{filtro === "hoy" ? "Nadie pendiente para hoy. 🎉" : "No hay prospectos aquí todavía."}</p>}
      <div className="tabla-admin">
        {ver.map((f) => {
          const e = ESTADOS.find(([v]) => v === f.estado) ?? ESTADOS[0];
          const wa = f.telefono ? `https://api.whatsapp.com/send?phone=${f.telefono}&text=${encodeURIComponent(`Hola ${f.nombre}, le escribe Onessis De Leon de Onetech. Vi que nos consultó por ${f.producto || "nuestros sistemas"}.`)}` : null;
          const atrasado = f.proximo_contacto && ABIERTOS.includes(f.estado) && diaRD(f.proximo_contacto) < hoy;
          return (
            <div key={f.id} className="fila-admin" style={{ flexDirection: "column", alignItems: "stretch", cursor: "default", gap: 10 }}>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ flex: "1 1 260px", minWidth: 0 }}>
                  {f.tipo === "soporte" && chip(`🛟 Soporte${f.sistema ? ` · ${f.sistema}` : ""}`, "#F28C28")}
                  {f.temperatura && chip(`${TEMPERATURAS[f.temperatura].icono} ${TEMPERATURAS[f.temperatura].nombre}`, FONDO_TEMP[f.temperatura])}
                  {f.origen && chip(ORIGENES[f.origen] ?? f.origen, "#1f2a3d", "#cfe0ff")}
                  {f.campana && chip(`Campaña ${f.campana}`, "#1f2a3d", "#cfe0ff")}
                  <b>{f.nombre || "Sin nombre"}</b>{f.negocio ? ` · ${f.negocio}` : ""}
                  <small className="suave" style={{ display: "block" }}>{[f.producto, f.telefono, f.correo, fecha(f.creado)].filter(Boolean).join(" · ")}</small>
                  {f.interes && <small style={{ display: "block", marginTop: 4 }}>{f.interes}</small>}
                  {f.demo_fecha && <small style={{ display: "block", marginTop: 4, color: "var(--azul-claro)" }}>📅 Demo: {cuando(f.demo_fecha)}</small>}
                  {f.estado === "descartado" && f.motivo && <small className="suave" style={{ display: "block", marginTop: 4 }}>Se perdió: {f.motivo}</small>}
                </span>
                <select className="select-admin" value={f.estado} onChange={(ev) => cambiar(f, { estado: ev.target.value })} aria-label="Etapa" style={{ borderColor: e[2], color: e[2] }}>
                  {ESTADOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
                {f.tipo !== "soporte" && (
                  <select className="select-admin" value={f.temperatura ?? ""} onChange={(ev) => cambiar(f, { temperatura: (ev.target.value || null) as Temperatura | null })} aria-label="Temperatura">
                    <option value="">Sin calificar</option>
                    {(Object.keys(TEMPERATURAS) as Temperatura[]).map((t) => <option key={t} value={t}>{TEMPERATURAS[t].icono} {TEMPERATURAS[t].nombre}</option>)}
                  </select>
                )}
                {wa && <a className="btn btn-borde" target="_blank" rel="noopener" href={wa} onClick={() => f.estado === "nuevo" && cambiar(f, { estado: "contactado" })}>WhatsApp</a>}
                <button className="btn btn-borde" type="button" onClick={() => setAbierto(abierto === f.id ? null : f.id)}>{abierto === f.id ? "Ocultar" : "Detalle"}</button>
              </div>
              {f.tipo !== "soporte" && ABIERTOS.includes(f.estado) && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>
                  <span style={{ color: atrasado ? "#FF8A80" : undefined }}>{atrasado ? "⚠️ Contacto atrasado:" : "Próximo contacto:"}</span>
                  <input type="date" value={f.proximo_contacto ? diaRD(f.proximo_contacto) : ""}
                    onChange={(ev) => cambiar(f, { proximo_contacto: ev.target.value ? new Date(`${ev.target.value}T10:00:00-04:00`).toISOString() : null })} />
                </label>
              )}
              {f.estado === "descartado" && f.tipo !== "soporte" && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 14 }}>Por qué se perdió:
                  <input defaultValue={f.motivo ?? ""} placeholder="Precio, ya tiene sistema, no respondió…" style={{ flex: "1 1 220px" }}
                    onBlur={(ev) => ev.target.value !== (f.motivo ?? "") && cambiar(f, { motivo: ev.target.value || null })} />
                </label>
              )}
              {abierto === f.id && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 12, background: "#0b0f17", maxHeight: 360, overflowY: "auto" }}>
                  <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>Nota interna
                    <textarea rows={2} defaultValue={f.nota ?? ""} onBlur={(ev) => ev.target.value !== (f.nota ?? "") && cambiar(f, { nota: ev.target.value || null })} />
                  </label>
                  {(f.conversacion ?? []).map((m, i) => (
                    <div key={i} style={{ fontSize: 14, whiteSpace: "pre-wrap" }}><b style={{ color: m.rol === "usuario" ? "#fff" : "var(--azul-claro)" }}>{m.rol === "usuario" ? "Cliente" : NOMBRE_AGENTE}:</b> {m.texto}</div>
                  ))}
                  {f.pagina && <small className="suave">Desde {f.pagina}</small>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
