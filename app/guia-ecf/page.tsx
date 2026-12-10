import type { Metadata } from "next";
import { CONTACTO, EMPRESA } from "@/lib/datos";

export const metadata: Metadata = {
  title: "Guía gratis: prepara tu negocio para la factura electrónica (e-CF)",
  description: "Qué es el e-CF, en qué va el plazo de la DGII y los pasos para empezar a facturar electrónicamente en República Dominicana.",
};

/** Fecha de la última revisión del estado de los plazos. Cámbiala cada vez que se actualice la sección «En qué va el plazo». */
const REVISADO = "10 de diciembre de 2026";

const PASOS: [string, string][] = [
  ["Ten tu RNC al día y tu clave de la Oficina Virtual", "La solicitud se hace en la Oficina Virtual de la DGII. Si no tienes la clave o tus datos están viejos, empieza por ahí."],
  ["Consigue el certificado digital", "Es la firma electrónica de tus facturas. Se compra a una entidad autorizada por INDOTEL; si vas a usar el Facturador Gratuito de la DGII, ella misma te da uno."],
  ["Elige el sistema con que vas a facturar", "Un sistema que emita e-CF desde tu caja, para no facturar dos veces. Revisa que también lleve inventario, cuadre y cuentas por cobrar."],
  ["Solicita ser emisor electrónico", "En la Oficina Virtual, menú Solicitudes, con el formulario de emisor electrónico. La respuesta llega a tu buzón de la Oficina Virtual."],
  ["Pasa el set de pruebas", "La DGII te pide emitir comprobantes de prueba para validar que tu sistema cumple. Con un sistema preparado, esta parte es guiada."],
  ["Recibe la autorización y empieza a emitir", "Cuando apruebas las pruebas y la declaración, la DGII te habilita y ya facturas con e-CF."],
];

const ANTES: string[] = [
  "Carga tus productos con su código, precio e ITBIS correctos: así cada factura sale bien desde el primer día.",
  "Enseña a tus cajeros a facturar en el sistema nuevo antes de la fecha.",
  "Ten un plan para cuando se va el internet: el sistema debe seguir vendiendo y enviar después.",
  "Habla con tu contador: te dice en qué grupo estás y cómo te afecta.",
];

export default function GuiaEcf() {
  const wa = CONTACTO.whatsapp ? `https://api.whatsapp.com/send?phone=${CONTACTO.whatsapp}&text=${encodeURIComponent("Hola Onetech 👋 Leí la guía del e-CF y quiero prepararme.")}` : null;
  return (
    <section className="seccion" style={{ paddingTop: 56 }}>
      <div className="contenedor legal">
        <p className="ceja">{EMPRESA.nombre} · Guía gratis</p>
        <h1 className="h2" style={{ marginTop: 12 }}>Prepara tu negocio para la factura electrónica (e-CF)</h1>
        <p className="suave" style={{ fontSize: 14 }}>Revisada el {REVISADO}. Información general, no es asesoría fiscal.</p>

        <h2>Qué es el e-CF</h2>
        <p>Es el comprobante fiscal electrónico: tu factura con NCF, pero firmada digitalmente y enviada a la DGII en el momento. La Ley 32-23 lo hace obligatorio para todos los negocios del país, por etapas según el tamaño.</p>

        <h2>En qué va el plazo</h2>
        <ul>
          <li><b>Grandes y medianos contribuyentes:</b> ya deben facturar con e-CF.</li>
          <li><b>Pequeños, micro y no clasificados:</b> su plazo venció el 15 de noviembre de 2026. La DGII anunció que lo ampliará para micro y pequeños, y a principios de diciembre todavía evaluaba la nueva fecha.</li>
          <li>Confirma siempre la fecha vigente en <a href="https://dgii.gov.do" target="_blank" rel="noopener">dgii.gov.do</a>. Una prórroga da tiempo, pero no quita la obligación: el que se prepara ahora no corre al final.</li>
        </ul>

        <h2>Los 6 pasos para facturar con e-CF</h2>
        <ol>
          {PASOS.map(([t, d]) => <li key={t} style={{ marginBottom: 10 }}><b>{t}.</b> {d}</li>)}
        </ol>

        <h2>Antes del primer día</h2>
        <ul>{ANTES.map((x) => <li key={x}>{x}</li>)}</ul>

        <h2>Cómo te ayuda Onetech</h2>
        <p><b>FactPOS</b> (colmados, minimarkets, supermercados y licorerías), <b>FactHome</b> (mueblerías y tiendas de electrodomésticos) y <b>FactServi</b> (fumigadoras y empresas de servicios) ya emiten e-CF firmada en tu negocio, con el padrón de la DGII, y siguen vendiendo aunque se vaya el internet. Te ayudamos a dejar todo listo.</p>
        {wa && <p><a className="btn btn-azul" href={wa}>Quiero prepararme · WhatsApp</a></p>}
        <p className="suave" style={{ fontSize: 14 }}>Fuentes: Ley 32-23 de Facturación Electrónica y guías de la DGII sobre el proceso para ser emisor electrónico.</p>
      </div>
    </section>
  );
}
