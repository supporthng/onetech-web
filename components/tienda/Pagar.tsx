"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { aUSD, TASA } from "@/lib/datos";
import { rd } from "@/lib/tienda";
import { leerPerfil, sb, useSesion } from "@/lib/sesion";
import Acceso from "./Acceso";
import { cargarSDK } from "@/components/Comprar";
import { useCarrito } from "./Carrito";

type Metodo = "paypal" | "transferencia" | "contra_entrega";
const CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

export default function Pagar({ contraEntrega, transferencia, envio }: { contraEntrega: boolean; transferencia: boolean; envio: string }) {
  const { lineas, cambiar, vaciar, total } = useCarrito();
  const router = useRouter();
  const sesion = useSesion();
  const [c, setC] = useState({ nombre: "", negocio: "", telefono: "", rnc: "", razon_social: "", direccion: "", ciudad: "" });
  const [fiscal, setFiscal] = useState(false);
  useEffect(() => { if (sesion) leerPerfil().then((p) => setC((x) => ({ ...x, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)) }))); }, [sesion]);
  const [nota, setNota] = useState("");
  const metodos: { id: Metodo; nombre: string; texto: string }[] = [
    ...(CLIENT_ID ? [{ id: "paypal" as const, nombre: "PayPal o tarjeta", texto: `Pagas ahora en dólares (RD$ ${TASA} por US$).` }] : []),
    ...(transferencia ? [{ id: "transferencia" as const, nombre: "Transferencia", texto: "Te damos la cuenta y confirmas por WhatsApp." }] : []),
    ...(contraEntrega ? [{ id: "contra_entrega" as const, nombre: "Contra entrega", texto: "Pagas cuando recibes, en efectivo o transferencia." }] : []),
  ];
  const [metodo, setMetodo] = useState<Metodo>(metodos[0]?.id ?? "contra_entrega");
  const [pedido, setPedido] = useState<{ id: string; clave: string; numero: number; total: number } | null>(null);
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const caja = useRef<HTMLDivElement>(null);

  const [cuenta, setCuenta] = useState({ correo: "", clave: "" });
  const [entrar, setEntrar] = useState(false);
  const cuentaOk = !!sesion || (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cuenta.correo.trim()) && cuenta.clave.length >= 6);
  const ok = sesion !== undefined && cuentaOk && c.nombre.trim().length >= 2 && c.telefono.replace(/\D/g, "").length >= 10
    && c.direccion.trim().length >= 5 && (!fiscal || (/^\d{9}(\d{2})?$/.test(c.rnc.replace(/\D/g, "")) && c.razon_social.trim().length >= 2));

  async function hacerPedido() {
    setError(""); setOcupado(true);
    if (!sesion) {
      // Crea la cuenta con los mismos datos de la compra, en un solo paso
      const { data, error } = await sb().auth.signUp({
        email: cuenta.correo.trim().toLowerCase(), password: cuenta.clave,
        options: { emailRedirectTo: `${location.origin}/tienda/carrito`, data: { nombre: c.nombre.trim(), negocio: c.negocio.trim(), telefono: c.telefono.trim() } },
      });
      if (error || !data.session) {
        setOcupado(false);
        if (error?.message === "User already registered" || (data?.user && !data.user.identities?.length)) { setEntrar(true); setError("Ya tienes una cuenta con ese correo. Entra con tu contraseña para terminar."); }
        else if (!error) setError(`Te enviamos un enlace a ${cuenta.correo.trim()}. Ábrelo y vuelve aquí para terminar el pedido; tu carrito te espera.`);
        else setError(error.message.includes("assword") ? "La contraseña debe tener al menos 6 caracteres." : error.message);
        return;
      }
    }
    const { data, error } = await sb().rpc("tienda_crear_pedido", {
      p_cliente: { ...c, comprobante: fiscal }, p_items: lineas.map((l) => ({ id: l.id, cantidad: l.cantidad })), p_metodo: metodo, p_nota: nota || null,
    });
    setOcupado(false);
    if (error || !data) { setError(error?.message ?? "No se pudo crear el pedido."); return; }
    const p = data as { id: string; clave: string; numero: number; total: number };
    vaciar();
    if (metodo === "paypal") setPedido(p);
    else router.push(`/tienda/pedido?id=${p.id}&clave=${p.clave}`);
  }

  // PayPal: se paga el pedido ya creado (el total sale de la base)
  useEffect(() => {
    if (!pedido || !caja.current) return;
    const el = caja.current;
    let vivo = true;
    cargarSDK("orden").then((pp) => {
      if (!vivo) return;
      el.innerHTML = "";
      pp.Buttons({
        style: { layout: "vertical", color: "gold", shape: "rect", label: "pay" },
        createOrder: async () => {
          const r = await fetch("/api/tienda/orden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pedido.id, clave: pedido.clave }) });
          const d = await r.json();
          if (!r.ok) { setError(d.error); throw new Error(d.error); }
          return d.id;
        },
        onApprove: async (d: { orderID: string }) => {
          const r = await fetch("/api/tienda/capturar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: pedido.id, clave: pedido.clave, orden: d.orderID }) });
          const x = await r.json();
          if (!r.ok) { setError(x.error); return; }
          router.push(`/tienda/pedido?id=${pedido.id}&clave=${pedido.clave}`);
        },
        onError: () => setError("No se pudo completar el pago. Intenta de nuevo o elige otra forma de pago escribiéndonos."),
      }).render(el).catch(() => {});
    }).catch(() => setError("No se pudo cargar PayPal."));
    return () => { vivo = false; };
  }, [pedido, router]);

  if (pedido) {
    return (
      <div className="tarjeta" style={{ padding: 28, maxWidth: 520, gap: 14 }}>
        <b style={{ fontSize: 18 }}>Pedido #{pedido.numero} · {rd(pedido.total)}</b>
        <p className="suave" style={{ margin: 0 }}>Se cobra en PayPal: US$ {aUSD(pedido.total).toFixed(2)}. Tus artículos quedan apartados.</p>
        <div ref={caja} style={{ minHeight: 50 }} />
        {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
        <Link href={`/tienda/pedido?id=${pedido.id}&clave=${pedido.clave}`} className="suave" style={{ fontSize: 14 }}>Prefiero pagar de otra forma</Link>
      </div>
    );
  }

  if (!lineas.length) {
    return (
      <div className="tarjeta" style={{ padding: 28, alignItems: "flex-start" }}>
        <p style={{ margin: 0 }}>Tu carrito está vacío.</p>
        <Link href="/tienda" className="btn btn-azul">Ver la tienda</Link>
      </div>
    );
  }

  const campo = (k: keyof typeof c, et: string, ac: string, tipo = "text", ph = "", ancho = false) => (
    <label className="campo-form" style={ancho ? { flexBasis: "100%" } : undefined}>{et}
      <input type={tipo} autoComplete={ac} placeholder={ph} value={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className="pagar">
      <div style={{ display: "flex", flexDirection: "column", gap: 24, minWidth: 0 }}>
        <div className="lineas">
          {lineas.map((l) => (
            <div key={l.id} className="linea-carrito">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {l.foto ? <img src={l.foto} alt="" /> : <span className="sin-foto mini" aria-hidden="true">{l.nombre.slice(0, 1)}</span>}
              <div className="linea-nombre"><Link href={`/tienda/${l.slug}`}><b>{l.nombre}</b></Link><span className="suave" style={{ display: "block", fontSize: 14 }}>{rd(l.precio)} c/u</span></div>
              <div className="cantidad">
                <button type="button" aria-label="Quitar uno" onClick={() => cambiar(l.id, l.cantidad - 1)}>−</button>
                <output>{l.cantidad}</output>
                <button type="button" aria-label="Agregar uno" disabled={l.cantidad >= l.existencia} onClick={() => cambiar(l.id, l.cantidad + 1)}>+</button>
              </div>
              <b className="linea-total">{rd(l.precio * l.cantidad)}</b>
            </div>
          ))}
        </div>

        {sesion === null && entrar ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <Acceso inicial="entrar" titulo="Entra para terminar tu compra" />
            <button type="button" className="enlace" onClick={() => setEntrar(false)}>← No tengo cuenta, comprar con mis datos</button>
          </div>
        ) : (
        <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
          <div><b>Tus datos y entrega</b>{sesion
            ? <span className="suave" style={{ display: "block", fontSize: 14 }}>Comprando como {sesion.user.email} · <Link href="/cuenta">Mi cuenta</Link></span>
            : <span className="suave" style={{ display: "block", fontSize: 14 }}>Con tu correo y una contraseña te creamos la cuenta al hacer el pedido. ¿Ya tienes cuenta? <button type="button" className="enlace" style={{ display: "inline", padding: 0 }} onClick={() => setEntrar(true)}>Entra aquí</button></span>}</div>
          <div className="datos-compra">
            {sesion === null && <>
              <label className="campo-form">Correo<input type="email" autoComplete="email" placeholder="tucorreo@ejemplo.com" value={cuenta.correo} onChange={(e) => setCuenta({ ...cuenta, correo: e.target.value })} /></label>
              <label className="campo-form">Crea una contraseña (mínimo 6)<input type="password" autoComplete="new-password" value={cuenta.clave} onChange={(e) => setCuenta({ ...cuenta, clave: e.target.value })} /></label>
            </>}
            {campo("nombre", "Nombre", "name", "text", "Nombre y apellido")}
            {campo("negocio", "Empresa (opcional)", "organization", "text", "Para tu factura")}
            {campo("telefono", "Teléfono o WhatsApp", "tel", "tel", "809 000 0000")}
            {campo("direccion", "Dirección de entrega", "street-address", "text", "Calle, número, sector", true)}
            {campo("ciudad", "Ciudad", "address-level2", "text", "Santo Domingo")}
            <label className="fiscal" style={{ flexBasis: "100%" }}>
              <input type="checkbox" checked={fiscal} onChange={(e) => setFiscal(e.target.checked)} />
              <span><b>Necesito factura con comprobante fiscal</b><small className="suave">Crédito fiscal para tu empresa o negocio (opcional).</small></span>
            </label>
            {fiscal && <>
              {campo("rnc", "RNC o cédula", "off", "text", "9 u 11 dígitos")}
              {campo("razon_social", "Razón social", "organization", "text", "Como aparece en la DGII")}
            </>}
            <label className="campo-form" style={{ flexBasis: "100%" }}>Nota (opcional)
              <textarea rows={2} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Horario de entrega, referencias…" />
            </label>
          </div>
          {envio && <p className="suave" style={{ margin: 0, fontSize: 14 }}>{envio}</p>}
        </div>)}
      </div>

      <aside className="tarjeta resumen-pago" style={{ padding: 24, gap: 14 }}>
        <p className="ceja" style={{ fontSize: 12 }}>Resumen</p>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Total ({lineas.reduce((t, l) => t + l.cantidad, 0)} artículos)</span><b style={{ fontSize: 22, fontFamily: "var(--sora)" }}>{rd(total)}</b></div>
        <p className="suave" style={{ margin: 0, fontSize: 13 }}>ITBIS incluido. Envío según la zona: te lo confirmamos por WhatsApp.</p>
        <b style={{ marginTop: 6 }}>Forma de pago</b>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {metodos.map((m) => (
            <label key={m.id} className={`metodo${metodo === m.id ? " activo" : ""}`}>
              <input type="radio" name="metodo" checked={metodo === m.id} onChange={() => setMetodo(m.id)} />
              <span><b>{m.nombre}</b><small className="suave">{m.texto}</small></span>
            </label>
          ))}
        </div>
        <button type="button" className="btn btn-azul" disabled={!ok || ocupado || !metodos.length} onClick={hacerPedido}>
          {ocupado ? "Creando pedido…" : metodo === "paypal" ? "Continuar al pago" : "Hacer pedido"}
        </button>
        {!ok && <p className="suave" style={{ margin: 0, fontSize: 13 }}>{sesion === null ? "Completa correo, contraseña, nombre, teléfono y dirección." : fiscal ? "Completa nombre, teléfono, dirección, RNC y razón social." : "Completa nombre, teléfono y dirección."}</p>}
        {error && <p role="alert" style={{ margin: 0, color: "#FF8A80", fontSize: 14 }}>{error}</p>}
      </aside>
    </div>
  );
}
