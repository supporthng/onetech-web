"use client";

import { useState } from "react";
import { sb } from "@/lib/sesion";

const MENSAJE: Record<string, string> = {
  "Invalid login credentials": "Correo o contraseña incorrectos.",
  "User already registered": "Ya existe una cuenta con ese correo. Entra con tu contraseña.",
  "Email not confirmed": "Confirma tu correo con el enlace que te enviamos y vuelve a entrar.",
};
const traducir = (m: string) => MENSAJE[m] ?? (m.includes("Password") ? "La contraseña debe tener al menos 6 caracteres." : m);

/** Entrar o crear cuenta. Se usa en /cuenta y en el carrito. */
export default function Acceso({ titulo = "Entra o crea tu cuenta", texto, inicial = "crear" }: { titulo?: string; texto?: string; inicial?: "entrar" | "crear" }) {
  const [modo, setModo] = useState<"entrar" | "crear" | "olvido">(inicial);
  const [f, setF] = useState({ nombre: "", negocio: "", telefono: "", correo: "", clave: "" });
  const [error, setError] = useState(""), [aviso, setAviso] = useState(""), [ocupado, setOcupado] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const correoOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.correo.trim());

  async function enviar(e: React.FormEvent) {
    e.preventDefault(); setError(""); setAviso(""); setOcupado(true);
    const correo = f.correo.trim().toLowerCase();
    if (modo === "entrar") {
      const { error } = await sb().auth.signInWithPassword({ email: correo, password: f.clave });
      if (error) setError(traducir(error.message));
    } else if (modo === "crear") {
      if (f.nombre.trim().length < 2 || f.telefono.replace(/\D/g, "").length < 10) { setOcupado(false); return setError("Escribe tu nombre y un teléfono de 10 dígitos."); }
      const { data, error } = await sb().auth.signUp({
        email: correo, password: f.clave,
        options: { emailRedirectTo: `${location.origin}/cuenta`, data: { nombre: f.nombre.trim(), negocio: f.negocio.trim(), telefono: f.telefono.trim() } },
      });
      if (error) setError(traducir(error.message));
      else if (data.session) {
        await sb().from("clientes").upsert({ id: data.session.user.id, nombre: f.nombre.trim(), negocio: f.negocio.trim() || null, telefono: f.telefono.trim() });
      } else if (data.user && !data.user.identities?.length) setError(MENSAJE["User already registered"]);
      else setAviso(`Te enviamos un enlace a ${correo}. Ábrelo para activar tu cuenta y vuelve aquí.`);
    } else {
      const { error } = await sb().auth.resetPasswordForEmail(correo, { redirectTo: `${location.origin}/cuenta?clave=nueva` });
      if (error) setError(traducir(error.message)); else setAviso(`Si ${correo} tiene cuenta, te llegará un enlace para poner una contraseña nueva.`);
    }
    setOcupado(false);
  }

  return (
    <form className="tarjeta acceso" onSubmit={enviar} style={{ padding: 24, gap: 14 }}>
      <div>
        <b style={{ fontSize: 18 }}>{modo === "olvido" ? "Recuperar contraseña" : titulo}</b>
        {texto && modo !== "olvido" && <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>{texto}</p>}
      </div>
      {modo !== "olvido" && (
        <div className="seg" role="tablist">
          <button type="button" aria-pressed={modo === "crear"} onClick={() => { setModo("crear"); setError(""); }}>Crear cuenta</button>
          <button type="button" aria-pressed={modo === "entrar"} onClick={() => { setModo("entrar"); setError(""); }}>Ya tengo cuenta</button>
        </div>
      )}
      <div className="datos-compra">
        {modo === "crear" && <>
          <label className="campo-form">Nombre y apellido<input autoComplete="name" value={f.nombre} onChange={set("nombre")} required /></label>
          <label className="campo-form">Teléfono o WhatsApp<input type="tel" autoComplete="tel" placeholder="809 000 0000" value={f.telefono} onChange={set("telefono")} required /></label>
          <label className="campo-form" style={{ flexBasis: "100%" }}>Empresa o negocio (opcional)<input autoComplete="organization" value={f.negocio} onChange={set("negocio")} /></label>
        </>}
        <label className="campo-form">Correo<input type="email" autoComplete="email" value={f.correo} onChange={set("correo")} required /></label>
        {modo !== "olvido" && <label className="campo-form">Contraseña{modo === "crear" ? " (mínimo 6)" : ""}<input type="password" autoComplete={modo === "crear" ? "new-password" : "current-password"} minLength={modo === "crear" ? 6 : undefined} value={f.clave} onChange={set("clave")} required /></label>}
      </div>
      <button className="btn btn-azul" disabled={ocupado || !correoOk}>{ocupado ? "Un momento…" : modo === "crear" ? "Crear mi cuenta" : modo === "entrar" ? "Entrar" : "Enviar enlace"}</button>
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>{error}</p>}
      {aviso && <p role="status" style={{ margin: 0, color: "#7ee2a8", fontSize: 14 }}>{aviso}</p>}
      {modo === "entrar" && <button type="button" className="enlace" onClick={() => { setModo("olvido"); setError(""); }}>Olvidé mi contraseña</button>}
      {modo === "olvido" && <button type="button" className="enlace" onClick={() => setModo("entrar")}>← Volver a entrar</button>}
    </form>
  );
}
