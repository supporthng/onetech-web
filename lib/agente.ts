import "server-only";
import { CONTACTO, DIRECCION, EMPRESA, EQUIPOS, MESES_ANUAL, PRODUCTOS, SOPORTE_ANUAL, TASA, type Nivel, rutaDe } from "@/lib/datos";
import { PREGUNTAS, PRUEBA } from "@/lib/contenido-producto";
import { publico, rd } from "@/lib/tienda";

/** Lo que el agente sabe: sale de los mismos datos que la web, así no se desactualiza. */
const dinero = (v: number | null | undefined) => (v == null ? "se cotiza" : rd(v));
const nivel = (n: Nivel) => n.porDia
  ? `   - ${n.nombre} (FactPOS Lite): desde RD$ ${n.porDia} al día, equivale a ${dinero(Math.round((n.precios.anual ?? 0) / 12))} al mes, solo pago anual (${dinero(n.precios.anual)} al año, contrato de 1 año). ${n.incluye}. Trae: ${(n.funciones ?? []).join(", ")}.`
  : `   - ${n.nombre}: ${dinero(n.precios.mensual)}/mes, ${dinero(n.precios.anual)}/año${n.precios.unico ? `, pago único ${dinero(n.precios.unico)}` : ""}. ${n.incluye}`;

/** Qué sistemas se mencionan (por nombre o por tipo de negocio), para darle a Valeria solo la información que hace falta. */
const SEÑALES: Record<string, RegExp> = {
  factpos: /fact\s*pos|colmado|supermercado|super\b|minimarket|licorer|abarrot|ferreter|farmacia|bar\b|drink|discoteca|restaurante|cafeter|comida|caja|punto de venta|pos\b|autolavado|car ?wash|detailing|tienda/i,
  facthome: /fact\s*home|muebler|mueble|electrodom|departamento|cr[eé]dito|cuotas?|financiamiento|cobranza/i,
  fumipos: /fumi\s*pos|fumig|plaga|t[eé]cnico|limpieza|mantenimiento|instalaci[oó]n|taller|servicio a domicilio|rutas?\b|agenda/i,
  prezcio: /prezcio|presio|verificador|consulta(r)? (de )?precios?|escane|lector de precios/i,
};
export function productosEn(texto: string): string[] {
  return Object.entries(SEÑALES).filter(([, re]) => re.test(texto)).map(([slug]) => slug);
}

/** Toda la información de Onetech. Con «foco», solo los sistemas de los que se habla van completos (funciones, planes,
 *  preguntas frecuentes); los demás van resumidos en dos líneas, para gastar menos y responder más rápido. */
export function conocimiento(foco?: string[] | null) {
  const productos = PRODUCTOS.map((p) => {
    if (foco && !foco.includes(p.slug)) {
      const precios = [...(p.ediciones ?? []).map((e) => e.precios.mensual), ...(p.niveles ?? []).map((n) => n.precios.mensual)].filter((x): x is number => typeof x === "number" && x > 0);
      return [`## ${p.nombre} — ${p.titulo}`, p.para, `${precios.length ? `Desde ${dinero(Math.min(...precios))}/mes. ` : ""}Prueba gratis: ${PRUEBA[p.slug]} días. Web: https://www.onetechrd.com/${rutaDe(p)}`,
        "(Resumen. Si preguntan por este sistema, usa solo lo de arriba y pregunta por su negocio; no inventes funciones, planes ni precios.)"].join("\n");
    }
    const l = [`## ${p.nombre} — ${p.titulo}`, p.para, `Prueba gratis: ${PRUEBA[p.slug]} días. Web: https://www.onetechrd.com/${rutaDe(p)}`, "Funciones:", ...p.funciones.map((f) => `- ${f}`)];
    if (p.ramas?.items.length) l.push(`${p.ramas.titulo}: ${p.ramas.nota}`, ...p.ramas.items.map((r) => `- ${r.nombre}: ${r.texto}`));
    if (p.incluyeTodos?.length) l.push(`Todos los planes incluyen: ${p.incluyeTodos.join("; ")}.`);
    if (p.ediciones?.length) {
      l.push("Ediciones y planes (precio por sucursal):");
      for (const e of p.ediciones) {
        l.push(` * ${e.nombre}: desde ${dinero(e.precios.mensual)}/mes`);
        for (const n of e.niveles ?? []) l.push(nivel(n));
      }
    } else if (p.niveles?.length) {
      l.push(`Planes (${p.porNegocio ? "precio por negocio" : "precio por sucursal"}):`);
      for (const n of p.niveles) l.push(nivel(n));
    }
    if (p.extras?.length) l.push("Adicionales: " + p.extras.map((x) => `${x.nombre} ${rd(x.mensual)}/mes por ${x.unidad}`).join("; ") + ".");
    if (p.notaPrecios) l.push(`Nota de precios: ${p.notaPrecios}`);
    if (p.slug === "facthome") l.push("La instalación de FactHome tiene un costo adicional (se cotiza). FactHome reemplaza a la antigua edición FactPOS Mueblería: los clientes que ya la tienen siguen igual.");
    if (p.slug === "factpos") l.push("La instalación de FactPOS tiene un costo adicional (se cotiza). El verificador de precios y la consulta de precios desde el celular vienen del plan Pro en adelante.");
    const faq = PREGUNTAS[p.slug] ?? [];
    if (faq.length) l.push("Preguntas frecuentes:", ...faq.map(([q, a]) => `P: ${q}\nR: ${a}`));
    return l.join("\n");
  });
  return [
    `# ${EMPRESA.nombre} (${EMPRESA.marca}) — empresa dominicana desde ${EMPRESA.desde}. ${EMPRESA.eslogan}`,
    `Contacto: WhatsApp ${CONTACTO.whatsapp ? `+${CONTACTO.whatsapp}` : "809-835-5499"} · ${CONTACTO.correo} · https://www.onetechrd.com · Oficina: ${DIRECCION.calle}, ${DIRECCION.ciudad}`,
    `Pagos: en pesos dominicanos (RD$). Pago anual = 12 meses por el precio de ${MESES_ANUAL} (un mes gratis). Licencia de pago único: incluye el primer año de soporte y actualizaciones; luego ${rd(SOPORTE_ANUAL)} al año (opcional). En línea se paga con PayPal, que cobra el equivalente en US$ (tasa ${TASA}).`,
    "Servicios: " + EQUIPOS.map((e) => `${e.titulo} (${e.texto})`).join("; ") + "; software a la medida, soporte técnico y redes.",
    ...productos,
  ].join("\n\n");
}

/** Equipos de la tienda en línea (si está activa), para recomendar y dar precios. */
export async function equiposTienda(texto: string) {
  const s = publico();
  const { data: aj } = await s.from("tienda_ajustes").select("abierta").eq("id", 1).maybeSingle();
  if (!aj?.abierta) return { tienda: "La tienda en línea todavía no está abierta: los equipos se cotizan por WhatsApp.", productos: [] };
  const palabras = texto.toLowerCase().split(/\s+/).filter((w) => w.length > 2).slice(0, 4);
  let q = s.from("productos").select("nombre, marca, resumen, precio, precio_antes, existencia, garantia, slug").eq("activo", true).limit(8);
  if (palabras.length) q = q.or(palabras.map((w) => `nombre.ilike.%${w.replace(/[%,()]/g, "")}%,resumen.ilike.%${w.replace(/[%,()]/g, "")}%`).join(","));
  const { data } = await q;
  return {
    tienda: "https://www.onetechrd.com/tienda",
    productos: (data ?? []).map((p) => ({ nombre: p.nombre, marca: p.marca, resumen: p.resumen, precio: rd(p.precio), antes: p.precio_antes ? rd(p.precio_antes) : null, disponible: p.existencia > 0 ? "en existencia" : "por pedido (se encarga al proveedor; se confirma la entrega por WhatsApp)", garantia: p.garantia, enlace: `https://www.onetechrd.com/tienda/${p.slug}` })),
  };
}

/** Aviso por correo al equipo de ventas (mismo destino que los pedidos de la tienda). */
export async function avisarVentas(asunto: string, html: string) {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) return;
  const { data: aj } = await publico().from("tienda_ajustes").select("avisar_a").eq("id", 1).maybeSingle();
  const para = (aj as { avisar_a?: string } | null)?.avisar_a || CONTACTO.correo;
  if (!para) return;
  await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${clave}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.AVISOS_DESDE || "Onetech <tienda@onetechrd.com>", to: [para], subject: asunto, html }),
  }).catch(() => {});
}
