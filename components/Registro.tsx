"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { medir } from "@/lib/medir";

type Marca = { slug: "factpos" | "facthome" | "fumipos" | "prezcio"; nombre: string; logo: string; color: string; fondo: string; dias: number };

const GIROS: Record<Marca["slug"], { giros: string[]; unidad: string; pregunta: string }> = {
  factpos: { giros: ["Colmado o minimarket", "Supermercado", "Licorería", "Farmacia", "Ferretería", "Mueblería", "Bar o restaurante", "Auto detailing", "Otro"], unidad: "cajas", pregunta: "¿Cuántas cajas?" },
  facthome: { giros: ["Mueblería", "Electrodomésticos", "Muebles y electrodomésticos", "Tienda por departamento", "Colchones y decoración", "Otro"], unidad: "sucursales", pregunta: "¿Cuántas sucursales?" },
  fumipos: { giros: ["Fumigación", "Mantenimiento de equipos", "Limpieza", "Instalaciones", "Taller o servicio a vehículos", "Otro"], unidad: "técnicos", pregunta: "¿Cuántos técnicos?" },
  prezcio: { giros: ["Supermercado", "Farmacia", "Ferretería", "Tienda o almacén", "Otro"], unidad: "verificadores", pregunta: "¿Cuántos verificadores?" },
};
/** Rubros de FactServi: se leen del portal; si no responde, estos */
type RubroServi = { codigo: string; nombre: string; descripcion: string };
const RUBROS_SERVI: RubroServi[] = [
  { codigo: "fumigacion", nombre: "Fumigación y control de plagas", descripcion: "Rutas, certificados, garantías y control de plagas por cliente y sucursal." },
  { codigo: "aire_acondicionado", nombre: "Aire acondicionado y refrigeración", descripcion: "Mantenimientos preventivos, reparaciones e instalaciones, con el historial de cada equipo." },
  { codigo: "agua", nombre: "Distribución de agua (botellones)", descripcion: "Rutas de entrega, venta de botellones con cobro al entregar y envases prestados." },
  { codigo: "limpieza", nombre: "Limpieza y desinfección", descripcion: "Servicios recurrentes por cliente y sucursal, con checklist de áreas." },
  { codigo: "piscinas", nombre: "Mantenimiento de piscinas", descripcion: "Lecturas de pH y cloro con alertas, químicos y mantenimiento semanal." },
  { codigo: "equipos", nombre: "Mantenimiento de equipos (plantas, ascensores…)", descripcion: "Plantas eléctricas, ascensores y bombas: historial por equipo y mantenimientos programados." },
];

const ENTRAR: Record<Marca["slug"], string> = { factpos: "https://portal.factpos.app", facthome: "https://facthome.app", fumipos: "https://portal.factservi.app/login", prezcio: "https://prezcio.app/entrar" };
const CLAVE = (s: string) => `onetech-registro-${s}`;
const registrado = (s: string) => { try { return !!localStorage.getItem(CLAVE(s)); } catch { return false; } };

/**
 * Envuelve las descargas: el primer clic en un botón de descarga abre «Registra tu Empresa».
 * Al terminar el registro, sigue con la descarga que se tocó.
 */
export function PuertaDescargas({ marca, principal, children }: { marca: Marca; principal: string | null; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false);
  const destino = useRef<string | null>(null);

  useEffect(() => {
    const abrir = () => { destino.current = registrado(marca.slug) ? null : principal; setAbierta(true); };
    if (new URLSearchParams(location.search).has("registro")) abrir();
    const porEvento = () => { if (registrado(marca.slug)) document.getElementById("descargas")?.scrollIntoView({ behavior: "smooth" }); else abrir(); };
    window.addEventListener("abrir-registro", porEvento);
    return () => window.removeEventListener("abrir-registro", porEvento);
  }, [marca.slug, principal]);

  return (
    <div onClickCapture={(e) => {
      const a = (e.target as HTMLElement).closest("a.boton-descarga") as HTMLAnchorElement | null;
      if (!a || registrado(marca.slug)) return;
      e.preventDefault();
      destino.current = a.href;
      setAbierta(true);
    }}>
      {children}
      {abierta && <VentanaRegistro marca={marca} cerrar={() => setAbierta(false)} listo={() => {
        try { localStorage.setItem(CLAVE(marca.slug), new Date().toISOString()); } catch {}
        if (destino.current && marca.slug !== "prezcio") location.href = destino.current;
      }} />}
    </div>
  );
}

/** Botón que abre la ventana (por ejemplo, en la portada). */
export function BotonRegistro({ children, className, style }: { children: ReactNode; className?: string; style?: React.CSSProperties }) {
  return <button type="button" className={className} style={style} onClick={() => window.dispatchEvent(new Event("abrir-registro"))}>{children}</button>;
}

function VentanaRegistro({ marca, cerrar, listo }: { marca: Marca; cerrar: () => void; listo: () => void }) {
  const g = GIROS[marca.slug];
  const [paso, setPaso] = useState(1);
  const [tipoDoc, setTipoDoc] = useState<"rnc" | "cedula">("rnc");
  const [documento, setDocumento] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [telefono, setTelefono] = useState("");
  const [validado, setValidado] = useState<null | { ok: boolean; texto: string }>(null);
  const [buscando, setBuscando] = useState(false);
  const [contacto, setContacto] = useState("");
  const [correo, setCorreo] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [giro, setGiro] = useState("");
  const [rubro, setRubro] = useState("");
  const [rubros, setRubros] = useState<RubroServi[]>(RUBROS_SERVI);
  useEffect(() => {
    if (marca.slug !== "fumipos") return;
    // Viene de la página de un rubro: ya va elegido
    const pedido = new URLSearchParams(location.search).get("rubro");
    const elegido = RUBROS_SERVI.find((r) => r.codigo === pedido);
    if (elegido) { setRubro(elegido.codigo); setGiro(elegido.nombre); }
    fetch("https://portal.factservi.app/api/rubros", { signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { rubros?: RubroServi[] } | null) => { if (d?.rubros?.length) setRubros(d.rubros); })
      .catch(() => {});
  }, [marca.slug]);
  const [cantidad, setCantidad] = useState("1");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState("");
  const [hecho, setHecho] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    caja.current?.querySelector<HTMLElement>("input, select")?.focus();
    return () => { document.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [cerrar]);

  const digitos = documento.replace(/\D/g, "");
  const largo = tipoDoc === "rnc" ? 9 : 11;

  async function buscar() {
    setError(""); setValidado(null);
    if (digitos.length !== largo) { setError(tipoDoc === "rnc" ? "El RNC lleva 9 dígitos." : "La cédula lleva 11 dígitos."); return; }
    setBuscando(true);
    try {
      const r = await fetch(`/api/registro/rnc?n=${digitos}`);
      const d = await r.json();
      if (d.error) setValidado({ ok: false, texto: d.error });
      else if (!d.encontrado) setValidado({ ok: false, texto: "No aparece en el padrón de la DGII. Escribe el nombre y sigue." });
      else {
        setEmpresa(d.comercial || d.nombre);
        setValidado({ ok: d.estado !== "SUSPENDIDO" && d.estado !== "DADO DE BAJA", texto: d.estado && d.estado !== "ACTIVO" ? `Estado en la DGII: ${d.estado.toLowerCase()}` : "Validado con padrón oficial DGII" });
      }
    } catch { setValidado({ ok: false, texto: "No pudimos consultar ahora. Escribe el nombre y sigue." }); }
    setBuscando(false);
  }

  function siguiente(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (paso === 1) {
      if (digitos && digitos.length !== largo) return setError(tipoDoc === "rnc" ? "El RNC lleva 9 dígitos." : "La cédula lleva 11 dígitos.");
      if (empresa.trim().length < 2) return setError("Escribe la razón social o el nombre comercial.");
      if (telefono.replace(/\D/g, "").length < 10) return setError("Escribe un teléfono de 10 dígitos.");
      return setPaso(2);
    }
    if (paso === 2) {
      if (contacto.trim().length < 2) return setError("Escribe tu nombre.");
      if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return setError("Revisa el correo.");
      return setPaso(3);
    }
    if (marca.slug === "fumipos" && !rubro) return setError("Elige a qué se dedica tu negocio.");
    enviar();
  }

  async function enviar() {
    setEnviando(true);
    try {
      const r = await fetch("/api/registro", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ producto: marca.slug, tipoDoc, documento: digitos, empresa, telefono, contacto, correo, ciudad, giro, rubro: rubro || undefined, cantidad, unidad: g.unidad }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setError(d.error || "No pudimos registrar. Intenta de nuevo."); setEnviando(false); return; }
      medir("prospecto", { producto: marca.nombre, origen: "registro-descarga" });
      setHecho(true);
      setTimeout(listo, 1200);
    } catch { setError("Sin conexión. Intenta de nuevo."); }
    setEnviando(false);
  }

  const estilo = { ["--c" as string]: marca.color } as React.CSSProperties;
  return (
    <div className="registro-fondo" role="dialog" aria-modal="true" aria-labelledby="registro-titulo" onMouseDown={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="registro-caja" ref={caja} style={estilo}>
        <button type="button" className="registro-cerrar" onClick={cerrar} aria-label="Cerrar">×</button>
        <div className="registro-cabeza">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={marca.logo} alt="" width={52} height={52} />
          <h2 id="registro-titulo">Registra tu Empresa</h2>
          <span className="registro-sello">{marca.dias} Días Gratis · Sin Tarjeta</span>
        </div>

        {hecho ? (
          <div className="registro-listo">
            <div className="registro-ok">✓</div>
            <b>¡Listo, {contacto.split(" ")[0]}!</b>
            {marca.slug === "facthome" && <p>Tu descarga empieza ahora. Al abrir FactHome por primera vez arranca tu prueba de {marca.dias} días.</p>}
            {marca.slug === "factpos" && <p>Tu descarga empieza ahora. Al abrir FactPOS por primera vez arranca tu prueba de {marca.dias} días.</p>}
            {marca.slug === "fumipos" && <p>Tu descarga empieza ahora. Te enviamos por WhatsApp tu código de prueba de {marca.dias} días.</p>}
            {marca.slug === "prezcio" && <>
              <p>Crea tu usuario de Prezcio y empieza tu prueba de {marca.dias} días. Las apps se descargan desde el panel.</p>
              <a className="btn registro-boton" href={`https://prezcio.app/registro?${new URLSearchParams({ nombre: contacto, correo, negocio: empresa })}`}>Crear mi cuenta</a>
            </>}
          </div>
        ) : (
          <form onSubmit={siguiente} noValidate>
            <ol className="registro-pasos" aria-label={`Paso ${paso} de 3`}>
              {["Empresa", "Contacto", "Negocio"].map((t, i) => <li key={t} className={i + 1 < paso ? "hecho" : i + 1 === paso ? "actual" : ""}><span>{i + 1}</span>{t}</li>)}
            </ol>

            {paso === 1 && <>
              <label className="registro-campo">
                <span>Identificación fiscal DGII</span>
                <div className="registro-fila">
                  <select value={tipoDoc} onChange={(e) => { setTipoDoc(e.target.value as "rnc" | "cedula"); setValidado(null); }} aria-label="Tipo de documento">
                    <option value="rnc">RNC</option><option value="cedula">Cédula</option>
                  </select>
                  <input inputMode="numeric" autoComplete="off" placeholder={tipoDoc === "rnc" ? "9 dígitos" : "11 dígitos"} value={documento}
                    onChange={(e) => { setDocumento(e.target.value.replace(/[^\d-]/g, "").slice(0, 13)); setValidado(null); }}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); buscar(); } }} />
                  <button type="button" className="registro-buscar" onClick={buscar} disabled={buscando} aria-label="Buscar en el padrón">
                    {buscando ? "…" : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>}
                  </button>
                </div>
                <small className={validado ? (validado.ok ? "ok" : "aviso") : ""}>{validado ? `${validado.ok ? "✓ " : ""}${validado.texto}` : "Se valida con el padrón oficial de la DGII"}</small>
              </label>
              <label className="registro-campo"><span>Razón social o nombre comercial</span><input value={empresa} onChange={(e) => setEmpresa(e.target.value)} autoComplete="organization" maxLength={120} /></label>
              <label className="registro-campo"><span>Teléfono de contacto</span><input type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" placeholder="809-000-0000" maxLength={20} /></label>
            </>}

            {paso === 2 && <>
              <label className="registro-campo"><span>Tu nombre</span><input value={contacto} onChange={(e) => setContacto(e.target.value)} autoComplete="name" maxLength={80} /></label>
              <label className="registro-campo"><span>Correo <em>(opcional)</em></span><input type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} autoComplete="email" maxLength={120} /></label>
              <label className="registro-campo"><span>Ciudad o provincia</span><input value={ciudad} onChange={(e) => setCiudad(e.target.value)} autoComplete="address-level2" maxLength={60} /></label>
            </>}

            {paso === 3 && <>
              {marca.slug === "fumipos" ? (
                <div className="registro-campo" role="radiogroup" aria-label="¿A qué se dedica tu negocio?"><span>¿A qué se dedica tu negocio?</span>
                  <div className="registro-rubros">
                    {rubros.map((r) => (
                      <button key={r.codigo} type="button" role="radio" aria-checked={rubro === r.codigo} className={`registro-rubro${rubro === r.codigo ? " activo" : ""}`} onClick={() => { setRubro(r.codigo); setGiro(r.nombre); }}>
                        <b>{r.nombre}</b>{r.descripcion && <small>{r.descripcion}</small>}
                      </button>
                    ))}
                  </div>
                  <em>Te dejamos listo el sistema para tu rubro: servicios, checklists y menú.</em>
                </div>
              ) : (
              <label className="registro-campo"><span>Tipo de negocio</span>
                <select value={giro} onChange={(e) => setGiro(e.target.value)}><option value="">Elige uno</option>{g.giros.map((x) => <option key={x}>{x}</option>)}</select>
              </label>
              )}
              <label className="registro-campo"><span>{g.pregunta}</span><input inputMode="numeric" value={cantidad} onChange={(e) => setCantidad(e.target.value.replace(/\D/g, "").slice(0, 3))} /></label>
              <p className="registro-nota">Al registrarte aceptas los <a href="/terminos" target="_blank">términos</a> y la <a href="/privacidad" target="_blank">privacidad</a>. Te escribimos solo para ayudarte con la instalación.</p>
            </>}

            {error && <p className="registro-error" role="alert">{error}</p>}
            <div className="registro-acciones">
              {paso > 1 && <button type="button" className="btn btn-borde" onClick={() => { setError(""); setPaso(paso - 1); }}>Atrás</button>}
              <button type="submit" className="btn registro-boton" disabled={enviando}>{paso < 3 ? "Continuar" : enviando ? "Registrando…" : marca.slug === "prezcio" ? "Registrar" : "Registrar y descargar"}</button>
            </div>
          </form>
        )}

        <p className="registro-pie">¿Ya tienes una cuenta registrada? <a href={ENTRAR[marca.slug]}>Inicia Sesión</a></p>
      </div>
    </div>
  );
}
