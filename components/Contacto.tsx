"use client";

import { medir } from "@/lib/medir";
import { useState } from "react";
import { CONTACTO, PRODUCTOS } from "@/lib/datos";

const INTERESES = [...PRODUCTOS.map((p) => p.nombre), "Software a la medida", "Facturación electrónica", "Equipos tecnológicos", "Soporte técnico"];

/** Formulario que arma el mensaje y lo envía por WhatsApp (o por correo si no hay WhatsApp). */
export default function Contacto({ interesInicial, color, colorTexto }: { interesInicial?: string; color?: string; colorTexto?: string }) {
  const [enviado, setEnviado] = useState(false);
  const destino = CONTACTO.whatsapp ? "whatsapp" : CONTACTO.correo ? "correo" : null;

  function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const texto = `Hola Onetech, soy ${d.get("nombre")} de ${d.get("empresa")} (tel. ${d.get("telefono")}). Me interesa: ${d.get("interes")}. ${d.get("mensaje") ?? ""}`.trim();
    if (destino === "whatsapp") window.open(`https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    else if (destino === "correo") window.location.href = `mailto:${CONTACTO.correo}?subject=${encodeURIComponent("Solicitud desde onetech")}&body=${encodeURIComponent(texto)}`;
    medir("prospecto", { producto: String(d.get("interes") ?? ""), origen: "formulario" });
    setEnviado(true);
  }

  return (
    <form onSubmit={enviar} className="tarjeta formulario" style={{ flex: "1 1 460px", minWidth: 0, flexDirection: "row", flexWrap: "wrap", gap: 16, ...(color ? { ["--c" as string]: color, borderTop: `3px solid ${color}` } : {}) }}>
      <p className="h3" style={{ flexBasis: "100%", margin: 0 }}>Solicita tu demostración</p>
      <label className="campo-form">Nombre<input name="nombre" required autoComplete="name" placeholder="Tu nombre" /></label>
      <label className="campo-form">Empresa<input name="empresa" required autoComplete="organization" placeholder="Nombre del negocio" /></label>
      <label className="campo-form">Teléfono<input name="telefono" type="tel" required autoComplete="tel" placeholder="809 000 0000" /></label>
      <label className="campo-form">Me interesa
        <select name="interes" defaultValue={interesInicial ?? INTERESES[0]}>{INTERESES.map((i) => <option key={i}>{i}</option>)}</select>
      </label>
      <label className="campo-form" style={{ flexBasis: "100%" }}>Mensaje<textarea name="mensaje" rows={3} placeholder="¿Cuántas sucursales o cajas tienes? ¿Qué necesitas?" /></label>
      <button type="submit" className="btn btn-azul" style={{ flexBasis: "100%", ...(color ? { background: color, color: colorTexto ?? "#fff" } : {}) }} disabled={!destino}>
        {destino === "whatsapp" ? "Enviar por WhatsApp" : destino === "correo" ? "Enviar por correo" : "Enviar solicitud"}
      </button>
      {enviado && <p role="status" style={{ margin: 0, fontSize: 14 }} className="suave">Listo. Te responderemos pronto.</p>}
    </form>
  );
}
