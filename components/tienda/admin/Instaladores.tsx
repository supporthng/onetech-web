"use client";
import { useEffect, useState } from "react";
import type { Descarga, Grupo } from "@/lib/contenido-producto";

type Sistema = { slug: string; nombre: string; logo: string; color: string; grupos: Grupo[]; internos: Descarga[] };

/** Todos los instaladores en un solo lugar: descargar directo (sin el registro de la web), copiar el enlace o enviarlo por WhatsApp. */
export default function Instaladores() {
  const [sistemas, setSistemas] = useState<Sistema[] | null>(null);
  const [error, setError] = useState(false);
  const [filtro, setFiltro] = useState("todos");
  const [copiado, setCopiado] = useState("");

  useEffect(() => {
    fetch("/api/instaladores").then((r) => r.json()).then((d) => setSistemas(d.sistemas)).catch(() => setError(true));
  }, []);

  if (error) return <p className="suave">No se pudieron cargar los instaladores. Recarga la página.</p>;
  if (!sistemas) return <p className="suave">Cargando instaladores…</p>;

  const copiar = async (url: string) => {
    try { await navigator.clipboard.writeText(url); setCopiado(url); setTimeout(() => setCopiado(""), 1800); } catch {}
  };
  const lista = sistemas.filter((s) => filtro === "todos" || s.slug === filtro);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", justifyContent: "space-between" }}>
        <p className="suave" style={{ margin: 0, maxWidth: 620 }}>Descargas directas, sin la ventana de registro de la web. Úsalas en las instalaciones o envíaselas al cliente.</p>
        <div className="seg" role="tablist" aria-label="Sistema">
          {[["todos", "Todos"], ...sistemas.map((s) => [s.slug, s.nombre])].map(([v, n]) => (
            <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{n}</button>
          ))}
        </div>
      </div>

      {lista.map((s) => (
        <section key={s.slug} className="tarjeta" style={{ gap: 14, borderTop: `3px solid ${s.color}` }}>
          <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 10, fontSize: 20 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.logo} alt="" width={32} height={32} style={{ borderRadius: 8 }} />{s.nombre}
          </h2>
          {[...s.grupos, ...(s.internos.length ? [{ titulo: "Solo para el equipo", texto: "No salen en la página pública.", items: s.internos }] : [])].map((g) => (
            <div key={g.titulo} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <b style={{ fontSize: 14, color: "var(--texto-2)" }}>{g.titulo}</b>
              {g.items.map((d) => {
                const enlaces = d.opciones?.length ? d.opciones : d.url ? [{ texto: d.plataforma, url: d.url }] : [];
                return (
                  <div key={d.titulo} className="instalador-fila">
                    <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                      <div style={{ fontWeight: 600 }}>{d.titulo} <small className="suave">· {d.nota ?? d.plataforma}</small></div>
                      <small className="suave">{d.detalle}</small>
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {enlaces.length === 0 && <span className="suave" style={{ fontSize: 14 }}>Próximamente</span>}
                      {enlaces.map((o) => (
                        <span key={o.url} className="instalador-acciones">
                          <a className="btn btn-azul" href={o.url} style={{ minHeight: 36 }}>⬇ {o.texto}</a>
                          <button type="button" className="btn btn-borde" style={{ minHeight: 36 }} onClick={() => copiar(o.url)} aria-label={`Copiar enlace de ${d.titulo} ${o.texto}`}>{copiado === o.url ? "✓" : "Copiar"}</button>
                          <a className="btn btn-borde" style={{ minHeight: 36 }} target="_blank" rel="noreferrer" aria-label={`Enviar ${d.titulo} ${o.texto} por WhatsApp`}
                            href={`https://wa.me/?text=${encodeURIComponent(`Descarga ${d.titulo}${enlaces.length > 1 ? ` (${o.texto})` : ""}: ${o.url}`)}`}>WhatsApp</a>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
