/**
 * Una página por rubro de FactServi: /factservi/<ruta>.
 * `codigo` es el mismo del catálogo de FactServi (registro y licencia).
 * `activo`: ya se puede descargar y elegir en el registro; los demás piden acceso.
 */
export type RubroServi = {
  codigo: string;
  ruta: string;
  nombre: string;
  corto: string;
  activo: boolean;
  gancho: string;
  sub: string;
  /** Cómo se llama lo que hacen y quién va a la calle */
  servicio: string;
  tecnico: string;
  dolores: [string, string][];
  funciones: string[];
  ejemplos: string[];
};

export const RUBROS_SERVI: RubroServi[] = [
  {
    codigo: "fumigacion", ruta: "fumigacion", nombre: "Fumigación y control de plagas", corto: "Fumigación", activo: true,
    gancho: "Cada fumigación con su constancia, su certificado y su próxima visita, sin una libreta.",
    sub: "Rutas por técnico, servicios recurrentes, garantías que se reprograman solas y el certificado con QR que tu cliente presenta en sus inspecciones.",
    servicio: "fumigación", tecnico: "técnico",
    dolores: [["¿Cuándo le toca?", "Los servicios mensuales, bimestrales o trimestrales se programan solos."], ["Me pidieron el certificado", "Sale firmado, con QR y vigencia, al terminar la visita."], ["La plaga volvió", "La garantía abre la visita de repaso sin cobrar de nuevo."]],
    funciones: ["Constancia de servicio con firma del cliente, fotos y productos aplicados", "Certificado de fumigación con QR y fecha de vigencia", "Estaciones de roedores revisadas una por una", "Hoja de inspección con hallazgos para el cliente", "Informe mensual de control por cliente y sucursal", "Clientes críticos con seguimiento"],
    ejemplos: ["Fumigación general", "Control de roedores", "Termitas", "Desinfección"],
  },
  {
    codigo: "aire_acondicionado", ruta: "aire-acondicionado", nombre: "Aire acondicionado y refrigeración", corto: "Aire acondicionado", activo: true,
    gancho: "Que ningún split se quede sin su mantenimiento, y que el cliente vea el historial de cada equipo.",
    sub: "Mantenimientos preventivos que se programan solos, reparaciones con diagnóstico, instalaciones con garantía y la ficha de cada equipo por sucursal.",
    servicio: "mantenimiento", tecnico: "técnico",
    dolores: [["Se me pasó el mantenimiento", "Cada equipo tiene su frecuencia y aparece en la ruta cuando le toca."], ["¿Qué se le hizo la otra vez?", "El historial del equipo está en el celular del técnico."], ["Vendí el filtro en la visita", "El técnico cobra al entregar y queda en caja."]],
    funciones: ["Equipos del cliente por sucursal: marca, BTU, serie y ubicación", "Checklist de mantenimiento con lecturas de presión y temperatura", "Reparaciones con diagnóstico, fotos y firma", "Instalaciones con garantía por meses", "Venta de piezas y filtros en la visita", "Recordatorio de mantenimiento al cliente por WhatsApp"],
    ejemplos: ["Mantenimiento preventivo", "Reparación", "Instalación de split", "Diagnóstico"],
  },
  {
    codigo: "agua", ruta: "agua", nombre: "Distribución de agua (botellones)", corto: "Agua en botellones", activo: true,
    gancho: "Cada botellón entregado, cobrado y devuelto. Sin cuentas a mano al final del día.",
    sub: "Rutas de entrega por repartidor, venta y cobro en la puerta, botellones prestados por cliente y el cuadre del dinero de cada ruta.",
    servicio: "entrega", tecnico: "repartidor",
    dolores: [["¿Cuántos botellones tiene?", "El saldo de envases prestados de cada cliente, al día."], ["El repartidor trajo el dinero", "Recibes el cobro de la ruta y queda como pago del cliente."], ["Pedido fijo cada semana", "Las entregas recurrentes se programan solas."]],
    funciones: ["Ruta del día por repartidor, con las entregas en orden", "Venta y cobro al entregar: efectivo, transferencia o a crédito", "Envases: entregados, recogidos y prestados por cliente", "Cuadre del dinero de cada ruta", "Clientes con entregas fijas semanales o quincenales", "Comprobante de entrega con firma"],
    ejemplos: ["Entrega de botellones", "Pedido fijo semanal", "Venta de dispensadores"],
  },
  {
    codigo: "limpieza", ruta: "limpieza", nombre: "Limpieza y desinfección", corto: "Limpieza", activo: false,
    gancho: "Que cada área quede marcada como limpia, con foto, y el cliente lo vea.",
    sub: "Servicios recurrentes por cliente y sucursal, checklist de áreas, insumos por servicio y la constancia firmada.",
    servicio: "limpieza", tecnico: "técnico",
    dolores: [["¿Limpiaron los baños?", "El checklist por área con foto lo dice."], ["Contrato con 3 sucursales", "Cada sucursal con su frecuencia y su ruta."], ["Se acabó el desinfectante", "Los insumos se descuentan por servicio."]],
    funciones: ["Checklist por área con fotos de antes y después", "Servicios recurrentes por sucursal", "Insumos descontados del inventario", "Constancia con firma del encargado", "Contratos y facturación mensual"],
    ejemplos: ["Limpieza de oficina", "Limpieza profunda", "Desinfección"],
  },
  {
    codigo: "piscinas", ruta: "piscinas", nombre: "Mantenimiento de piscinas", corto: "Piscinas", activo: false,
    gancho: "El pH y el cloro de cada piscina, medidos y guardados en cada visita.",
    sub: "Lecturas con rango normal y alerta cuando algo se sale, químicos aplicados, visitas semanales y venta de productos en la visita.",
    servicio: "mantenimiento", tecnico: "técnico",
    dolores: [["El agua está verde", "Ves las lecturas de las últimas visitas y qué se aplicó."], ["Visita todos los martes", "Las rutas semanales se arman solas."], ["Le vendí cloro", "Se cobra en la visita y descuenta inventario."]],
    funciones: ["Lecturas de pH, cloro y alcalinidad con rango normal", "Alerta de lecturas fuera de rango", "Químicos aplicados por visita", "Rutas semanales por técnico", "Venta de productos en la visita"],
    ejemplos: ["Mantenimiento semanal", "Limpieza profunda", "Arranque de piscina"],
  },
  {
    codigo: "jardineria", ruta: "jardineria", nombre: "Jardinería y paisajismo", corto: "Jardinería", activo: false,
    gancho: "Cada jardín con su visita fija y las fotos de cómo quedó.",
    sub: "Mantenimiento recurrente, poda y riego, checklist por zona y fotos de antes y después para el cliente.",
    servicio: "mantenimiento", tecnico: "jardinero",
    dolores: [["¿Cuándo vino el jardinero?", "Cada visita con hora, fotos y firma."], ["Cliente cada 15 días", "La frecuencia programa la ruta."], ["Me pidió abono", "Se agrega al servicio y se factura."]],
    funciones: ["Visitas recurrentes por cliente", "Checklist por zona: césped, poda, riego", "Fotos de antes y después", "Insumos y abonos por visita", "Contratos y cobro mensual"],
    ejemplos: ["Mantenimiento de jardín", "Poda", "Diseño y siembra"],
  },
  {
    codigo: "mantenimiento_general", ruta: "mantenimiento", nombre: "Mantenimiento general", corto: "Mantenimiento general", activo: false,
    gancho: "Plomería, electricidad y pintura con orden: cada trabajo con su garantía y la firma del cliente.",
    sub: "Órdenes de trabajo, materiales usados, garantía por trabajo y cobro en el sitio.",
    servicio: "trabajo", tecnico: "técnico",
    dolores: [["¿Qué materiales se usaron?", "Quedan en el trabajo y salen del inventario."], ["Volvió la filtración", "La garantía abre la visita sin cobrar."], ["Cobra allá mismo", "El técnico cobra y lo recibes en caja."]],
    funciones: ["Órdenes de trabajo con fotos y firma", "Materiales usados por trabajo", "Garantía por trabajo", "Cotización y aprobación del cliente", "Venta y cobro en el sitio"],
    ejemplos: ["Plomería", "Electricidad", "Pintura", "Reparaciones menores"],
  },
  {
    codigo: "equipos", ruta: "equipos", nombre: "Mantenimiento de equipos", corto: "Equipos", activo: false,
    gancho: "Plantas eléctricas, ascensores y bombas: cada equipo con su historial y su próximo mantenimiento.",
    sub: "Ficha de cada equipo del cliente, mantenimientos preventivos programados y checklist técnico por visita.",
    servicio: "mantenimiento", tecnico: "técnico",
    dolores: [["¿Le cambiamos el aceite?", "El historial del equipo responde."], ["Contrato preventivo", "Cada equipo aparece en la ruta cuando le toca."], ["Auditoría del cliente", "Checklist firmado de cada visita."]],
    funciones: ["Equipos del cliente con serie, modelo y horas de uso", "Mantenimientos preventivos programados", "Checklist técnico con lecturas", "Reparaciones con garantía", "Historial por equipo para el cliente"],
    ejemplos: ["Plantas eléctricas", "Ascensores", "Bombas de agua", "Equipos industriales"],
  },
  {
    codigo: "instalaciones", ruta: "instalaciones", nombre: "Instalaciones", corto: "Instalaciones", activo: false,
    gancho: "Cada instalación con sus equipos, su garantía y el cliente firmando que quedó bien.",
    sub: "Cámaras, redes, cercos y aires: materiales, equipos instalados por sucursal, garantía y cobro.",
    servicio: "instalación", tecnico: "técnico",
    dolores: [["¿Qué se instaló ahí?", "Los equipos quedan en la ficha del cliente."], ["Garantía de un año", "Se calcula sola y se ve en cada visita."], ["Materiales que se pierden", "Salen del inventario por instalación."]],
    funciones: ["Equipos instalados por sucursal", "Materiales por instalación", "Garantía por meses", "Cotizaciones y anticipos", "Venta de equipos en la visita"],
    ejemplos: ["Cámaras", "Redes", "Cercos eléctricos", "Aires"],
  },
  {
    codigo: "seguridad", ruta: "seguridad", nombre: "Seguridad electrónica", corto: "Seguridad electrónica", activo: false,
    gancho: "Cámaras, alarmas y portones: instalación, mantenimiento y fallas, todo con historial.",
    sub: "Equipos de cada cliente, visitas de mantenimiento, atención de fallas con garantía y venta de equipos.",
    servicio: "servicio", tecnico: "técnico",
    dolores: [["La cámara 3 no graba", "La falla queda con su historial y su solución."], ["Mantenimiento anual", "Programado por cliente."], ["Vendí un DVR", "Se cobra en la visita."]],
    funciones: ["Equipos del cliente: cámaras, DVR, sensores, motores", "Atención de fallas con garantía", "Mantenimiento programado", "Venta de equipos en la visita", "Constancia firmada"],
    ejemplos: ["Cámaras", "Alarmas", "Portones eléctricos", "Control de acceso"],
  },
  {
    codigo: "vehiculos", ruta: "vehiculos", nombre: "Servicio a vehículos a domicilio", corto: "Vehículos a domicilio", activo: false,
    gancho: "Lavado, mecánica y polarizado donde está el carro, con cada servicio cobrado.",
    sub: "Rutas por técnico, servicios por vehículo del cliente, venta de productos y garantía.",
    servicio: "servicio", tecnico: "técnico",
    dolores: [["¿Cuál de los carros?", "Cada vehículo del cliente con su historial."], ["Lavado cada semana", "Servicios recurrentes."], ["Cobró allá", "Entra a caja con la ruta."]],
    funciones: ["Vehículos del cliente con placa y modelo", "Rutas por técnico", "Servicios recurrentes", "Venta de productos en el servicio", "Garantía por servicio"],
    ejemplos: ["Lavado a domicilio", "Mecánica ligera", "Polarizado"],
  },
  {
    codigo: "taller", ruta: "taller", nombre: "Taller mecánico", corto: "Taller", activo: false,
    gancho: "Cada carro que entra con su orden de taller, sus piezas y su garantía.",
    sub: "Órdenes de taller, piezas y mano de obra, checklist de recepción y cobro al entregar.",
    servicio: "servicio", tecnico: "mecánico",
    dolores: [["¿Cómo llegó el carro?", "Checklist de recepción con fotos."], ["Las piezas no cuadran", "Salen del inventario por orden."], ["Volvió por lo mismo", "La garantía lo dice."]],
    funciones: ["Órdenes de taller por vehículo", "Checklist de recepción con fotos", "Piezas y mano de obra", "Garantía por trabajo", "Cobro al entregar el vehículo"],
    ejemplos: ["Mecánica general", "Frenos", "Diagnóstico"],
  },
  {
    codigo: "otro", ruta: "otros-servicios", nombre: "Otros servicios en sitio", corto: "Otros servicios", activo: false,
    gancho: "Si mandas gente a casa del cliente, FactServi te organiza.",
    sub: "Rutas, visitas con firma y fotos, garantías, inventario y facturación, con los nombres que usa tu empresa.",
    servicio: "servicio", tecnico: "técnico",
    dolores: [["¿Dónde está cada técnico?", "La ruta del día de cada uno."], ["El cliente dice que no vinieron", "Hora, foto y firma."], ["Facturar a fin de mes", "Contratos y facturación e-CF."]],
    funciones: ["Rutas y agenda por técnico", "Visitas con fotos y firma", "Checklist propio", "Garantías", "Facturación e-CF y cuentas por cobrar"],
    ejemplos: ["Servicios técnicos", "Visitas programadas"],
  },
];

export const rubroServi = (ruta: string) => RUBROS_SERVI.find((r) => r.ruta === ruta);

/** Módulo extra opcional (fuera del rubro). Los planes no cambian. */
export const MODULO_EXTRA = {
  nombre: "Módulos de otro rubro",
  precio: 490,
  texto: "Tu rubro ya trae todo lo que necesita. Si quieres algo de otro rubro —por ejemplo, venta en la visita para una fumigadora o lecturas para un taller— lo agregas por RD$ 490 al mes cada uno.",
};
