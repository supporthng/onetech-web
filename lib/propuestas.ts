/** Propuestas por WhatsApp de cada sistema: textos y materiales. Los enlaces pasan por /p/<código>/<qué>, que cuenta quién los abre. */
export type SistemaId = "onetech" | "factpos" | "facthome" | "fumipos" | "prezcio";
export type Que = "video" | "presentacion" | "web" | "hablar";

export const CONTACTO_NOMBRE = "Onessis De Leon";
export const WEB_PRODUCTOS = "https://www.onetechrd.com/#productos";

/** Web y redes de Onetech, a la vista en cada propuesta. */
const REDES = `🌐 Página web: https://www.onetechrd.com
📸 Instagram: https://www.instagram.com/onetechrd
📘 Facebook: https://www.facebook.com/onessistechnology`;

type Sistema = {
  id: SistemaId; nombre: string; color: string; dias: number;
  video: string; presentacion: string; previaVideo: string; previaPresentacion: string;
  descripcion: string; plantilla: string;
};

const base = "https://www.onetechrd.com/materiales";

const cierre = (nombre: string, dias: number, otros: string) => `🎬 Vea el video (1 minuto):
{video}

📊 Presentación con planes y precios:
{presentacion}

🌐 Conozca nuestros demás productos (${otros}):
{web}

${REDES}

Puede probarlo *gratis por ${dias} días*. ¿Le gustaría que coordinemos una demostración esta semana?

📲 *Solicite información* por WhatsApp:
{hablar}`;

const lista = (v: string[]) => v.map((x) => `✅ ${x}`).join("\n");

export const SISTEMAS: Sistema[] = [
  {
    // Presentación de la empresa con todos los sistemas, para cuando el cliente aún no sabe cuál necesita
    id: "onetech", nombre: "Onetech", color: "#2DD4BF", dias: 15,
    video: `${base}/video-onetech-horizontal.mp4`, presentacion: `${base}/presentacion-onetech.pdf`,
    previaVideo: `${base}/onetech-video.jpg`, previaPresentacion: `${base}/presentacion-onetech.jpg`,
    descripcion: "Software dominicano para vender, facturar con e-CF y controlar tu negocio: FactPOS, FactHome, FactServi y Prezcio.",
    plantilla: `¡Hola {nombre}! 👋 Le saluda {contacto}, de Onetech.

Somos una empresa dominicana de tecnología, desde 2016. Hacemos sistemas para que su negocio venda, facture con *e-CF ante la DGII* y se controle desde el celular:

🛒 *FactPOS*: punto de venta para colmados, minimarkets, supermercados, farmacias, bares y tiendas. Facturación electrónica desde *RD$25 al día*.
🛋️ *FactHome*: ventas a crédito, cobranza y entregas para mueblerías y tiendas de electrodomésticos.
🧰 *FactServi*: rutas, técnicos, constancias y cobros para empresas de servicios.
🏷️ *Prezcio*: verificadores de precios en pantalla para tiendas y supermercados.

Todos funcionan aunque se vaya el internet, con soporte en español por WhatsApp. También instalamos equipos: computadoras, impresoras, lectores y redes.

📊 Presentación con todos los sistemas:
{presentacion}

🎬 Conózcanos en menos de un minuto:
{video}

${REDES}

Puede probar cualquiera *gratis por 15 días*. ¿Me cuenta a qué se dedica su negocio y le recomiendo el ideal?

📲 *Solicite información* por WhatsApp:
{hablar}`,
  },
  {
    id: "factpos", nombre: "FactPOS", color: "#60A5FA", dias: 15,
    video: `${base}/factpos-promo.mp4`, presentacion: `${base}/presentacion-factpos.pdf`,
    previaVideo: `${base}/factpos-video.jpg`, previaPresentacion: `${base}/presentacion-factpos.jpg`,
    descripcion: "Punto de venta y facturación electrónica e-CF.",
    plantilla: `¡Hola {nombre}! 👋 Le saluda {contacto}, de Onetech.

Le presento *FactPOS*: el punto de venta que pone su caja a cobrar en segundos, le quita el dolor de cabeza de la facturación electrónica y le dice cuánto gana cada día. Ideal para minimarkets, licorerías, supermercados y tiendas.

Con FactPOS usted puede:
${lista([
  "Cobrar rápido: escáner, pago mixto y ventas en pausa",
  "Facturar con e-CF ante la DGII desde la misma caja",
  "Tener el inventario al día, con el costo y la ganancia de cada producto",
  "Aplicar ofertas, 2x1 y precios por cliente de forma automática",
  "Seguir vendiendo aunque se caiga el internet",
  "Controlar varias sucursales, cuadres de caja y permisos con PIN",
  "Manejar su negocio desde donde esté: revise su inventario y sus ventas desde el celular o la computadora, todo en uno",
])}

${cierre("FactPOS", 15, "FactServi y Prezcio")}`,
  },
  {
    id: "fumipos", nombre: "FactServi", color: "#5EEAD4", dias: 15,
    video: `${base}/fumipos-promo.mp4`, presentacion: `${base}/presentacion-fumipos.pdf`,
    previaVideo: `${base}/fumipos-video.jpg`, previaPresentacion: `${base}/presentacion-fumipos.jpg`,
    descripcion: "Rutas, técnicos, constancias y facturación para empresas de servicios.",
    plantilla: `¡Hola {nombre}! 👋 Le saluda {contacto}, de Onetech.

Le presento *FactServi*: sus rutas, sus técnicos y sus cobros bajo control desde el celular. Se acabaron las constancias perdidas, los servicios olvidados y los cobros que se escapan.

Con FactServi usted puede:
${lista([
  "Organizar rutas, agenda y servicios recurrentes por técnico",
  "Darle a cada técnico su app en el celular, aunque no tenga internet",
  "Entregar constancias con lo aplicado y la firma del cliente",
  "Cotizar, facturar con e-CF y llevar las cuentas por cobrar",
  "Controlar estaciones, productos aplicados e inventario",
  "Manejar su negocio desde donde esté: revise servicios, cobros y técnicos desde el celular o la computadora, todo en uno",
])}

${cierre("FactServi", 15, "FactPOS y Prezcio")}`,
  },
  {
    id: "facthome", nombre: "FactHome", color: "#E9A23B", dias: 15,
    video: `${base}/facthome-promo.mp4`, presentacion: `${base}/presentacion-facthome.pdf`,
    previaVideo: `${base}/facthome-video.jpg`, previaPresentacion: `${base}/presentacion-facthome.jpg`,
    descripcion: "Ventas a crédito, cobranza, entregas y facturación para mueblerías y tiendas de electrodomésticos.",
    plantilla: `¡Hola {nombre}! 👋 Le saluda {contacto}, de Onetech.

Le presento *FactHome*: el sistema para mueblerías y tiendas de electrodomésticos que venden a crédito. Se acabaron las cuotas en libretas, los abonos perdidos y la mora que nadie cobra.

Con FactHome usted puede:
${lista([
  "Vender de contado o a plazos, con planes por meses, quincenas o semanas",
  "Saber quién debe, cuánto y desde cuándo: mora y clientes atrasados a la vista",
  "Organizar rutas de cobro y darle al cobrador su app",
  "Programar entregas con firma del cliente, números de serie y garantías",
  "Facturar con e-CF y seguir vendiendo aunque se vaya el internet",
  "Llevar el inventario por sucursal, compras y traspasos",
])}

${cierre("FactHome", 15, "FactPOS, FactServi y Prezcio")}`,
  },
  {
    id: "prezcio", nombre: "Prezcio", color: "#FFD23F", dias: 15,
    video: `${base}/prezcio-promo.mp4`, presentacion: `${base}/presentacion-prezcio.pdf`,
    previaVideo: `${base}/prezcio-video.jpg`, previaPresentacion: `${base}/presentacion-prezcio.jpg`,
    descripcion: "Verificadores de precios para tiendas y supermercados.",
    plantilla: `¡Hola {nombre}! 👋 Le saluda {contacto}, de Onetech.

Le presento *Prezcio*: verificadores de precios para que sus clientes vean el precio correcto en cada pasillo, sin preguntarle a nadie, y compren con confianza.

Con Prezcio usted puede:
${lista([
  "Que el cliente escanee y vea el precio al instante en pantalla",
  "Usar tableta, teléfono o PC, aun sin internet",
  "Cargar los precios desde Excel, Google Sheets o directo de su sistema, y que se actualicen solos",
  "Mostrar ofertas en pantalla con su logo y sus colores",
  "Controlar equipos y sucursales desde un solo panel, en el celular o la computadora",
])}

${cierre("Prezcio", 15, "FactPOS y FactServi")}`,
  },
];

export const sistema = (id: string) => SISTEMAS.find((s) => s.id === id);

/** El mensaje listo para enviar: nombre (o saludo sin nombre) y los enlaces de esta propuesta. */
export function completar(texto: string, o: { nombre: string; codigo: string; sitio: string }) {
  const n = o.nombre.trim();
  const e = (q: Que) => `${o.sitio}/p/${o.codigo}/${q}`;
  return (n ? texto.replaceAll("{nombre}", n) : texto.replace(/ ?\{nombre\}/g, ""))
    .replaceAll("{contacto}", CONTACTO_NOMBRE)
    .replaceAll("{video}", e("video")).replaceAll("{presentacion}", e("presentacion"))
    .replaceAll("{web}", e("web")).replaceAll("{hablar}", e("hablar"));
}
