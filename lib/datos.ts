import { RUBROS_SERVI } from "@/lib/rubros-servi";
// Contenido del sitio de Onetech. Cambia aquí los textos, contactos y precios.

export const EMPRESA = {
  nombre: "Onessis Technology Group",
  marca: "Onetech",
  desde: 2016,
  eslogan: "Ingeniería para negocios que crecen.",
};

/** Contacto. Deja en null lo que todavía no tengas: el sitio lo oculta. */
/** Oficina (sale en el pie de página, en los datos para Google y la conoce Valeria). */
export const DIRECCION = { calle: "Av. Abraham Lincoln 1069", ciudad: "Santo Domingo", region: "Distrito Nacional" };

export const CONTACTO: { whatsapp: string | null; correo: string | null } = {
  whatsapp: "18098355499", // ej. "18095551234" (solo números, con código de país)
  correo: "ventas@onetechrd.com",
};

export type Periodo = "mensual" | "anual" | "unico";
export const PERIODOS: { id: Periodo; nombre: string; nota: string }[] = [
  { id: "mensual", nombre: "Mensual", nota: "por mes" },
  { id: "anual", nombre: "Anual", nota: "por año" },
  { id: "unico", nombre: "Pago único", nota: "un solo pago" },
];

/** `incluidoEn`: niveles cuyo plan ya trae el servicio (no se cobra aparte). */
export type Extra = { id: string; nombre: string; texto: string; mensual: number; unidad: string; max: number; incluidoEn?: string[] };

/** ¿Este nivel ya trae el servicio en su plan? */
export const extraIncluido = (x: Extra, nivel: string | null | undefined) => !!nivel && !!x.incluidoEn?.includes(nivel);

type Planes = { mensual: string | null; anual: string | null };

/** Nivel de un plan (Básico, Pro, Empresarial): cambia límites y soporte, no las funciones. */
export type Nivel = {
  id: string; nombre: string; incluye: string; precios: Record<Periodo, number | null>; planes: Planes;
  /** Lo que trae este nivel, si no son las funciones de todo el sistema (FactPOS Lite trae menos). */
  funciones?: string[];
  /** Enganche en pesos al día (FactPOS Lite: RD$ 25). */
  porDia?: number;
  /** Máximo de sucursales que se pueden comprar con este nivel. */
  maxSucursales?: number;
};

export type Edicion = {
  id: string;
  nombre: string;
  precios: Record<Periodo, number | null>;
  planes: Planes;
  niveles?: Nivel[];
};

/** Precio en RD$ por sucursal: mensual, anual y pago único. Los planes de PayPal se agregan cuando existan. */
const P = (mensual: number, anual: number, unico: number) => ({ precios: { mensual, anual, unico }, planes: { mensual: null, anual: null } as Planes });

/** Redondea a precios que terminan en 90 (RD$ 2,890) o en 900 para el pago único (RD$ 66,900). */
const r90 = (v: number) => Math.round(v / 100) * 100 - 10;
const r900 = (v: number) => Math.round(v / 1000) * 1000 - 100;

/** Lo que limita cada nivel. FactPOS cuenta cajas por sucursal; FactServi cuenta equipos (PC, teléfonos de técnicos). */
const NIVELES_FACTPOS: [string, string, string] = [
  "1 caja por sucursal · soporte por WhatsApp y correo en horario laboral",
  "Hasta 3 cajas por sucursal · verificador de precios y consulta de precios desde el celular · soporte prioritario",
  "Cajas sin límite · verificador de precios y consulta desde el celular · soporte prioritario y capacitación de tu personal",
];
const NIVELES_FUMIPOS: [string, string, string] = [
  "Hasta 2 equipos (PC o teléfonos de técnicos) · soporte por WhatsApp y correo en horario laboral",
  "Hasta 5 equipos · soporte prioritario",
  "Equipos sin límite · soporte prioritario y capacitación de tu personal",
];


/**
 * FactPOS Lite (plan «Emprendedores»): todo en una computadora, solo pago anual con contrato de 1 año.
 * El enganche es «desde 25 pesos al día»: RD$ 9,125 al año (25 × 365), tratado como los demás precios de la web.
 * En FactPOS el plan se reconoce por el nombre «Emprendedores» (250 e-CF al mes, 3 usuarios, 1 sucursal y 1 caja).
 */
export const LITE: Nivel = {
  id: "emprendedores",
  nombre: "Emprendedores",
  incluye: "FactPOS Lite · todo en una computadora: 1 sucursal y 1 caja · hasta 250 comprobantes e-CF al mes (las facturas sin comprobante no tienen límite) · 1 administrador y 2 usuarios · contrato anual",
  precios: { mensual: null, anual: 25 * 365, unico: null },
  planes: { mensual: null, anual: null },
  porDia: 25,
  maxSucursales: 1,
  funciones: [
    "Ventas y facturación con e-CF y NCF ante la DGII",
    "Cotizaciones y facturas por cobrar",
    "Productos e inventario con ajustes",
    "Compras a suplidores",
    "Clientes y cuentas por cobrar",
    "Cierre de caja impreso",
    "Tus ventas y reportes en el celular",
    "Sigue vendiendo sin internet",
    "Respaldo diario de tu información",
    "Actualizaciones y soporte",
  ],
};

/** Pago anual en todos los sistemas: 12 meses por el precio de 11 (un mes gratis). */
export const MESES_ANUAL = 11;

/**
 * FactPOS Discoteca Lite: el plan Emprendedores de la edición Discoteca, con solo las funciones básicas de la discoteca.
 * Cuesta RD$ 1,690 al mes (no los 25 pesos al día de Lite): usa más de un equipo, porque las meseras y la barra trabajan con sus terminales.
 * En FactPOS la edición Discoteca sube el tope de usuarios a 10 (caja, puerta, barra y meseras) y deja armar las terminales.
 */
export const LITE_DISCOTECA: Nivel = {
  ...LITE,
  incluye: "FactPOS Discoteca Lite · una computadora como servidor y caja, más las terminales de meseras y barra (celular o tableta) · 1 sucursal y 1 caja · hasta 250 comprobantes e-CF al mes (las facturas sin comprobante no tienen límite)",
  // Precio propio de la discoteca (más funciones y varios equipos): RD$ 1,690 al mes; anual = 11 meses.
  precios: { mensual: 1690, anual: 1690 * MESES_ANUAL, unico: null },
  porDia: undefined,
  funciones: [
    "Plano del salón con mesas y muebles, cuenta de la mesera y comanda a la barra",
    "Pre-cuenta y cobro en caja, con propina",
    "Botellas guardadas, pulseras de consumo y reservas con depósito",
    ...LITE.funciones!.filter((f) => !f.startsWith("Ventas y facturación")),
    "Ventas y facturación con e-CF y NCF ante la DGII",
  ],
};

/** Nivel de Prezcio: anual = 11 meses (un mes gratis) y sin pago único. null = a medida. */
const nivelPrezcio = (id: string, nombre: string, mensual: number | null, incluye: string): Nivel =>
  ({ id, nombre, incluye, precios: { mensual, anual: mensual == null ? null : mensual * MESES_ANUAL, unico: null }, planes: { mensual: null, anual: null } });

/** Tres niveles a partir del precio Básico: Pro ≈ 1.6× y Empresarial ≈ 2.2×. El anual equivale a 11 meses (un mes gratis). */
function niveles(mensual: number, unico: number, textos: [string, string, string]): { precios: Record<Periodo, number | null>; planes: Planes; niveles: Nivel[] } {
  const nivel = (id: string, nombre: string, f: number, incluye: string): Nivel => {
    const m = f === 1 ? mensual : r90(mensual * f);
    return { id, nombre, incluye, precios: { mensual: m, anual: m * MESES_ANUAL, unico: f === 1 ? unico : r900(unico * f) }, planes: { mensual: null, anual: null } };
  };
  const lista = [
    nivel("basico", "Básico", 1, textos[0]),
    nivel("pro", "Pro", 1.6, textos[1]),
    nivel("empresarial", "Empresarial", 2.2, textos[2]),
  ];
  return { precios: lista[0].precios, planes: lista[0].planes, niveles: lista };
}

export type Producto = {
  slug: "factpos" | "facthome" | "fumipos" | "prezcio";
  /** Dirección de la página si no es el slug (FactServi vive en /factservi; su clave interna sigue siendo «fumipos») */
  ruta?: string;
  nombre: string;
  color: string;
  /** Logo tomado del repositorio de cada sistema. */
  logo: string;
  /** Colores de la marca del sistema, tal como están en su código. */
  paleta: string[];
  titulo: string;
  para: string;
  funciones: string[];
  dominio: string;
  /** Ediciones o tipos de negocio que el sistema maneja (tomado de su código). */
  ramas?: { titulo: string; nota: string; items: { nombre: string; texto: string; edicion?: string; href?: string; pronto?: boolean }[] };
  /** Ediciones con precio propio. Si existen, el precio y el plan salen de la edición elegida. */
  ediciones?: Edicion[];
  /** Precio en RD$ por sucursal. null = por definir (no se puede comprar todavía). */
  precios: Record<Periodo, number | null>;
  /** Plan de suscripción de PayPal (P-XXXX) para mensual y anual. */
  planes: Planes;
  /** Niveles del sistema cuando no tiene ediciones (FactServi, Prezcio). */
  niveles?: Nivel[];
  /** El precio es por negocio (el plan ya incluye sus sucursales), no por sucursal. */
  porNegocio?: boolean;
  /** Formas de cargar los precios (Prezcio). */
  cargaPrecios?: { icono: "excel" | "google" | "conector"; titulo: string; texto: string; nota: string }[];
  /** Lo que traen todos los planes (se lista en cada tarjeta de precio). */
  incluyeTodos?: string[];
  /** Servicios que se suman a cualquier plan (precio mensual en RD$ por unidad). */
  extras?: Extra[];
  /** Nota bajo la tabla de precios; si falta, se usa la general. */
  notaPrecios?: string;
};

export const PRODUCTOS: Producto[] = [
  {
    slug: "factpos",
    nombre: "FactPOS",
    color: "#60A5FA",
    logo: "/productos/factpos.svg",
    paleta: ["#0E1B26", "#2DD4BF", "#60A5FA", "#A3E635", "#FBBF24"],
    titulo: "Punto de venta y gestión",
    para: "Para supermercados, colmados, licorerías y abarrotes, con ediciones para farmacias, bares y restaurantes, y autolavados.",
    funciones: [
      "Cajas rápidas con ofertas, cupones, precios por cliente y ventas en pausa",
      "Facturación electrónica e-CF firmada en la sucursal, con padrón de la DGII",
      "Inventario por sucursal, compras, traspasos y almacén central",
      "Cuadre de caja con conteo ciego, retiros, gastos y cuentas por cobrar",
      "Sigue vendiendo sin internet y sincroniza con la administración central",
      "Maneja tu negocio desde donde estés: inventario y ventas en tu celular o computadora",
    ],
    ramas: {
      titulo: "Ediciones de FactPOS",
      nota: "Un solo instalador para todos: al terminar de instalar eliges el rubro de tu negocio y se muestran solo las funciones que le corresponden. Tu licencia lo confirma.",
      items: [
        { edicion: "base", nombre: "FactPOS", texto: "La base: abarrotes, supermercados, colmados, licorerías y comercios parecidos." },
        { edicion: "farmacia", nombre: "FactPOS Farmacia", texto: "Ubicación en tramería, vencimientos con aviso y venta con receta para farmacias y droguerías." },
        { edicion: "bar-restaurante", nombre: "FactPOS Bar y Restaurante", texto: "Mesas, comandas, cuentas abiertas y propina para bares, restaurantes y discotecas." },
        { edicion: "auto-detailing", nombre: "FactPOS Auto Detailing", texto: "Recepción de vehículos, órdenes de lavado, bahías y comisión por lavado para autolavados." },
        { edicion: "discoteca", nombre: "FactPOS Discoteca", texto: "Puerta con aforo y entradas con QR, mesas y muebles, comandas a la barra, botellas guardadas, pulseras y reservas con depósito, para discotecas y bares nocturnos." },
        { nombre: "FactPOS Peluquería", texto: "Citas por estilista, servicios con comisión y venta de productos para peluquerías, salones de belleza, uñas y spa." },
        { nombre: "FactPOS Barbería", texto: "Turnos sin cita, citas por barbero y comisión por servicio para barberías." },
        { nombre: "FactPOS Gomera", texto: "Neumáticos nuevos y usados por medida, DOT y ubicación, con servicios de reparación por tipo de vehículo." },
        { nombre: "FactPOS Celulares", texto: "Equipos con IMEI y garantía, venta a cuotas con cobranza y servicio técnico para tiendas de celulares y electrónica." },
        { nombre: "FactPOS Ferretería", texto: "Cotizaciones, venta a crédito a contratistas y entregas a la obra con chofer y hoja de ruta." },
        { nombre: "FactPOS Boutique", texto: "Ropa, zapatos, carteras y accesorios por modelo, talla y color, con etiquetas de código de barras y apartados con abonos." },
        { nombre: "FactPOS Lavandería", texto: "Recibo de ropa con ticket numerado, lavado por prenda o por libra, fecha de entrega y aviso por WhatsApp cuando está lista." },
      ],
    },
    // Precio de cada edición en RD$ por sucursal, con sus niveles Básico, Pro y Empresarial.
    ediciones: [
      // La edición base suma FactPOS Lite (Emprendedores) antes de Básico; su precio de edición sigue siendo el de Básico.
      ((b) => ({ id: "base", nombre: "FactPOS", ...b, niveles: [LITE, ...b.niveles] }))(niveles(1490, 35900, NIVELES_FACTPOS)),
      { id: "farmacia", nombre: "FactPOS Farmacia", ...niveles(2290, 50900, NIVELES_FACTPOS) },
      { id: "bar-restaurante", nombre: "FactPOS Bar y Restaurante", ...niveles(2490, 55900, NIVELES_FACTPOS) },
      { id: "auto-detailing", nombre: "FactPOS Auto Detailing", ...niveles(1790, 40900, NIVELES_FACTPOS) },
      // Discoteca: más cara que Bar y Restaurante (misma base de mesas y comandas, más puerta, reservas, botellas, promotores y varios equipos);
      // suma su versión Lite (Emprendedores, RD$ 1,690) antes de Básico.
      ((b) => ({ id: "discoteca", nombre: "FactPOS Discoteca", ...b, niveles: [LITE_DISCOTECA, ...b.niveles] }))(niveles(2990, 66900, NIVELES_FACTPOS)),
    ],
    dominio: "factpos.app",
    incluyeTodos: ["Tu negocio desde el celular o la computadora: inventario, ventas y reportes", "Caja rápida: escáner, pago mixto y ventas en pausa", "Facturación electrónica e-CF ante la DGII", "Ofertas, cupones y precios por cliente", "Inventario por sucursal, lotes y vencimientos", "Compras, traspasos y conteos de inventario", "Clientes con crédito y cuentas por cobrar", "Cuadre de caja con conteo ciego", "Vendedores desde PC o teléfono Android", "Sigue vendiendo sin internet", "Reportes y panel de ventas por sucursal", "Actualizaciones y soporte"],
    precios: { mensual: 1490, anual: 1490 * MESES_ANUAL, unico: 35900 },
    planes: { mensual: null, anual: null },
  },
  {
    slug: "facthome",
    nombre: "FactHome",
    color: "#E9A23B",
    logo: "/productos/facthome.svg",
    paleta: ["#0F2744", "#1559B5", "#E9A23B", "#F7F0E6"],
    titulo: "El ERP para mueblerías y tiendas por departamento",
    para: "Ventas de contado y a crédito, cobranza, entregas e inventario, y también cuentas por pagar, bancos, contabilidad y nómina: todo el negocio en un solo sistema, en la nube y en cada tienda.",
    funciones: [
      "Venta a plazos con planes de financiamiento por meses, quincenas o semanas",
      "Evaluación de crédito con puntaje e historial del cliente antes de aprobar",
      "Centro de cobranzas: rutas, app del cobrador, mora, prioridades y clientes atrasados",
      "Entregas programadas con firma del cliente, números de serie y garantías",
      "Facturación electrónica e-CF firmada en la tienda, NCF serie B y padrón de la DGII",
      "Inventario por sucursal, almacén central, compras y traspasos",
      "Cuentas por pagar: compras a crédito, vencimientos y pagos a proveedores",
      "Bancos, transferencias, caja chica y conciliación con el estado del banco",
      "Contabilidad automática: cada venta, cobro, compra y pago hace su asiento; balance y estado de resultados",
      "Formatos 606, 607 y 608 listos para la Oficina Virtual de la DGII",
      "Nómina con TSS e ISR, volantes, regalía pascual y liquidación de prestaciones",
      "Sigue vendiendo sin internet y sincroniza con la administración central",
    ],
    dominio: "facthome.app",
    incluyeTodos: ["Tu negocio desde el celular o la computadora", "Caja rápida con catálogo y fotos de productos", "Venta a plazos y planes de financiamiento", "Solicitud y evaluación de crédito, y contratos", "Cobranza, rutas de cobro y app del cobrador", "Entregas con firma, series y garantías", "Facturación electrónica e-CF y NCF ante la DGII", "Inventario por sucursal y almacén central", "Cotizaciones y apartados", "Cuentas por pagar, bancos y caja chica", "Contabilidad, balance general y estado de resultados", "Formatos 606, 607 y 608", "Nómina, TSS, ISR y regalía pascual", "Roles por puesto: gerente, cobros, cobrador, vendedor y contabilidad", "Sigue vendiendo sin internet", "Reportes por sucursal", "Actualizaciones y soporte"],
    ...niveles(3490, 79900, NIVELES_FACTPOS),
  },
  {
    slug: "fumipos",
    ruta: "factservi",
    nombre: "FactServi",
    color: "#5EEAD4",
    logo: "/productos/factservi.svg",
    paleta: ["#0B2530", "#5EEAD4", "#2DD4BF", "#0F766E"],
    titulo: "Gestión para empresas de servicios",
    para: "Fumigación, aire acondicionado, agua en botellones, limpieza, piscinas, mantenimiento, instalaciones, talleres y más: cada rubro llega listo.",
    funciones: [
      "Rutas, agenda, servicios recurrentes y asignación por técnico",
      "App del técnico que funciona sin internet",
      "Cotizaciones, contratos, facturación e-CF y cuentas por cobrar",
      "Equipos de clientes, órdenes de taller, proyectos y garantías",
      "Inventario, compras, flotilla, reportes y DGII 606, 607 y 608",
    ],
    ramas: {
      titulo: "Un FactServi para cada rubro",
      nota: "Al instalarlo eliges a qué se dedica tu negocio y FactServi llega listo: sus servicios, frecuencias, checklists, documentos y menú. Los nombres y los módulos los ajustas tú.",
      items: RUBROS_SERVI.map((r) => ({ nombre: r.nombre, texto: r.gancho, href: `/factservi/${r.ruta}`, pronto: !r.activo })),
    },
    dominio: "factservi.app",
    incluyeTodos: ["Administración desde el celular", "Rutas por región y técnico, con agenda del día", "Servicios recurrentes: cada N días, semanas o meses", "App del técnico que funciona sin internet", "Recordatorios al cliente por WhatsApp", "Clientes con varias sucursales", "Garantías automáticas y reprogramación de visitas", "Cotizaciones, contratos y facturación e-CF", "Importa tus clientes desde Excel", "Inventario, flotilla y reportes DGII", "Actualizaciones y soporte"],
    ...niveles(2190, 49900, NIVELES_FUMIPOS),
  },
  {
    slug: "prezcio",
    nombre: "Prezcio",
    color: "#FFD23F",
    logo: "/productos/prezcio.svg",
    paleta: ["#0B1F33", "#1D4470", "#FFD23F", "#FFB81C"],
    titulo: "Verificadores de precios",
    para: "Para tiendas y supermercados, por suscripción con 15 días de prueba.",
    funciones: [
      "El cliente escanea y ve el precio al instante en pantalla",
      "Funciona en tableta, teléfono o PC, aun sin internet",
      "Precios desde Excel, Google Sheets o SQL Server, actualizados solos",
      "Pantalla con tu logo y colores, en horizontal o vertical",
      "Equipos y sucursales controlados desde un solo panel",
    ],
    dominio: "prezcio.app",
    cargaPrecios: [
      { icono: "excel", titulo: "Excel o CSV", texto: "Sube tu lista de precios en Excel (.xlsx) o CSV desde el panel. Eliges qué columna es el código, el nombre y el precio.", nota: "Cuando quieras · sin instalar nada" },
      { icono: "google", titulo: "Google Sheets o Drive", texto: "Conecta una hoja de Google o un Excel guardado en Drive. Cambias el precio en la hoja y Prezcio lo toma solo.", nota: "Se actualiza solo cada 15 minutos" },
      { icono: "conector", titulo: "Directo de tu sistema", texto: "El Conector de Prezcio lee los precios de la base de datos de tu sistema de facturación: SQL Server, MySQL o MariaDB, PostgreSQL y Firebird.", nota: "Automático · las claves de tu base no salen de tu PC" },
    ],
    incluyeTodos: ["Administración desde el celular", "Carga de precios por Excel, Google Sheets o directo de tu sistema", "Ofertas en pantalla por día y hora", "Funciona sin internet", "Usuarios con permisos por sucursal", "Reporte de productos consultados", "Actualizaciones y soporte"],
    // Los mismos planes de la propuesta y la cotización de Prezcio: precio por negocio, el plan incluye lectores y sucursales.
    porNegocio: true,
    precios: { mensual: 1990, anual: 1990 * MESES_ANUAL, unico: null },
    planes: { mensual: null, anual: null },
    niveles: [
      nivelPrezcio("basico", "Básico", 1990, "Hasta 2 lectores · 1 sucursal · 3 usuarios · 1 PC con la app. Para el colmado o la tienda pequeña."),
      nivelPrezcio("negocio", "Negocio", 3490, "4 lectores · 2 sucursales · 5 usuarios · 2 PC. Para el supermercado o la farmacia con varios pasillos."),
      nivelPrezcio("profesional", "Profesional", 7990, "10 lectores · 5 sucursales · 10 usuarios · 3 PC. Para cadenas con varias sucursales."),
      nivelPrezcio("empresarial", "Empresarial", null, "Lectores, sucursales y usuarios sin límite · 5 PC. Desde 11 lectores o 6 sucursales: se cotiza a tu medida."),
    ],
    extras: [
      { id: "lector", nombre: "Lector adicional", texto: "Agrega lectores a tu plan sin cambiar de plan.", mensual: 750, unidad: "lector", max: 20 },
      { id: "movil", nombre: "Consulta desde el celular", texto: "Un código QR por sucursal: el cliente escanea y ve el precio en su teléfono, con tu marca y sin instalar nada.", mensual: 990, unidad: "sucursal", max: 20, incluidoEn: ["negocio", "profesional", "empresarial"] },
    ],
    notaPrecios: "Pago anual: 12 meses por el precio de 11 (un mes gratis). La consulta desde el celular viene incluida desde el plan Negocio. Verificador todo en uno (pantalla y lector en un equipo): RD$ 22,950 por equipo, pago único, se cotiza aparte. Precios sin ITBIS; PayPal cobra el equivalente en US$.",
  },
];

/** Los precios se fijan en pesos. PayPal no cobra en RD$, así que se cobra el equivalente en US$ a esta tasa (RD$ por US$). */
export const TASA = 60;
/** Soporte y actualizaciones (DGII, e-CF) por año para licencias de pago único, en RD$. El primer año va incluido. */
export const SOPORTE_ANUAL = 5990;
/** Precio de los extras elegidos para la forma de pago (anual: 11 meses, un mes gratis). */
export function precioExtras(p: Producto, extras: Record<string, number> | null | undefined, periodo: Periodo, nivel?: string | null) {
  if (!p.extras || !extras || periodo === "unico") return 0;
  const mes = p.extras.reduce((t, x) => extraIncluido(x, nivel) ? t : t + x.mensual * Math.max(0, Math.min(x.max, Math.floor(Number(extras[x.id]) || 0))), 0);
  return periodo === "anual" ? mes * MESES_ANUAL : mes;
}

export const aUSD = (rd: number) => Math.round((rd / TASA) * 100) / 100;

/** Precio mensual más bajo del sistema (entre sus ediciones), para mostrar "Desde RD$ …". */
export function desde(p: Producto) {
  const dia = [...(p.ediciones ?? []).flatMap((e) => e.niveles ?? []), ...(p.niveles ?? [])].map((n) => n.porDia).filter((x): x is number => x != null);
  if (dia.length) return `Desde RD$ ${Math.min(...dia)} al día`;
  const v = [p.precios.mensual, ...(p.ediciones ?? []).map((e) => e.precios.mensual), ...(p.niveles ?? []).map((n) => n.precios.mensual)].filter((x): x is number => x != null);
  return v.length ? `Desde RD$ ${Math.min(...v).toLocaleString("es-DO")} al mes${p.porNegocio ? "" : " por sucursal"}` : null;
}

export const producto = (slug: string) => PRODUCTOS.find((p) => p.slug === slug || p.ruta === slug);
/** Dirección pública de la página del producto: /factservi, /factpos… */
export const rutaDe = (p: Pick<Producto, "slug" | "ruta">) => p.ruta ?? p.slug;

/** Precio y plan que aplican: los de la edición si el sistema tiene ediciones, si no los del sistema. */
export function tarifa(p: Producto, edicion: string | null | undefined, nivel?: string | null) {
  const e = p.ediciones?.find((x) => x.id === edicion) ?? p.ediciones?.[0];
  const lista = e?.niveles ?? (e ? undefined : p.niveles);
  // Sin nivel elegido: el primero con precio mensual (Básico), no FactPOS Lite, que es solo anual
  const n = lista?.find((x) => x.id === nivel) ?? lista?.find((x) => x.precios.mensual != null) ?? lista?.[0];
  const base = e?.nombre ?? p.nombre;
  return {
    edicion: e ?? null,
    niveles: lista ?? null,
    nivel: n ?? null,
    precios: n?.precios ?? e?.precios ?? p.precios,
    planes: n?.planes ?? e?.planes ?? p.planes,
    nombre: n ? `${base} ${n.nombre}` : base,
  };
}

export const EQUIPOS = [
  { icono: "laptop", titulo: "Computadoras y laptops", texto: "Equipos para oficina, administración y punto de venta." },
  { icono: "impresora", titulo: "Impresoras", texto: "Multifuncionales para oficina e impresoras térmicas para facturar." },
  { icono: "pos", titulo: "Equipos de punto de venta", texto: "Cajas, lectores de código de barras, gavetas y pantallas." },
  { icono: "red", titulo: "Redes y conectividad", texto: "Routers, switches y cableado para tu empresa u oficina." },
] as const;

export const PASOS = [
  { n: "01", titulo: "Diagnóstico", texto: "Conocemos tu negocio y lo que necesitas resolver." },
  { n: "02", titulo: "Propuesta", texto: "Te presentamos la solución y la cotización." },
  { n: "03", titulo: "Implementación", texto: "Instalamos, configuramos y capacitamos a tu equipo." },
  { n: "04", titulo: "Soporte", texto: "Te acompañamos después de la entrega." },
];
