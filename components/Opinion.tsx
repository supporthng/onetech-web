"use client";
import { useState } from "react";
import { PRODUCTOS } from "@/lib/datos";

/** Formulario público de testimonios: el equipo los aprueba en el portal antes de publicarlos. */
export default function Opinion() {
  const [f, setF] = useState({ nombre: "", negocio: "", sistema: "", estrellas: 5, texto: "", telefono: "", permiso: true });
  const [estado, setEstado] = useState<"" | "enviando" | "listo">(""), [error, setError] = useState("");
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (f.nombre.trim().length < 2 || f.texto.trim().length < 10) return setError("Escribe tu nombre y cuéntanos un poco más.");
    setEstado("enviando");
    const r = await fetch("/api/opinion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) }).catch(() => null);
    const d = await r?.json().catch(() => ({}));
    if (!r?.ok) { setEstado(""); return setError(d?.error || "No pudimos enviarla. Intenta de nuevo."); }
    setEstado("listo");
  };
  if (estado === "listo") return (
    <div className="tarjeta" style={{ padding: 28, gap: 10, textAlign: "center" }}>
      <h1 style={{ margin: 0, fontSize: 28 }}>¡Gracias, {f.nombre.split(" ")[0]}! 🙌</h1>
      <p className="suave" style={{ margin: 0 }}>Recibimos tu opinión. Nos ayuda muchísimo a mejorar y a que otros negocios nos conozcan.</p>
    </div>
  );
  return (
    <form className="tarjeta" onSubmit={enviar} style={{ padding: 28, gap: 14 }}>
      <h1 style={{ margin: 0, fontSize: 30 }}>Cuéntanos tu experiencia</h1>
      <p className="suave" style={{ margin: 0 }}>¿Cómo te ha ido con nuestro sistema? Tu opinión ayuda a otros dueños de negocio a decidir.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 12 }}>
        <label className="campo-form">Tu nombre<input value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} maxLength={80} autoComplete="name" required /></label>
        <label className="campo-form">Tu negocio<input value={f.negocio} onChange={(e) => setF({ ...f, negocio: e.target.value })} maxLength={120} autoComplete="organization" /></label>
      </div>
      <label className="campo-form">¿Qué sistema usas?
        <select value={f.sistema} onChange={(e) => setF({ ...f, sistema: e.target.value })}>
          <option value="">Elige uno</option>
          {PRODUCTOS.map((p) => <option key={p.slug} value={p.nombre}>{p.nombre}</option>)}
          <option value="Equipos o servicios">Equipos o servicios de Onetech</option>
        </select>
      </label>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ marginBottom: 6 }}>Tu calificación</legend>
        <div style={{ display: "flex", gap: 6 }}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" aria-label={`${n} de 5 estrellas`} aria-pressed={f.estrellas === n} onClick={() => setF({ ...f, estrellas: n })}
              style={{ width: 44, height: 44, fontSize: 26, lineHeight: 1, border: 0, background: "transparent", cursor: "pointer", color: n <= f.estrellas ? "#f5b301" : "#4b5563" }}>★</button>
          ))}
        </div>
      </fieldset>
      <label className="campo-form">Tu opinión<textarea rows={5} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} maxLength={800} placeholder="¿Qué problema te resolvió? ¿Qué es lo que más te gusta?" required /></label>
      <label className="campo-form">WhatsApp (opcional, no se publica)<input type="tel" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} maxLength={20} autoComplete="tel" /></label>
      <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14 }}>
        <input type="checkbox" checked={f.permiso} onChange={(e) => setF({ ...f, permiso: e.target.checked })} style={{ width: 20, height: 20, marginTop: 1 }} />
        <span>Autorizo a Onetech a publicar mi opinión con mi nombre y el de mi negocio en su web y redes sociales.</span>
      </label>
      {error && <p role="alert" className="aviso-mk" style={{ margin: 0 }}>{error}</p>}
      <button type="submit" className="btn btn-azul" disabled={estado === "enviando"}>{estado === "enviando" ? "Enviando…" : "Enviar mi opinión"}</button>
    </form>
  );
}
