"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { NOMBRE_AGENTE } from "@/lib/agente-nombre";
import { fecha } from "./comun";

type Fila = {
  id: string; creado: string; nombre: string; negocio: string | null; telefono: string | null; correo: string | null; producto: string | null; interes: string | null;
  demo_fecha: string | null; pagina: string | null; tipo?: string; sistema?: string | null; conversacion: { rol: string; texto: string }[]; estado: string; nota: string | null;
};
const ESTADOS: [string, string, string][] = [["nuevo", "Nuevo", "#8DB8FF"], ["contactado", "Contactado", "#FBBF24"], ["cliente", "Cliente", "#A3E635"], ["descartado", "Descartado", "#9aa6bd"]];
const cuando = (s: string) => new Intl.DateTimeFormat("es-DO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(s));

/** Prospectos y demostraciones que deja el asistente de IA de la web. */
export default function Prospectos() {
  const [lista, setLista] = useState<Fila[] | null>(null);
  const [filtro, setFiltro] = useState("abiertos");
  const [abierto, setAbierto] = useState<string | null>(null);
  const [error, setError] = useState("");
  const cargar = useCallback(async () => {
    const { data, error } = await sb().from("prospectos").select("*").order("creado", { ascending: false }).limit(300);
    if (error) setError(error.message);
    setLista((data ?? []) as Fila[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const cambiar = async (f: Fila, cambios: Partial<Fila>) => { await sb().from("prospectos").update(cambios).eq("id", f.id); cargar(); };

  if (!lista) return <p className="suave">Cargando…</p>;
  const ahora = Date.now();
  const demos = lista.filter((f) => f.demo_fecha && new Date(f.demo_fecha).getTime() > ahora - 3600_000 && f.estado !== "descartado").sort((a, b) => a.demo_fecha!.localeCompare(b.demo_fecha!));
  const ver = lista.filter((f) => filtro === "todos" ? true : filtro === "soporte" ? f.tipo === "soporte" : filtro === "abiertos" ? f.estado === "nuevo" || f.estado === "contactado" : f.estado === filtro);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <p className="suave" style={{ margin: 0 }}>Personas que dejaron sus datos, agendaron una demostración o pidieron soporte a {NOMBRE_AGENTE}, la asistente de IA de la web y de los sistemas.</p>
      {error && <p role="alert" style={{ color: "#FF8A80", margin: 0 }}>{error}</p>}
      {demos.length > 0 && (
        <div className="tarjeta" style={{ gap: 10, borderColor: "var(--azul)" }}>
          <b>📅 Próximas demostraciones</b>
          {demos.map((f) => <span key={f.id}><b>{cuando(f.demo_fecha!)}</b> · {f.nombre}{f.producto ? ` · ${f.producto}` : ""}{f.telefono ? ` · ${f.telefono}` : ""}</span>)}
        </div>
      )}
      <div className="chips" role="group" aria-label="Filtrar">
        {[["abiertos", "Por atender"], ["soporte", "Soporte"], ...ESTADOS.map(([v, n]) => [v, n]), ["todos", "Todos"]].map(([v, n]) => (
          <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{n}</button>
        ))}
      </div>
      {ver.length === 0 && <p className="suave">No hay prospectos aquí todavía.</p>}
      <div className="tabla-admin">
        {ver.map((f) => {
          const e = ESTADOS.find(([v]) => v === f.estado) ?? ESTADOS[0];
          const wa = f.telefono ? `https://api.whatsapp.com/send?phone=${f.telefono}&text=${encodeURIComponent(`Hola ${f.nombre}, le escribe Onessis De Leon de Onetech. Vi que nos consultó por ${f.producto || "nuestros sistemas"} en la web.`)}` : null;
          return (
            <div key={f.id} className="fila-admin" style={{ flexDirection: "column", alignItems: "stretch", cursor: "default", gap: 10 }}>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ flex: "1 1 260px", minWidth: 0 }}>
                  {f.tipo === "soporte" && <span style={{ display: "inline-block", marginRight: 8, padding: "1px 9px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: "#F28C28", color: "#1a0f05" }}>🛟 Soporte{f.sistema ? ` · ${f.sistema}` : ""}</span>}
                  <b>{f.nombre || "Sin nombre"}</b>{f.negocio ? ` · ${f.negocio}` : ""}
                  <small className="suave" style={{ display: "block" }}>{[f.producto, f.telefono, f.correo, fecha(f.creado)].filter(Boolean).join(" · ")}</small>
                  {f.interes && <small style={{ display: "block", marginTop: 4 }}>{f.interes}</small>}
                  {f.demo_fecha && <small style={{ display: "block", marginTop: 4, color: "var(--azul-claro)" }}>📅 Demo: {cuando(f.demo_fecha)}</small>}
                </span>
                <select className="select-admin" value={f.estado} onChange={(ev) => cambiar(f, { estado: ev.target.value })} aria-label="Estado" style={{ borderColor: e[2], color: e[2] }}>
                  {ESTADOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
                </select>
                {wa && <a className="btn btn-borde" target="_blank" rel="noopener" href={wa} onClick={() => f.estado === "nuevo" && cambiar(f, { estado: "contactado" })}>WhatsApp</a>}
                <button className="btn btn-borde" type="button" onClick={() => setAbierto(abierto === f.id ? null : f.id)}>{abierto === f.id ? "Ocultar chat" : "Ver chat"}</button>
              </div>
              {abierto === f.id && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: 12, borderRadius: 12, background: "#0b0f17", maxHeight: 360, overflowY: "auto" }}>
                  {(f.conversacion ?? []).map((m, i) => (
                    <div key={i} style={{ fontSize: 14, whiteSpace: "pre-wrap" }}><b style={{ color: m.rol === "usuario" ? "#fff" : "var(--azul-claro)" }}>{m.rol === "usuario" ? "Cliente" : NOMBRE_AGENTE}:</b> {m.texto}</div>
                  ))}
                  {f.pagina && <small className="suave">Desde la página {f.pagina}</small>}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
