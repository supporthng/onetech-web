import "server-only";
import type { Producto } from "./datos";

// Descargas, prueba y preguntas frecuentes de cada sistema. Los datos salen de cada proyecto.

export type Descarga = { titulo: string; detalle: string; plataforma: "Windows" | "Android" | "Celular"; url: string | null; nota?: string; opciones?: { texto: string; url: string }[] };
export type Grupo = { titulo: string; texto: string; items: Descarga[] };

const GH = (repo: string, tag: string, archivo: string) => `https://github.com/supporthng/${repo}/releases/download/${tag}/${archivo}`;
const FACTPOS = "https://factpos.app/licencias/descargar-instalador";

/** Días de prueba gratis de cada sistema. */
export const PRUEBA: Record<Producto["slug"], number> = { factpos: 15, facthome: 15, fumipos: 15, prezcio: 15 };

async function json<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function descargas(slug: Producto["slug"]): Promise<Grupo[]> {
  if (slug === "facthome") {
    const FH = "https://facthome.app/licencias/descargar-instalador";
    return [
      { titulo: "Para la tienda", texto: "Instálalo en la computadora principal: guarda los datos y también sirve como caja.", items: [
        { titulo: "FactHome para Windows", detalle: "Instalador completo: servidor de la tienda, caja y administración.", plataforma: "Windows", url: FH },
      ] },
      { titulo: "Apps", texto: "Para el dueño, los vendedores, los cobradores y la tienda.", items: [
        { titulo: "FactHome Admin", nota: "Android y Windows", detalle: "La administración en el celular o la PC: ventas, cobros e inventario de todas tus sucursales.", plataforma: "Android", url: GH("facthome", "admin-android", "FactHome-Admin.apk"),
          opciones: [{ texto: "Android", url: GH("facthome", "admin-android", "FactHome-Admin.apk") }, { texto: "Windows", url: GH("facthome", "admin-windows", "Instalador_Admin_FactHome.exe") }] },
        { titulo: "FactHome Cobrador", detalle: "La ruta de cobro del día, recibos y abonos en el celular del cobrador.", plataforma: "Android", url: GH("facthome", "cobrador-android", "FactHome-Cobrador.apk") },
        { titulo: "FactHome Vendedor", nota: "Android y Windows", detalle: "El vendedor arma la venta o el plan de cuotas y la envía a la caja.", plataforma: "Android", url: GH("facthome", "vendedor-android", "FactHome-Vendedor.apk"),
          opciones: [{ texto: "Android", url: GH("facthome", "vendedor-android", "FactHome-Vendedor.apk") }, { texto: "Windows", url: GH("facthome", "vendedor-windows", "Instalador_Vendedor_FactHome.exe") }] },
        { titulo: "FactHome Verificador", nota: "Android y Windows", detalle: "Pantalla de consulta de precios y cuotas para la tienda.", plataforma: "Android", url: GH("facthome", "verificador-android", "FactHome-Verificador.apk"),
          opciones: [{ texto: "Android", url: GH("facthome", "verificador-android", "FactHome-Verificador.apk") }, { texto: "Windows", url: GH("facthome", "verificador-windows", "Instalador_Verificador_FactHome.exe") }] },
      ] },
    ];
  }
  if (slug === "factpos") {
    return [
      { titulo: "Para la tienda", texto: "Instálalo en la computadora principal: guarda los datos y también sirve como caja.", items: [
        { titulo: "FactPOS para Windows", detalle: "Instalador completo. Elige tu edición; cada una enciende las funciones de su tipo de negocio.", plataforma: "Windows", url: FACTPOS,
          opciones: [
            { texto: "Estándar", url: FACTPOS },
            { texto: "Farmacia", url: `${FACTPOS}?edicion=farmacia` },
            { texto: "Bar y Restaurante", url: `${FACTPOS}?edicion=bar-restaurante` },
            { texto: "Auto Detailing", url: `${FACTPOS}?edicion=auto-detailing` },
            { texto: "Discoteca", url: `${FACTPOS}?edicion=discoteca` },
          ] },
        { titulo: "Caja adicional", detalle: "Para las demás computadoras de venta: se conectan al servidor de la tienda.", plataforma: "Windows", url: GH("factpos", "ultima", "FactPOS-Caja-Setup.exe") },
      ] },
      { titulo: "Apps", texto: "Se conectan solas a tu FactPOS con tu usuario.", items: [
        { titulo: "FactPOS Admin", nota: "Android y Windows", detalle: "La administración en el celular o la PC: ventas, inventario y reportes de todas tus sucursales.", plataforma: "Android", url: GH("factpos", "admin-android", "FactPOS-Admin.apk"),
          opciones: [{ texto: "Android", url: GH("factpos", "admin-android", "FactPOS-Admin.apk") }, { texto: "Windows", url: GH("factpos", "admin-windows", "Instalador_Admin_FactPOS.exe") }] },
        { titulo: "FactPOS Vendedor", nota: "Android y Windows", detalle: "El vendedor arma la venta con los precios del cliente y la envía a la caja.", plataforma: "Android", url: GH("factpos", "vendedor-android", "FactPOS-Vendedor.apk"),
          opciones: [{ texto: "Android", url: GH("factpos", "vendedor-android", "FactPOS-Vendedor.apk") }, { texto: "Windows", url: GH("factpos", "vendedor-windows", "Instalador_Vendedor_FactPOS.exe") }] },
        { titulo: "FactPOS Verificador", nota: "Android y Windows", detalle: "Pantalla de consulta de precios para la tienda.", plataforma: "Android", url: GH("factpos", "verificador-android", "FactPOS-Verificador.apk"),
          opciones: [{ texto: "Android", url: GH("factpos", "verificador-android", "FactPOS-Verificador.apk") }, { texto: "Windows", url: GH("factpos", "verificador-windows", "Instalador_Verificador_FactPOS.exe") }] },
      ] },
    ];
  }

  if (slug === "fumipos") {
    type Canal = { instalador?: { version?: string; url?: string }; instalador_terminal?: { version?: string; url?: string } };
    const c = await json<Canal>("https://fumipos.app/escritorio/version.json");
    const completo = c?.instalador?.url ?? "https://github.com/supporthng/fumio-instaladores/releases/download/v15.3/FactServi-Setup-15.3.exe";
    const terminal = c?.instalador_terminal?.url ?? "https://github.com/supporthng/fumio-instaladores/releases/download/v15.3/FactServi-Terminal-Setup-15.3.exe";
    const v = (x?: string) => (x ? ` · versión ${x.replace(/\.0$/, "")}` : "");
    return [
      { titulo: "Para la oficina", texto: "Windows 10 u 11 de 64 bits. Necesitas un código de licencia (la prueba es gratis).", items: [
        { titulo: "FactServi para Windows", detalle: `Instalador completo para la computadora servidor de la oficina: guarda los datos y también sirve como terminal${v(c?.instalador?.version)}.`, plataforma: "Windows", url: completo },
        { titulo: "Terminal adicional", detalle: "Para las demás computadoras, en la oficina o en otra sucursal: se conectan con el código de la empresa.", plataforma: "Windows", url: terminal },
      ] },
      { titulo: "Para los técnicos", texto: "Sin tienda de apps: se instala desde el navegador del celular.", items: [
        { titulo: "App del técnico", detalle: "Abre el enlace de tu empresa en Chrome (Android) o Safari (iPhone), entra con el usuario del técnico y toca «Agregar a la pantalla principal». Funciona sin internet.", plataforma: "Celular", url: null, nota: "Android y iPhone" },
      ] },
    ];
  }

  type Apps = Record<string, { version?: string; url?: string }>;
  const a = await json<Apps>("https://prezcio.app/apps.json");
  const u = (k: string, def: string) => a?.[k]?.url ?? GH("prezio", k, def);
  return [
    { titulo: "Para el negocio", texto: "El panel también funciona en el navegador del celular o la PC, sin instalar nada.", items: [
      { titulo: "Prezcio Administrador", detalle: "El panel del negocio en Windows, con el Conector que copia los precios de tu sistema (SQL Server, MySQL, PostgreSQL o Firebird).", plataforma: "Windows", url: u("administrador", "Instalador_Prezio_Administrador.exe") },
      { titulo: "Conector de precios", detalle: "Solo el Conector, para la PC donde está la base de datos de tu facturación.", plataforma: "Windows", url: u("conector", "PrezioConector.exe") },
    ] },
    { titulo: "Para los verificadores", texto: "Pantalla completa, sin barras ni teclas para salir. Siguen funcionando sin internet.", items: [
      { titulo: "Verificador para Windows", detalle: "Para una PC con monitor y lector de códigos.", plataforma: "Windows", url: u("windows", "Instalador_Prezio.exe") },
      { titulo: "Verificador para Android", detalle: "Para tabletas, TV con Android o el verificador todo en uno.", plataforma: "Android", url: u("android", "Prezio.apk") },
    ] },
  ];
}

export const PREGUNTAS: Record<Producto["slug"], [string, string][]> = {
  factpos: [
    ["¿Funciona si se cae el internet?", "Sí. Cada tienda trabaja con su propio servidor, así que las cajas siguen vendiendo. Cuando vuelve la conexión, las ventas y los comprobantes se sincronizan solos."],
    ["¿Qué necesito para facturar electrónicamente (e-CF)?", "Estar habilitado como emisor electrónico ante la DGII y tener tu certificado digital (.p12). La administración trae una guía paso a paso de la certificación, y FactPOS firma y envía los comprobantes por ti."],
    ["¿Qué impresoras puedo usar?", "Tickets de 58 mm y 80 mm, y facturas en media carta o carta, con el logo y los datos de tu negocio."],
    ["¿Puedo pasar mis productos desde otro sistema?", "Sí. Importas tu inventario desde Excel o CSV: indicas qué columna es cada dato y el sistema lo revisa antes de cargarlo."],
    ["¿Puedo tener varias sucursales?", "Sí. Cada sucursal tiene su inventario, sus precios y sus cajas, y desde la administración las ves juntas o por separado."],
    ["¿Mis datos están seguros?", "Cada usuario tiene sus permisos, las acciones delicadas piden el PIN de un supervisor, hay verificación en 2 pasos y los respaldos van cifrados."],
    ["¿Sirve para un restaurante, un bar o una discoteca?", "Sí, con la edición Bar y Restaurante: cuentas por mesa con división de cuenta, comandas a la barra y la cocina, propina legal, botellas y tragos, entradas con aforo y control de cortesías."],
    ["¿Pueden vender mis vendedores desde su celular o su PC?", "Sí. Con FactPOS Vendedor (Windows y Android) cada vendedor arma la venta con los precios del cliente y la envía a la caja, donde se cobra y se emite el comprobante."],
  ],
  facthome: [
    ["¿Qué planes de financiamiento puedo dar?", "Los que tú definas: por meses, quincenas o semanas, con inicial, interés y cargos. El sistema arma la tabla de cuotas, imprime el contrato y lleva cada pago."],
    ["¿Cómo cobro las cuotas?", "En la caja, en la oficina o en la calle: cada cobrador tiene su ruta en la app FactHome Cobrador, registra el abono y entrega el recibo. En el centro de cobranzas ves la mora, los clientes atrasados y a quién cobrar primero."],
    ["¿Me ayuda a decidir a quién darle crédito?", "Sí. Cada solicitud muestra un puntaje con el historial del cliente (contratos anteriores, atrasos y pagos) y se puede pasar a revisión antes de aprobarla."],
    ["¿Maneja las entregas?", "Sí. Programas la entrega, el cliente firma al recibir y quedan los números de serie y la garantía de cada artículo."],
    ["¿Funciona si se cae el internet?", "Sí. Cada tienda trabaja con su propio servidor, así que las cajas siguen vendiendo y se sincroniza cuando vuelve la conexión."],
    ["¿Factura con la DGII?", "Sí: e-CF firmado en la tienda, notas de crédito y el padrón de la DGII para completar el nombre del cliente con su RNC o cédula."],
    ["¿Lleva la contabilidad?", "Sí. Cargas el catálogo de cuentas que trae (o armas el tuyo) y cada venta, cobro, compra, pago a proveedor, movimiento de banco y nómina hace su asiento solo. Tienes libro diario y mayor, balanza, estado de resultados y balance general cuando quieras."],
    ["¿Saca el 606, el 607 y el 608?", "Sí. Escoges el mes, revisas lo que va y lo que falta corregir, y bajas el archivo para subirlo a la Oficina Virtual de la DGII."],
    ["¿Puedo llevar los bancos y los pagos a proveedores?", "Sí. Registras tus cuentas de banco, depósitos, transferencias y caja chica, concilias cada cuenta con el estado del banco y controlas lo que debes a cada proveedor con sus vencimientos."],
    ["¿Hace la nómina?", "Sí: quincenal o mensual, con los descuentos de TSS e ISR al día, volantes de pago, el resumen para la TSS y el IR-3, la regalía pascual y la liquidación cuando un empleado sale (preaviso, cesantía y vacaciones)."],
    ["¿Cada empleado ve solo lo suyo?", "Sí. Vienen roles listos (gerente de tienda, encargado de cobros, cobrador, vendedor y contabilidad) y puedes crear los tuyos con los permisos que quieras."],
    ["Uso FactPOS Mueblería, ¿qué pasa conmigo?", "Sigues igual: tu sistema y tu licencia se mantienen. FactHome es la versión que ahora damos a las mueblerías nuevas."],
  ],
  fumipos: [
    ["¿Sirve solo para fumigación?", "No. También para mantenimiento de equipos, limpieza, instalaciones, servicio a vehículos, talleres y cualquier negocio que envía técnicos al cliente."],
    ["¿Qué pasa si el técnico no tiene señal?", "La app guarda lo que hace (servicio realizado o no realizado, con motivo) y lo envía sola cuando vuelve la señal."],
    ["¿Puedo pasar mis clientes desde Excel?", "Sí. Importas clientes con sus sucursales; antes de cargar te muestra lo que va a importar y los errores fila por fila."],
    ["¿Factura con la DGII?", "Sí: NCF, e-CF con tu certificado, notas de crédito y los reportes 606, 607 y 608."],
    ["¿Qué necesito para instalarlo?", "Una computadora con Windows 10 u 11 (64 bits) para la oficina y los celulares de los técnicos, Android o iPhone."],
    ["¿Cómo funcionan las garantías?", "Se registran solas al marcar realizado un servicio con garantía, por ejemplo una perforación de termitas a 60 meses."],
  ],
  prezcio: [
    ["¿Qué equipos necesito?", "Una PC con Windows y monitor, o una tableta o TV con Android, y cualquier lector de códigos USB o Bluetooth. Si no tienes equipos, Onetech te entrega el verificador todo en uno."],
    ["¿Funciona si se cae el internet?", "Sí. Cada verificador guarda los precios y las ofertas, y se pone al día solo cuando vuelve la conexión."],
    ["¿Cómo cargo mis precios?", "Por Excel o CSV, desde una hoja de Google o directo de la base de datos de tu sistema con el Conector. Puedes combinarlos por sucursal."],
    ["¿Qué pasa si se vence el pago?", "El panel avisa 15 días antes. Al vencer hay 7 días de gracia; después los verificadores dejan de mostrar precios hasta renovar. Tus datos se conservan."],
    ["¿Puedo cancelar?", "Sí, sin penalidad: el servicio sigue hasta el final del período pagado."],
    ["¿De quién son mis datos?", "Del negocio. Ni Onetech ni otros clientes pueden verlos, y puedes descargar un respaldo cuando quieras."],
  ],
};

/** Facturación electrónica de FactPOS (resumen de factpos.app/facturacion-electronica). */
export const ECF = {
  pasos: [
    ["Se cobra la venta", "La caja toma el siguiente e-NCF del bloque de su sucursal: nunca se repite, aunque no haya internet."],
    ["Se firma el e-CF", "El servidor de la tienda arma el XML y lo firma con el certificado digital de tu empresa."],
    ["Se envía a la DGII", "Va a una cola con reintentos. Sin internet se sigue facturando y se envía al volver la conexión."],
    ["El ticket lleva el QR", "Sale con el código de seguridad y el QR para que el cliente verifique el comprobante en la DGII."],
  ],
  certificacion: [
    ["Preparar", "Oficina Virtual, certificado cargado, postulación y firmador de XML de la DGII incluido."],
    ["Pruebas y simulación", "Subes los Excel de la DGII: FactPOS arma, firma y envía cada comprobante del set y la simulación."],
    ["Recepción y URLs", "Te muestra las direcciones que la DGII debe llamar y comprueba que respondan."],
    ["Declaración jurada", "Firma del archivo de la declaración con el certificado del representante."],
    ["Producción", "Rangos reales, cambio de ambiente y primera factura verificada."],
  ],
  extras: [
    "Los 10 tipos de comprobante de la DGII; en caja, los de mayor uso",
    "Notas de crédito (E34) al anular, con motivo y PIN del supervisor",
    "Resumen de consumo menor de RD$ 250,000 (RFCE)",
    "Validador «¿Puedo facturar?»: revisa todo antes de emitir",
    "Directo a la DGII o por un proveedor autorizado",
    "Modo de práctica para capacitar sin enviar nada",
  ],
};

/** Instaladores que solo usa el equipo de Onetech (no salen en las páginas públicas). */
export const INTERNOS: Partial<Record<Producto["slug"], Descarga[]>> = {
  factpos: [
    { titulo: "Importador de FactPOS", detalle: "Para pasar productos, clientes y saldos de otro sistema a FactPOS.", plataforma: "Windows", url: GH("factpos", "importador", "Importador-FactPOS.exe") },
    { titulo: "FactPOS Cobrador", detalle: "App de cobranza en ruta para clientes con cuentas por cobrar.", plataforma: "Android", url: GH("factpos", "cobrador-android", "FactPOS-Cobrador.apk") },
  ],
  facthome: [
    { titulo: "Importador de FactHome", detalle: "Para pasar productos, clientes, contratos y saldos de otro sistema a FactHome.", plataforma: "Windows", url: GH("facthome", "importador", "Importador-FactHome.exe") },
  ],
};
