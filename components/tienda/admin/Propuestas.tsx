"use client";

import { useCallback, useEffect, useState } from "react";
import { sb } from "@/lib/sesion";
import { SISTEMAS, CONTACTO_NOMBRE, completar, sistema, type SistemaId } from "@/lib/propuestas";
import { fecha } from "./comun";

type Fila = {
  id: string; codigo: string; sistema: SistemaId; nombre: string; telefono: string | null; nota: string | null; mensaje: string | null;
  creada_en: string; enviada_en: string | null; visitas: number; videos: number; presentaciones: number; contactos: number;
  ultima_visita: string | null; ultimo_contacto: string | null;
};

/** Los enlaces de la propuesta van al dominio público, aunque el panel se abra en portal.onetechrd.com. */
const sitio = () => process.env.NEXT_PUBLIC_VERCEL_ENV === "production" ? "https://www.onetechrd.com" : window.location.origin;
const plantilla = (id: SistemaId) => sistema(id)!.plantilla.replaceAll("{contacto}", CONTACTO_NOMBRE);
const telefono = (t: string) => { const d = t.replace(/\D/g, ""); return d.length === 10 ? "1" + d : d; };
const whatsapp = (tel: string | null, texto: string) =>
  // api.whatsapp.com y no wa.me: el redireccionamiento de wa.me daña los emojis.
  `https://api.whatsapp.com/send?${tel ? `phone=${tel}&` : ""}text=${encodeURIComponent(texto)}`;
function hace(s: string) {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000);
  if (m < 1) return "ahora"; if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `hace ${h} h`;
  return fecha(s);
}
const estado = (f: Fila): [string, string] => f.contactos > 0 ? ["Pidió información", "#A3E635"] : f.visitas > 0 ? ["La vio", "#FBBF24"] : ["Enviada", "#8DB8FF"];

export default function Propuestas() {
  const [sis, setSis] = useState<SistemaId>("factpos");
  const [nombre, setNombre] = useState("");
  const [tel, setTel] = useState("");
  const [nota, setNota] = useState("");
  const [texto, setTexto] = useState(plantilla("factpos"));
  const [trabajando, setTrabajando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [ultimo, setUltimo] = useState<string | null>(null);
  const [lista, setLista] = useState<Fila[] | null>(null);
  const [filtro, setFiltro] = useState<SistemaId | "todos">("todos");

  const cargar = useCallback(async () => {
    const { data, error } = await sb().from("propuestas").select("*").order("creada_en", { ascending: false }).limit(200);
    if (error) setAviso(error.message);
    setLista((data ?? []) as Fila[]);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  function elegir(id: SistemaId) { setSis(id); setTexto(plantilla(id)); setUltimo(null); }

  async function enviar() {
    setTrabajando(true); setAviso("");
    // La ventana se abre ya (al tocar), para que el navegador no la bloquee; luego se le pone la dirección.
    const ventana = window.open("about:blank", "_blank");
    const t = telefono(tel);
    const { data, error } = await sb().from("propuestas").insert({ sistema: sis, nombre: nombre.trim(), telefono: t || null, nota: nota.trim() || null }).select("id, codigo").single();
    if (error || !data) { ventana?.close(); setAviso(error?.message ?? "No se pudo crear la propuesta."); setTrabajando(false); return; }
    const mensaje = completar(texto, { nombre, codigo: data.codigo, sitio: sitio() });
    await sb().from("propuestas").update({ mensaje, enviada_en: new Date().toISOString() }).eq("id", data.id);
    const url = whatsapp(t || null, mensaje);
    if (ventana) ventana.location.href = url; else window.location.href = url;
    setUltimo(mensaje);
    setAviso(t ? `Se abrió WhatsApp con la propuesta${nombre.trim() ? ` para ${nombre.trim()}` : ""}. Pulse «Enviar» allí.` : "Se abrió WhatsApp: elija el contacto o el grupo y pulse «Enviar».");
    setNombre(""); setTel(""); setNota("");
    setTrabajando(false); cargar();
  }

  async function quitar(f: Fila) {
    if (!confirm(`¿Quitar la propuesta de ${f.nombre || "este contacto"}?`)) return;
    await sb().from("propuestas").delete().eq("id", f.id); cargar();
  }

  const ver = (lista ?? []).filter((f) => filtro === "todos" || f.sistema === filtro);
  const cuenta = { enviadas: ver.length, vieron: ver.filter((f) => f.visitas > 0).length, pidieron: ver.filter((f) => f.contactos > 0).length };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div className="tarjeta" style={{ gap: 14 }}>
        <b style={{ fontSize: 18 }}>Nueva propuesta</b>
        <div className="chips" role="group" aria-label="Sistema">
          {SISTEMAS.map((s) => <button key={s.id} type="button" aria-pressed={sis === s.id} onClick={() => elegir(s.id)}>{s.nombre}</button>)}
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <label className="campo-form">Nombre o negocio <span className="suave">(opcional)</span><input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Colmado La Esquina" /></label>
          <label className="campo-form">WhatsApp <span className="suave">(opcional: sin número, usted elige el contacto)</span><input inputMode="tel" value={tel} onChange={(e) => setTel(e.target.value)} placeholder="809 555 1234" /></label>
          <label className="campo-form">Nota interna <span className="suave">(opcional)</span><input value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Lo conocí en la feria" /></label>
        </div>
        <label className="campo-form">Mensaje <span className="suave">({"{nombre}"} y los enlaces del video, la presentación y «Solicite información» se completan solos)</span>
          <textarea rows={14} value={texto} onChange={(e) => setTexto(e.target.value)} /></label>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <button className="btn" style={{ background: "#25D366", color: "#062b16" }} disabled={trabajando || texto.trim().length < 10} onClick={enviar}>
            {trabajando ? "Preparando…" : "Enviar por WhatsApp"}</button>
          {texto !== plantilla(sis) && <button className="btn btn-borde" type="button" onClick={() => setTexto(plantilla(sis))}>Restaurar mensaje</button>}
          {ultimo && <button className="btn btn-borde" type="button" onClick={async () => { try { await navigator.clipboard.writeText(ultimo); setAviso("Mensaje copiado."); } catch { /* sin portapapeles */ } }}>Copiar el último mensaje</button>}
        </div>
        {aviso && <p role="status" style={{ margin: 0 }}>{aviso}</p>}
      </div>

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <b style={{ fontSize: 18, marginRight: 8 }}>Propuestas enviadas</b>
        <div className="chips" role="group" aria-label="Filtrar por sistema">
          <button type="button" aria-pressed={filtro === "todos"} onClick={() => setFiltro("todos")}>Todas</button>
          {SISTEMAS.map((s) => <button key={s.id} type="button" aria-pressed={filtro === s.id} onClick={() => setFiltro(s.id)}>{s.nombre}</button>)}
        </div>
        <span className="suave">{cuenta.enviadas} enviada(s) · {cuenta.vieron} la vieron · {cuenta.pidieron} pidieron información</span>
      </div>
      {!lista && <p className="suave">Cargando…</p>}
      {lista && ver.length === 0 && <p className="suave">Todavía no hay propuestas{filtro !== "todos" ? ` de ${sistema(filtro)!.nombre}` : ""}.</p>}
      <div className="tabla-admin">
        {ver.map((f) => {
          const s = sistema(f.sistema)!; const [t, c] = estado(f); const web = f.visitas - f.videos - f.presentaciones;
          return (
            <div key={f.id} className="fila-admin" style={{ flexWrap: "wrap", cursor: "default" }}>
              <span style={{ flex: "1 1 240px", minWidth: 0 }}>
                <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: s.color, color: "#0b0f17", marginRight: 8 }}>{s.nombre}</span>
                <b>{f.nombre || "Sin nombre"}</b>
                <small className="suave" style={{ display: "block" }}>{[f.telefono, fecha(f.creada_en), f.nota].filter(Boolean).join(" · ")}</small>
              </span>
              <span style={{ flex: "1 1 220px" }}>
                <span style={{ display: "inline-block", padding: "2px 10px", borderRadius: 999, fontSize: 13, fontWeight: 600, border: `1px solid ${c}`, color: c }}>{t}</span>
                <small className="suave" style={{ display: "block", marginTop: 4 }}>
                  {[f.videos > 0 && `🎬 Vio el video${f.videos > 1 ? ` (${f.videos})` : ""}`,
                    f.presentaciones > 0 && `📊 Abrió la presentación${f.presentaciones > 1 ? ` (${f.presentaciones})` : ""}`,
                    web > 0 && "🌐 Visitó la web",
                    f.ultimo_contacto && `📲 Escribió ${hace(f.ultimo_contacto)}`,
                    !f.ultimo_contacto && f.ultima_visita && `Visto ${hace(f.ultima_visita)}`].filter(Boolean).join(" · ")}
                </small>
              </span>
              <span style={{ display: "flex", gap: 8 }}>
                {f.mensaje && <a className="btn btn-borde" target="_blank" rel="noopener" href={whatsapp(f.telefono, f.mensaje)}>Reenviar</a>}
                <button className="btn btn-borde" type="button" onClick={() => quitar(f)}>Quitar</button>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
