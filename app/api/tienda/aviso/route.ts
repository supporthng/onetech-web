import { NextResponse } from "next/server";
import { publico, rd } from "@/lib/tienda";
import { SITIO } from "@/lib/sitio";

export const runtime = "nodejs";

type Item = { nombre: string; precio: number; cantidad: number };
type P = { numero: number; total: number; envio?: number; zona?: string | null; metodo: string; items: Item[]; cliente: Record<string, string> & { comprobante?: boolean } };
const METODO: Record<string, string> = { paypal: "PayPal", transferencia: "Transferencia", contra_entrega: "Contra entrega" };
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Correo de aviso de pedido nuevo (a Onetech y al cliente). Solo una vez por pedido y solo en los primeros 30 minutos. */
export async function POST(req: Request) {
  const { id, clave } = (await req.json().catch(() => ({}))) as { id?: string; clave?: string };
  if (!id || !clave) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  const s = publico();
  const { data: nuevo } = await s.rpc("tienda_marcar_avisado", { p_id: id, p_clave: clave });
  if (!nuevo) return NextResponse.json({ ok: true, enviado: false });
  const clave_api = process.env.RESEND_API_KEY;
  if (!clave_api) return NextResponse.json({ ok: true, enviado: false, motivo: "sin RESEND_API_KEY" });

  const [{ data: ped }, { data: aj }] = await Promise.all([
    s.rpc("tienda_ver_pedido", { p_id: id, p_clave: clave }),
    s.from("tienda_ajustes").select("avisar_a").eq("id", 1).maybeSingle(),
  ]);
  const p = ped as P | null;
  if (!p) return NextResponse.json({ ok: true, enviado: false });
  const desde = process.env.AVISOS_DESDE || "Onetech <tienda@onetechrd.com>";
  const enlace = `${SITIO}/tienda/pedido?id=${id}&clave=${clave}`;
  const filas = p.items.map((i) => `<tr><td style="padding:4px 0">${i.cantidad} × ${esc(i.nombre)}</td><td style="text-align:right">${rd(i.precio * i.cantidad)}</td></tr>`).join("")
    + (p.zona || Number(p.envio) ? `<tr><td style="padding:4px 0">Envío${p.zona ? " · " + esc(p.zona) : ""}</td><td style="text-align:right">${Number(p.envio) ? rd(Number(p.envio)) : "Gratis"}</td></tr>` : "")
    + `<tr><td style="padding:8px 0;border-top:1px solid #ddd"><b>Total</b></td><td style="text-align:right;border-top:1px solid #ddd"><b>${rd(p.total)}</b></td></tr>`;
  const tabla = `<table style="width:100%;max-width:520px;border-collapse:collapse;font-size:14px">${filas}</table>`;
  const c = p.cliente;
  const envios: Promise<Response>[] = [];
  const enviar = (para: string, asunto: string, html: string) =>
    envios.push(fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${clave_api}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: desde, to: [para], subject: asunto, html }) }));

  const avisar = (aj as { avisar_a?: string } | null)?.avisar_a;
  if (avisar) enviar(avisar, `🛒 Pedido nuevo #${p.numero} · ${rd(p.total)}`, `
    <div style="font-family:Arial,sans-serif;color:#111">
      <h2 style="margin:0 0 8px">Pedido nuevo #${p.numero}</h2>
      <p style="margin:0 0 12px">${esc(c.nombre)}${c.negocio ? " · " + esc(c.negocio) : ""} · ${esc(c.telefono)} · ${esc(c.correo)}<br>${esc(c.direccion)}${c.ciudad ? ", " + esc(c.ciudad) : ""}<br>
      Pago: <b>${METODO[p.metodo] ?? p.metodo}</b>${c.comprobante ? `<br><b>Factura con comprobante fiscal</b>: RNC ${esc(c.rnc)} · ${esc(c.razon_social)}` : ""}</p>
      ${tabla}
      <p><a href="https://portal.onetechrd.com">Abrir el portal</a></p>
    </div>`);
  if (c.correo) enviar(c.correo, `Recibimos tu pedido #${p.numero} · Onetech`, `
    <div style="font-family:Arial,sans-serif;color:#111">
      <h2 style="margin:0 0 8px">¡Gracias, ${esc(c.nombre)}!</h2>
      <p style="margin:0 0 12px">Recibimos tu pedido <b>#${p.numero}</b>. Forma de pago: ${METODO[p.metodo] ?? p.metodo}. Te escribimos por WhatsApp para coordinar la entrega.</p>
      ${tabla}
      <p><a href="${enlace}">Ver mi pedido</a></p>
      <p style="color:#666;font-size:12px">Onetech · Onessis Technology Group</p>
    </div>`);
  const r = await Promise.allSettled(envios);
  return NextResponse.json({ ok: true, enviado: r.some((x) => x.status === "fulfilled" && x.value.ok) });
}
