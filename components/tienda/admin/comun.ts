export type Item = { producto_id?: string | null; nombre: string; precio: number; cantidad: number; detalle?: string };
export type Pedido = {
  id: string; numero: number; clave: string; cliente_id: string | null;
  cliente: Record<string, string> & { comprobante?: boolean };
  items: Item[]; total: number; envio: number; zona: string | null; metodo: string; estado: string;
  nota_cliente: string | null; nota_interna: string | null; creado: string; pagado_usd: number | null; ncf: string | null; facturado: string | null;
};
export type Vista = "inicio" | "pedidos" | "cotizaciones" | "productos" | "clientes" | "propuestas" | "prospectos" | "marketing" | "instaladores" | "ajustes";
export type FiltroPedidos = "abiertos" | "todos" | "por_facturar" | "transferencias" | "nuevo" | "pagado" | "preparando" | "enviado" | "entregado" | "cancelado";

export const ESTADOS = ["nuevo", "pagado", "preparando", "enviado", "entregado", "cancelado"];
export const NOMBRE_ESTADO: Record<string, string> = { nuevo: "Nuevo", pagado: "Pagado", preparando: "Preparando", enviado: "Enviado", entregado: "Entregado", cancelado: "Cancelado" };
export const METODO: Record<string, string> = { paypal: "PayPal", transferencia: "Transferencia", contra_entrega: "Contra entrega" };
export const VENDIDO = ["pagado", "preparando", "enviado", "entregado"];

/** Enlace de WhatsApp a un teléfono dominicano. */
export function wa(tel: string | undefined | null, texto: string) {
  const t = (tel ?? "").replace(/\D/g, "");
  if (!t) return null;
  return `https://wa.me/${t.length === 10 ? "1" + t : t}?text=${encodeURIComponent(texto)}`;
}
export const fecha = (s: string) => new Date(s).toLocaleDateString("es-DO", { day: "numeric", month: "short", year: "numeric" });
export const porFacturar = (p: Pedido) => !!p.cliente.comprobante && !p.ncf && p.estado !== "cancelado";
