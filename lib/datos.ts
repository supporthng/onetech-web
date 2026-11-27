// Contenido del sitio de Onetech. Cambia aquí los textos, contactos y precios.

export const EMPRESA = {
  nombre: "Onessis Technology Group",
  marca: "Onetech",
  desde: 2016,
  eslogan: "Ingeniería para negocios que crecen.",
};

/** Contacto. Deja en null lo que todavía no tengas: el sitio lo oculta. */
export const CONTACTO: { whatsapp: string | null; correo: string | null } = {
  whatsapp: null, // ej. "18095551234" (solo números, con código de país)
  correo: null, // ej. "ventas@onetech.com.do"
};

export type Periodo = "mensual" | "anual" | "unico";
export const PERIODOS: { id: Periodo; nombre: string; nota: string }[] = [
  { id: "mensual", nombre: "Mensual", nota: "por mes" },
  { id: "anual", nombre: "Anual", nota: "por año" },
  { id: "unico", nombre: "Pago único", nota: "un solo pago" },
];

export type Producto = {
  slug: "factpos" | "fumipos" | "prezcio";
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
  ramas?: { titulo: string; nota: string; items: { nombre: string; texto: string }[] };
  /** Precio en US$ por sucursal. null = por definir (no se puede comprar todavía). */
  precios: Record<Periodo, number | null>;
  /** Plan de suscripción de PayPal (P-XXXX) para mensual y anual. */
  planes: { mensual: string | null; anual: string | null };
};

export const PRODUCTOS: Producto[] = [
  {
    slug: "factpos",
    nombre: "FactPOS",
    color: "#60A5FA",
    logo: "/productos/factpos.svg",
    paleta: ["#0E1B26", "#2DD4BF", "#60A5FA", "#A3E635", "#FBBF24"],
    titulo: "Punto de venta y gestión",
    para: "Para supermercados, colmados, licorerías y abarrotes, con ediciones para farmacias, mueblerías, bares y restaurantes, y autolavados.",
    funciones: [
      "Cajas rápidas con ofertas, cupones, precios por cliente y ventas en pausa",
      "Facturación electrónica e-CF firmada en la sucursal, con padrón de la DGII",
      "Inventario por sucursal, compras, traspasos y almacén central",
      "Cuadre de caja con conteo ciego, retiros, gastos y cuentas por cobrar",
      "Sigue vendiendo sin internet y sincroniza con la administración central",
    ],
    ramas: {
      titulo: "Ediciones de FactPOS",
      nota: "Un solo sistema y un solo instalador: la edición se activa con tu licencia y enciende las funciones de tu tipo de negocio.",
      items: [
        { nombre: "FactPOS", texto: "La base: abarrotes, supermercados, colmados, licorerías y comercios parecidos." },
        { nombre: "FactPOS Farmacia", texto: "Ubicación en tramería, vencimientos con aviso y venta con receta para farmacias y droguerías." },
        { nombre: "FactPOS Mueblería", texto: "Venta a plazos, cobranza y entregas para mueblerías y tiendas de electrodomésticos." },
        { nombre: "FactPOS Bar y Restaurante", texto: "Mesas, comandas, cuentas abiertas y propina para bares, restaurantes y discotecas." },
        { nombre: "FactPOS Auto Detailing", texto: "Recepción de vehículos, órdenes de lavado, bahías y comisión por lavado para autolavados." },
      ],
    },
    dominio: "factpos.app",
    precios: { mensual: null, anual: null, unico: null },
    planes: { mensual: null, anual: null },
  },
  {
    slug: "fumipos",
    nombre: "FumiPOS",
    color: "#5EEAD4",
    logo: "/productos/fumipos.svg",
    paleta: ["#0B2530", "#5EEAD4", "#2DD4BF", "#0F766E"],
    titulo: "Gestión para empresas de servicios",
    para: "Fumigación, mantenimiento de equipos, limpieza, instalaciones, servicio a vehículos y talleres.",
    funciones: [
      "Rutas, agenda, servicios recurrentes y asignación por técnico",
      "App del técnico que funciona sin internet",
      "Cotizaciones, contratos, facturación e-CF y cuentas por cobrar",
      "Equipos de clientes, órdenes de taller, proyectos y garantías",
      "Inventario, compras, flotilla, reportes y DGII 606, 607 y 608",
    ],
    ramas: {
      titulo: "Tipos de negocio de FumiPOS",
      nota: "Al configurar tu empresa eliges el tipo de negocio y FumiPOS adapta sus documentos: constancia o reporte de servicio, conduce u orden de trabajo.",
      items: [
        { nombre: "Fumigación y control de plagas", texto: "Constancias de servicio, frecuencias y garantías." },
        { nombre: "Mantenimiento de equipos", texto: "Plantas eléctricas, aires acondicionados, ascensores y más." },
        { nombre: "Limpieza y desinfección", texto: "Servicios recurrentes por cliente y sucursal." },
        { nombre: "Instalaciones", texto: "Cámaras, alarmas, redes, aires y cercos eléctricos." },
        { nombre: "Servicio a vehículos", texto: "Lavado a domicilio, mecánica y polarizado." },
        { nombre: "Taller mecánico", texto: "Reparación de vehículos en el local, con órdenes de taller." },
        { nombre: "Otros servicios en sitio", texto: "Cualquier negocio que envía técnicos a casa del cliente." },
      ],
    },
    dominio: "fumipos.app",
    precios: { mensual: null, anual: null, unico: null },
    planes: { mensual: null, anual: null },
  },
  {
    slug: "prezcio",
    nombre: "Prezcio",
    color: "#FFD23F",
    logo: "/productos/prezcio.svg",
    paleta: ["#0B1F33", "#1D4470", "#FFD23F", "#FFB81C"],
    titulo: "Verificadores de precios",
    para: "Para tiendas y supermercados, por suscripción con 30 días de prueba.",
    funciones: [
      "El cliente escanea y ve el precio al instante en pantalla",
      "Funciona en tableta, teléfono o PC, aun sin internet",
      "Precios desde Excel, Google Sheets o SQL Server, actualizados solos",
      "Pantalla con tu logo y colores, en horizontal o vertical",
      "Equipos y sucursales controlados desde un solo panel",
    ],
    dominio: "prezcio.app",
    precios: { mensual: null, anual: null, unico: null },
    planes: { mensual: null, anual: null },
  },
];

/** Tasa de referencia para mostrar precios en pesos. PayPal cobra en US$. null = no mostrar pesos. */
export const TASA_DOP: number | null = null;

export const producto = (slug: string) => PRODUCTOS.find((p) => p.slug === slug);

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
