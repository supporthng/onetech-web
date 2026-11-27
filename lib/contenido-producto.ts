import "server-only";
import type { Producto } from "./datos";

// Descargas, prueba y preguntas frecuentes de cada sistema. Los datos salen de cada proyecto.

export type Descarga = { titulo: string; detalle: string; plataforma: "Windows" | "Android" | "Celular"; url: string | null; nota?: string; opciones?: { texto: string; url: string }[] };
export type Grupo = { titulo: string; texto: string; items: Descarga[] };

const GH = (repo: string, tag: string, archivo: string) => `https://github.com/supporthng/${repo}/releases/download/${tag}/${archivo}`;
const FACTPOS = "https://factpos.app/licencias/descargar-instalador";

/** Días de prueba gratis de cada sistema. */
export const PRUEBA: Record<Producto["slug"], number> = { factpos: 15, fumipos: 30, prezcio: 30 };

async function json<T>(url: string): Promise<T | null> {
  try {
    const r = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

export async function descargas(slug: Producto["slug"]): Promise<Grupo[]> {
  if (slug === "factpos") {
    return [
      { titulo: "Para la tienda", texto: "Instálalo en la computadora principal: guarda los datos y también sirve como caja.", items: [
        { titulo: "FactPOS para Windows", detalle: "Instalador completo. Elige tu edición; cada una enciende las funciones de su tipo de negocio.", plataforma: "Windows", url: FACTPOS,
          opciones: [
            { texto: "Estándar", url: FACTPOS },
            { texto: "Farmacia", url: `${FACTPOS}?edicion=farmacia` },
            { texto: "Mueblería", url: `${FACTPOS}?edicion=muebleria` },
            { texto: "Bar y Restaurante", url: `${FACTPOS}?edicion=bar-restaurante` },
            { texto: "Auto Detailing", url: `${FACTPOS}?edicion=auto-detailing` },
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
    const completo = c?.instalador?.url ?? "https://github.com/supporthng/fumio-instaladores/releases/download/v15.3/FumiPOS-Setup-15.3.exe";
    const terminal = c?.instalador_terminal?.url ?? "https://github.com/supporthng/fumio-instaladores/releases/download/v15.3/FumiPOS-Terminal-Setup-15.3.exe";
    const v = (x?: string) => (x ? ` · versión ${x.replace(/\.0$/, "")}` : "");
    return [
      { titulo: "Para la oficina", texto: "Windows 10 u 11 de 64 bits. Necesitas un código de licencia (la prueba es gratis).", items: [
        { titulo: "FumiPOS para Windows", detalle: `Instalador completo para la computadora servidor de la oficina: guarda los datos y también sirve como terminal${v(c?.instalador?.version)}.`, plataforma: "Windows", url: completo },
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
