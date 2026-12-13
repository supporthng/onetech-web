"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { CONTACTO, TASA } from "@/lib/datos";
import { publico, rd, type Ajustes } from "@/lib/tienda";
import { leerPerfil, sb, useSesion } from "@/lib/sesion";
import Acceso from "./Acceso";
import { avisarPedido } from "./PayPalPedido";
import { medir } from "@/lib/medir";

type Q = { id: string; numero: number; cliente: { nombre?: string; negocio?: string; telefono?: string }; items: { nombre: string; precio: number; cantidad: number; detalle?: string }[]; total: number; itbis?: boolean; vence: string; estado: string; nota: string | null; creado: string; pedido: { id: string; clave: string } | null };
type Metodo = "paypal" | "transferencia" | "contra_entrega";
const CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
const fecha = (s: string) => new Date(s.length === 10 ? s + "T12:00:00" : s).toLocaleDateString("es-DO", { day: "numeric", month: "long", year: "numeric" });

export default function Cotizacion() {
  const q = useSearchParams(), router = useRouter(), sesion = useSesion();
  const id = q.get("id") ?? "", clave = q.get("clave") ?? "";
  const [c, setC] = useState<Q | null | undefined>(undefined);
  const [a, setA] = useState<Ajustes | null>(null);
  const [d, setD] = useState({ nombre: "", negocio: "", telefono: "", direccion: "", ciudad: "", rnc: "", razon_social: "" });
  const [fiscal, setFiscal] = useState(false);
  const [metodo, setMetodo] = useState<Metodo | "">("");
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (sesion === undefined) return;
    sb().rpc("tienda_ver_cotizacion", { p_id: id, p_clave: clave }).then(({ data }) => {
      const x = (data as Q) ?? null; setC(x);
      if (x) setD((v) => ({ ...v, nombre: v.nombre || x.cliente.nombre || "", negocio: v.negocio || x.cliente.negocio || "", telefono: v.telefono || x.cliente.telefono || "" }));
    });
    publico().from("tienda_ajustes").select("*").eq("id", 1).maybeSingle().then(({ data }) => setA(data as Ajustes));
    if (sesion) leerPerfil().then((p) => setD((v) => ({ ...v, ...Object.fromEntries(Object.entries(p).filter(([, x]) => x)) })));
  }, [id, clave, sesion]);

  if (c === undefined) return <p className="suave">Cargando la cotización…</p>;
  if (!c) return <p>No encontramos esa cotización. Revisa el enlace o <Link href="/#contacto">escríbenos</Link>.</p>;

  const metodos: { id: Metodo; nombre: string; texto: string }[] = [
    ...(CLIENT_ID ? [{ id: "paypal" as const, nombre: "PayPal o tarjeta", texto: `Pagas ahora en dólares (RD$ ${TASA} por US$).` }] : []),
    ...(a?.cuenta ? [{ id: "transferencia" as const, nombre: "Transferencia", texto: "Te damos la cuenta y confirmas por WhatsApp." }] : []),
    ...(a?.contra_entrega ? [{ id: "contra_entrega" as const, nombre: "Contra entrega", texto: "Pagas al recibir." }] : []),
  ];
  const elegido = metodo || metodos[0]?.id || "";
  const ok = d.nombre.trim().length >= 2 && d.telefono.replace(/\D/g, "").length >= 10 && d.direccion.trim().length >= 5 && !!elegido
    && (!fiscal || (/^\d{9}(\d{2})?$/.test(d.rnc.replace(/\D/g, "")) && d.razon_social.trim().length >= 2));
  const campo = (k: keyof typeof d, et: string, ac: string, ancho = false) => (
    <label className="campo-form" style={ancho ? { flexBasis: "100%" } : undefined}>{et}<input autoComplete={ac} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} /></label>
  );

  async function aceptar() {
    setError(""); setOcupado(true);
    const { data, error } = await sb().rpc("tienda_aceptar_cotizacion", { p_id: id, p_clave: clave, p_cliente: { ...d, comprobante: fiscal }, p_metodo: elegido });
    setOcupado(false);
    if (error || !data) return setError(error?.message ?? "No se pudo aceptar la cotización.");
    const p = data as { id: string; clave: string };
    avisarPedido(p.id, p.clave);
    medir("prospecto", { valor: Number((p as { total?: number }).total ?? 0), origen: "cotizacion" });
    router.push(`/tienda/pedido?id=${p.id}&clave=${p.clave}`);
  }

  const ESTADO: Record<string, string> = { abierta: `Válida hasta el ${fecha(c.vence)}`, aceptada: "Aceptada", anulada: "Anulada", vencida: "Vencida" };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <p className="ceja">Cotización #{c.numero}</p>
        <h1 className="h2" style={{ margin: "8px 0 0" }}>{c.cliente.nombre ? `Para ${c.cliente.nombre}` : "Tu cotización"}{c.cliente.negocio ? ` · ${c.cliente.negocio}` : ""}</h1>
        <p className="suave" style={{ margin: "8px 0 0" }}>Emitida el {fecha(c.creado)} · <b style={{ color: c.estado === "abierta" ? "#7ee2a8" : "#ffd76a" }}>{ESTADO[c.estado]}</b></p>
      </div>
      <div className="tarjeta" style={{ padding: 22, gap: 10 }}>
        {c.items.map((i, k) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>{i.cantidad} × {i.nombre} <span className="suave">({rd(i.precio)})</span>{i.detalle && <small className="suave" style={{ display: "block", whiteSpace: "pre-line" }}>{i.detalle}</small>}</span><span>{rd(i.precio * i.cantidad)}</span></div>
        ))}
        {c.itbis && (() => { const sub = c.items.reduce((s, i) => s + i.precio * i.cantidad, 0); return (
          <div style={{ display: "flex", flexDirection: "column", gap: 4, borderTop: "1px solid var(--borde)", paddingTop: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal</span><span>{rd(sub)}</span></div>
            <div style={{ display: "flex", justifyContent: "space-between" }}><span>ITBIS 18%</span><span>{rd(c.total - sub)}</span></div>
          </div>); })()}
        <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--borde)", paddingTop: 10, fontSize: 18 }}><b>Total</b><b>{rd(c.total)}</b></div>
        {c.nota && <p className="suave" style={{ margin: 0, whiteSpace: "pre-line" }}>{c.nota}</p>}
      </div>

      {c.estado === "aceptada" && (c.pedido
        ? <Link className="btn btn-azul" style={{ alignSelf: "flex-start" }} href={`/tienda/pedido?id=${c.pedido.id}&clave=${c.pedido.clave}`}>Ver mi pedido</Link>
        : <p className="suave" style={{ margin: 0 }}>Esta cotización ya fue aceptada.{sesion ? "" : " Entra a tu cuenta para ver el pedido."}</p>)}
      {(c.estado === "vencida" || c.estado === "anulada") && CONTACTO.whatsapp && (
        <a className="btn btn-azul" style={{ alignSelf: "flex-start", background: "#25D366", color: "#06240f" }} target="_blank" rel="noopener"
          href={`https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(`Hola Onetech, quiero renovar la cotización #${c.numero}.`)}`}>Pedir una cotización nueva</a>
      )}

      {c.estado === "abierta" && (sesion === null
        ? <Acceso titulo="Para aceptarla, crea tu cuenta o entra" texto="Es rápido: así guardamos tus datos de entrega y puedes seguir tu pedido." />
        : (
          <div className="tarjeta" style={{ padding: 24, gap: 14 }}>
            <b style={{ fontSize: 18 }}>Aceptar y pagar</b>
            <div className="datos-compra">
              {campo("nombre", "Nombre", "name")}{campo("negocio", "Empresa (opcional)", "organization")}
              {campo("telefono", "Teléfono o WhatsApp", "tel")}{campo("ciudad", "Ciudad", "address-level2")}
              {campo("direccion", "Dirección de entrega", "street-address", true)}
              <label className="fiscal" style={{ flexBasis: "100%" }}>
                <input type="checkbox" checked={fiscal} onChange={(e) => setFiscal(e.target.checked)} />
                <span><b>Necesito factura con comprobante fiscal</b><small className="suave">Crédito fiscal para tu empresa (opcional).</small></span>
              </label>
              {fiscal && <>{campo("rnc", "RNC o cédula", "off")}{campo("razon_social", "Razón social", "organization")}</>}
            </div>
            <b>Forma de pago</b>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {metodos.map((m) => (
                <label key={m.id} className={`metodo${elegido === m.id ? " activo" : ""}`}>
                  <input type="radio" name="metodo" checked={elegido === m.id} onChange={() => setMetodo(m.id)} />
                  <span><b>{m.nombre}</b><small className="suave">{m.texto}</small></span>
                </label>
              ))}
              {!metodos.length && <p className="suave" style={{ margin: 0 }}>Escríbenos por WhatsApp para coordinar el pago.</p>}
            </div>
            <button className="btn btn-azul" disabled={!ok || ocupado} onClick={aceptar}>{ocupado ? "Un momento…" : `Aceptar cotización por ${rd(c.total)}`}</button>
            {!ok && <p className="suave" style={{ margin: 0, fontSize: 13 }}>Completa nombre, teléfono y dirección{fiscal ? ", RNC y razón social" : ""}.</p>}
            {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
          </div>
        ))}
    </div>
  );
}
