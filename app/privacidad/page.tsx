import type { Metadata } from "next";
import Legal, { contactoLegal } from "@/components/Legal";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function Privacidad() {
  return (
    <Legal titulo="Política de privacidad">
      <p>En Onessis Technology Group (Onetech) cuidamos tus datos personales conforme a la Ley 172-13 de Protección de Datos Personales de la República Dominicana.</p>

      <h2>Qué datos recibimos</h2>
      <ul>
        <li><b>Formulario de contacto:</b> nombre, empresa, teléfono, el producto que te interesa y tu mensaje.</li>
        <li><b>Compras:</b> el correo y el nombre que PayPal nos comparte para activar tu licencia. Los datos de tu tarjeta los maneja PayPal; Onetech no los recibe.</li>
        <li><b>Visitas:</b> estadísticas anónimas de las páginas que se ven, sin cookies de publicidad.</li>
      </ul>

      <h2>Para qué los usamos</h2>
      <p>Para responderte, activar tu licencia, emitir tus comprobantes y darte soporte. No vendemos ni alquilamos tus datos.</p>

      <h2>Datos dentro de tus sistemas</h2>
      <p>La información que registras en FactPOS, FumiPOS o Prezcio (ventas, clientes, inventario) es de tu negocio. Onetech no accede a ella sin tu permiso.</p>

      <h2>Con quién los compartimos</h2>
      <p>Solo con los servicios necesarios para operar: PayPal para los pagos y nuestros proveedores de alojamiento. También cuando una autoridad competente lo requiera por ley.</p>

      <h2>Tus derechos</h2>
      <p>Puedes pedir ver, corregir o borrar tus datos personales escribiéndonos {contactoLegal()}.</p>
    </Legal>
  );
}
