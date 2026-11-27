import type { Metadata } from "next";
import Link from "next/link";
import Legal, { contactoLegal } from "@/components/Legal";

export const metadata: Metadata = { title: "Términos y condiciones" };

export default function Terminos() {
  return (
    <Legal titulo="Términos y condiciones">
      <p>Estos términos regulan el uso de este sitio y la compra de licencias de los sistemas de Onessis Technology Group (Onetech): FactPOS, FumiPOS y Prezcio. Al comprar o usar un sistema aceptas estos términos.</p>

      <h2>1. Licencias</h2>
      <p>Al pagar recibes una licencia de uso, no la propiedad del software. Cada licencia cubre la cantidad de sucursales que compraste. No puedes revender, copiar, ceder ni modificar el software sin autorización escrita de Onetech.</p>

      <h2>2. Planes y pagos</h2>
      <ul>
        <li><b>Mensual y anual:</b> son suscripciones que se renuevan solas al final de cada periodo, hasta que las canceles.</li>
        <li><b>Pago único:</b> licencia sin fecha de vencimiento para la versión y las sucursales compradas.</li>
        <li>Los pagos en línea se procesan en PayPal y se cobran en dólares (US$). Onetech no recibe ni guarda los datos de tu tarjeta.</li>
        <li>Por cada pago emitimos el comprobante fiscal que corresponda.</li>
      </ul>

      <h2>3. Activación, instalación y soporte</h2>
      <p>Después del pago te enviamos la activación de tu licencia. La instalación, la capacitación y el soporte se acuerdan según el plan y lo que se haya cotizado.</p>

      <h2>4. Uso sin internet y licencias vencidas</h2>
      <p>Los sistemas pueden seguir operando sin conexión. Si una suscripción vence o no se renueva, el sistema puede pasar a modo de solo consulta hasta que se regularice el pago.</p>

      <h2>5. Tus datos</h2>
      <p>La información que registras en tu sistema es tuya. Onetech no la usa ni accede a ella sin tu permiso, salvo para darte soporte cuando lo pidas. Más detalles en la <Link href="/privacidad">política de privacidad</Link>.</p>

      <h2>6. Responsabilidad</h2>
      <p>Onetech trabaja para que los sistemas funcionen de forma correcta y continua, pero no responde por pérdidas causadas por mal uso, fallas de equipos o de conexión ajenas a Onetech, ni por datos que se registren de forma incorrecta.</p>

      <h2>7. Cancelaciones y reembolsos</h2>
      <p>Se rigen por la <Link href="/reembolsos">política de reembolsos</Link>.</p>

      <h2>8. Cambios y ley aplicable</h2>
      <p>Podemos actualizar estos términos y publicaremos la nueva versión en esta página. Se rigen por las leyes de la República Dominicana. Para cualquier duda, escríbenos {contactoLegal()}.</p>
    </Legal>
  );
}
