/**
 * Capturas reales de los productos, tomadas del sistema original con sus datos de demostración
 * (inventados, sin información de clientes). No usar aquí imágenes generadas por IA.
 * Se sirven desde public/marketing/capturas.
 */
type Captura = { producto: string; archivo: string; palabras: string[] };

const CATALOGO: Captura[] = [
  { producto: "FactPOS", archivo: "factpos-caja-venta.jpg", palabras: ["caja", "venta", "vender", "cobro", "rapid", "escane", "oferta", "2x1", "fila"] },
  { producto: "FactPOS", archivo: "factpos-cobro-ecf.jpg", palabras: ["e-cf", "ecf", "factura", "facturacion", "dgii", "ncf", "comprobante", "fiscal", "cobra"] },
  { producto: "FactPOS", archivo: "factpos-productos.jpg", palabras: ["inventario", "producto", "existencia", "margen", "costo", "precio"] },
  { producto: "FactPOS", archivo: "factpos-resumen.jpg", palabras: ["reporte", "resumen", "control", "utilidad", "ganancia", "sucursal", "dia", "negocio"] },
  { producto: "FactHome", archivo: "facthome-venta-financiada.jpg", palabras: ["financ", "credito", "cuota", "plazo", "inicial", "vende"] },
  { producto: "FactHome", archivo: "facthome-planes.jpg", palabras: ["plan", "interes", "simulador", "mora", "semana", "quincena", "mes"] },
  { producto: "FactHome", archivo: "facthome-catalogo.jpg", palabras: ["catalogo", "mueble", "inventario", "producto", "electro", "comedor", "sala", "colchon"] },
  { producto: "FactServi", archivo: "fumipos-rutas.jpg", palabras: ["ruta", "tecnico", "servicio", "visita", "agenda", "programa", "dia"] },
  { producto: "FactServi", archivo: "fumipos-clientes.jpg", palabras: ["cliente", "sucursal", "frecuencia", "contrato", "cartera"] },
  { producto: "FactServi", archivo: "fumipos-inicio.jpg", palabras: ["control", "gestion", "todo", "sistema", "oficina", "factura", "inventario", "flotilla"] },
  { producto: "FactServi", archivo: "fumipos-mapa.jpg", palabras: ["mapa", "ubicacion", "zona", "region", "recorrido", "gps"] },
  { producto: "Prezcio", archivo: "prezcio-tablero.jpg", palabras: ["consulta", "reporte", "control", "sucursal", "estadistica", "lector"] },
  { producto: "Prezcio", archivo: "prezcio-verificador.jpg", palabras: ["pantalla", "verificador", "oferta", "precio", "escane", "cliente", "consulta tu"] },
];

const normalizar = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** La captura que mejor corresponde al mensaje; si ninguna palabra coincide, la primera del producto. */
export function elegirCaptura(producto: string, tema: string, variante = 0): string | undefined {
  const propias = CATALOGO.filter(c => c.producto === producto);
  if (!propias.length) return undefined;
  const t = normalizar(tema);
  const puntuadas = propias.map(c => ({ c, puntos: c.palabras.filter(p => t.includes(p)).length })).sort((a, b) => b.puntos - a.puntos);
  const elegida = puntuadas[0].puntos > 0 ? puntuadas[0].c : propias[Math.floor(variante / 5) % propias.length];
  return elegida.archivo;
}

/** Descarga la captura desde el propio sitio (en Vercel, public/ no está en el disco de la función). */
export async function capturaMarketing(origen: string, producto: string, tema: string, variante = 0): Promise<{ datos: Uint8Array; tipo: string } | undefined> {
  const archivo = elegirCaptura(producto, tema, variante);
  if (!archivo) return undefined;
  try {
    const r = await fetch(new URL(`/marketing/capturas/${archivo}`, origen), { cache: "force-cache" });
    if (!r.ok) return undefined;
    const datos = new Uint8Array(await r.arrayBuffer());
    return datos.length > 1000 ? { datos, tipo: "image/jpeg" } : undefined;
  } catch {
    return undefined;
  }
}
