"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import PayPalPedido from "./PayPalPedido";
import { CONTACTO } from "@/lib/datos";
import { publico, rd, type Ajustes } from "@/lib/tienda";

type P = { numero: number; total: number; envio?: number; zona?: string | null; ncf?: string | null; metodo: string; estado: string; items: { nombre: string; precio: number; cantidad: number }[]; cliente: { nombre: string; correo?: string; comprobante?: boolean; rnc?: string; razon_social?: string } };
const ESTADO: Record<string, string> = { nuevo: "Recibido", pagado: "Pagado", preparando: "En preparación", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };

export default function Pedido() {
  const q = useSearchParams();
  const [p, setP] = useState<P | null | undefined>(undefined);
  const [a, setA] = useState<Ajustes | null>(null);
  const id = q.get("id") ?? "", clave = q.get("clave") ?? "";
  const cargar = useCallback(() => { publico().rpc("tienda_ver_pedido", { p_id: id, p_clave: clave }).then(({ data }) => setP((data as P) ?? null)); }, [id, clave]);
  useEffect(() => {
    const s = publico();
    cargar();
    s.from("tienda_ajustes").select("*").eq("id", 1).maybeSingle().then(({ data }) => setA(data as Ajustes));
  }, [cargar]);

  if (p === undefined) return <p className="suave">Cargando tu pedido…</p>;
  if (!p) return <p>No encontramos ese pedido. Revisa el enlace o <Link href="/#contacto">escríbenos</Link>.</p>;

  const pagado = p.estado !== "nuevo" || p.metodo === "contra_entrega";
  const mensaje = `Hola Onetech, soy ${p.cliente.nombre}. Hice el pedido #${p.numero} por ${rd(p.total)} (${p.metodo === "paypal" ? "pagado con PayPal" : p.metodo === "transferencia" ? "por transferencia" : "contra entrega"}).`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div>
        <p className="ceja">Pedido #{p.numero}</p>
        <h1 className="h2" style={{ margin: "8px 0 0" }}>{p.estado === "pagado" ? "¡Pago recibido, gracias!" : p.estado === "cancelado" ? "Pedido cancelado" : "¡Recibimos tu pedido!"}</h1>
        <p className="suave" style={{ margin: "8px 0 0" }}>Estado: <b style={{ color: "#fff" }}>{ESTADO[p.estado] ?? p.estado}</b>. Guarda este enlace para ver tu pedido.</p>
      </div>

      {p.metodo === "paypal" && p.estado === "nuevo" && <PayPalPedido id={id} clave={clave} total={Number(p.total)} pagado={cargar} />}
      {p.metodo === "transferencia" && p.estado === "nuevo" && a?.cuenta && (
        <div className="entrega" style={{ ["--c" as string]: "#3d7bff" }}>
          <b>Transfiere {rd(p.total)} a:</b>
          <p>{a.banco} · {a.tipo_cuenta} <b style={{ fontFamily: "var(--mono)" }}>{a.cuenta}</b><br />A nombre de {a.titular}</p>
          <p>Luego envíanos el comprobante por WhatsApp con tu número de pedido #{p.numero}.</p>
        </div>
      )}
      {p.ncf && <p style={{ margin: 0 }}>Factura emitida: <b style={{ fontFamily: "var(--mono)" }}>{p.ncf}</b></p>}
      {p.cliente.comprobante && !p.ncf && <p className="suave" style={{ margin: 0 }}>Factura con comprobante fiscal a nombre de <b style={{ color: "#fff" }}>{p.cliente.razon_social}</b> (RNC/cédula {p.cliente.rnc}). Te la enviamos{p.cliente.correo ? ` a ${p.cliente.correo}` : ""} al confirmar el pago.</p>}
      {p.metodo === "contra_entrega" && p.estado === "nuevo" && <p style={{ margin: 0 }}>Pagas al recibir. Te escribimos para coordinar la entrega.</p>}

      {CONTACTO.whatsapp && p.estado !== "cancelado" && (
        <a className="btn btn-azul" style={{ alignSelf: "flex-start", background: "#25D366", color: "#06240f" }} target="_blank" rel="noopener"
          href={`https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(mensaje)}`}>
          {pagado ? "Coordinar la entrega por WhatsApp" : p.metodo === "paypal" ? "¿Dudas? Escríbenos por WhatsApp" : "Enviar comprobante por WhatsApp"}
        </a>
      )}

      <div className="tarjeta" style={{ padding: 22, gap: 10 }}>
        {p.items.map((i, k) => (
          <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>{i.cantidad} × {i.nombre}</span><span>{rd(i.precio * i.cantidad)}</span></div>
        ))}
        {Number(p.envio) > 0 || p.zona ? <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}><span>Envío{p.zona ? ` · ${p.zona}` : ""}</span><span>{Number(p.envio) ? rd(Number(p.envio)) : "Gratis"}</span></div> : null}
        <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--borde)", paddingTop: 10 }}><b>Total</b><b>{rd(p.total)}</b></div>
      </div>
      <Link href="/tienda" className="suave">← Seguir en la tienda</Link>
    </div>
  );
}
