import type { Metadata } from "next";
import Link from "next/link";
import Legal, { contactoLegal } from "@/components/Legal";
import { CONTACTO } from "@/lib/datos";

export const metadata: Metadata = { title: "Eliminación de datos" };

export default function EliminarDatos() {
  const tel = CONTACTO.whatsapp ? `${CONTACTO.whatsapp.slice(1, 4)}-${CONTACTO.whatsapp.slice(4, 7)}-${CONTACTO.whatsapp.slice(7)}` : null;
  return (
    <Legal titulo="Eliminación de datos">
      <p>Puedes pedir en cualquier momento que borremos tu cuenta y tus datos personales de Onetech, incluidos los que recibimos cuando nos escribes por Facebook, Instagram o WhatsApp.</p>

      <h2>Cómo pedirlo</h2>
      <ol>
        <li>Escríbenos {contactoLegal()}{tel ? ` o por WhatsApp al ${tel}` : ""} con el asunto <b>«Eliminar mis datos»</b>.</li>
        <li>Indica el correo o el teléfono con que te registraste, para encontrar tus datos.</li>
        <li>Te confirmamos que recibimos la solicitud y, en un máximo de 10 días hábiles, que tus datos fueron borrados.</li>
      </ol>

      <h2>Qué se borra</h2>
      <ul>
        <li>Tu cuenta de cliente de la tienda, con tu contraseña, tus datos de contacto y tu dirección.</li>
        <li>Tus conversaciones y datos de contacto guardados por Onetech.</li>
        <li>Si conectaste Facebook o Instagram a una aplicación de Onetech: las llaves de acceso, los datos de tus páginas y cuentas, y el contenido y las estadísticas que recibimos de Meta.</li>
        <li>Si tienes un sistema (FactPOS, FactServi o Prezcio) y lo das de baja, los datos de tu negocio en nuestros servidores, después de darte la opción de descargarlos.</li>
      </ul>

      <h2>Qué se conserva</h2>
      <p>Las facturas, los pagos y los comprobantes fiscales se guardan por el tiempo que exige la ley, sin usarlos para otro fin. Más detalles en la <Link href="/privacidad">política de privacidad</Link>.</p>
    </Legal>
  );
}
