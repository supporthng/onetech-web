import type { Metadata } from "next";
import Link from "next/link";
import Legal, { contactoLegal } from "@/components/Legal";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function Privacidad() {
  return (
    <Legal titulo="Política de privacidad">
      <p>Onessis Technology Group (Onetech), empresa registrada en la República Dominicana, es responsable de los datos personales que recibe por este sitio (onetechrd.com), su tienda, sus canales de contacto y sus sistemas FactPOS, FactServi y Prezcio. Los tratamos conforme a la Ley 172-13 de Protección de Datos de Carácter Personal.</p>

      <h2>1. Qué datos recibimos</h2>
      <ul>
        <li><b>Contacto:</b> nombre, empresa, teléfono, correo, el producto que te interesa y lo que nos escribes por el formulario, WhatsApp o correo.</li>
        <li><b>Cuenta de cliente de la tienda:</b> correo, contraseña (guardada cifrada; nadie en Onetech puede verla), nombre, teléfono, empresa, dirección de entrega y, si pides factura con comprobante fiscal, RNC o cédula y razón social.</li>
        <li><b>Compras y pedidos:</b> los productos o el plan que compras, el monto, la forma de pago y su estado. Si pagas con PayPal, PayPal nos comparte tu nombre, tu correo y el número de la transacción.</li>
        <li><b>Licencias:</b> el negocio, el plan y la fecha de vencimiento, para activar y renovar tu sistema.</li>
        <li><b>Navegación:</b> páginas vistas, tipo de dispositivo, ciudad aproximada y de dónde llegaste, mediante cookies y herramientas de medición (punto 4).</li>
      </ul>
      <p>No recibimos ni guardamos los datos de tu tarjeta: los maneja PayPal.</p>

      <h2>2. Para qué los usamos</h2>
      <ul>
        <li>Responderte, cotizarte y darte soporte.</li>
        <li>Procesar tus pedidos, coordinar la entrega y emitir tus comprobantes fiscales.</li>
        <li>Activar, renovar y administrar tus licencias.</li>
        <li>Enviarte por correo o WhatsApp la confirmación y el estado de tus pedidos.</li>
        <li>Saber qué páginas y anuncios funcionan, para mejorar el sitio y nuestra publicidad.</li>
        <li>Cumplir obligaciones fiscales y legales.</li>
      </ul>
      <p>No vendemos ni alquilamos tus datos personales.</p>

      <h2>3. Con quién los compartimos</h2>
      <p>Solo con proveedores que necesitamos para operar, que los tratan por cuenta nuestra:</p>
      <ul>
        <li><b>PayPal:</b> pagos en línea.</li>
        <li><b>Supabase y Vercel:</b> alojamiento del sitio, la tienda, las cuentas y los sistemas.</li>
        <li><b>Resend:</b> envío de los correos de confirmación de pedidos.</li>
        <li><b>Google (Analytics) y Meta (Pixel de Facebook e Instagram):</b> medición de visitas y de anuncios.</li>
        <li><b>WhatsApp:</b> cuando eliges escribirnos por ese medio.</li>
        <li><b>DGII y otras autoridades:</b> cuando la ley lo exige, por ejemplo para la facturación electrónica.</li>
      </ul>
      <p>Algunos de estos proveedores guardan los datos en servidores fuera de la República Dominicana, con medidas de seguridad propias.</p>

      <h2>4. Cookies y medición</h2>
      <p>Usamos cookies propias para mantener tu sesión y tu carrito. Además, Google Analytics y el Pixel de Meta usan cookies para contar visitas y medir los resultados de nuestros anuncios. Puedes bloquearlas o borrarlas desde la configuración de tu navegador; el sitio sigue funcionando sin ellas. El panel de administración y la sección «Mi cuenta» no se miden.</p>

      <h2>5. Datos dentro de tus sistemas</h2>
      <p>Lo que registras en FactPOS, FactServi o Prezcio (ventas, clientes, inventario, precios, servicios) es información de tu negocio. Onetech la aloja para que el sistema funcione y no la usa, no la vende ni accede a ella sin tu permiso, salvo para darte soporte cuando lo pidas o cuando la ley lo exija.</p>

      <h2>5.1 Aplicaciones conectadas a Facebook e Instagram</h2>
      <p>Algunas herramientas de Onetech, como nuestra aplicación de marketing, te permiten conectar tu página de Facebook y tu cuenta profesional de Instagram. Si las conectas:</p>
      <ul>
        <li>Recibimos de Meta, con tu autorización, el nombre e identificador de tu página y de tu cuenta, los permisos que aceptaste, tus publicaciones y sus estadísticas (alcance, interacciones).</li>
        <li>Usamos esos datos solo para crear, programar y publicar el contenido que tú apruebas y para mostrarte sus resultados. No los vendemos ni los usamos para publicidad de terceros.</li>
        <li>Las llaves de acceso que entrega Meta se guardan cifradas y solo las usa la aplicación para actuar en tu nombre.</li>
        <li>Puedes desconectar tus cuentas cuando quieras desde la aplicación o desde la configuración de Facebook (Configuración → Integraciones comerciales). Al desconectarlas dejamos de acceder a ellas, y puedes pedir que borremos lo recibido siguiendo los pasos de <Link href="/eliminar-datos">eliminación de datos</Link>.</li>
      </ul>
      <p>El uso de la información recibida de las plataformas de Meta cumple las Condiciones de la Plataforma de Meta.</p>

      <h2>5.2 Mensajes y comentarios en nuestras páginas (Valeria)</h2>
      <p>Cuando escribes a Onetech por Messenger o por mensaje directo de Instagram, o comentas en nuestras publicaciones, te puede responder Valeria, nuestra asistente virtual con inteligencia artificial. Siempre dice que es una asistente virtual.</p>
      <ul>
        <li>Recibimos de Meta tu nombre público, el identificador de la conversación, tus mensajes o tu comentario, y guardamos la conversación para poder seguirla y para que un asesor te atienda.</li>
        <li>Si nos das tu nombre, tu WhatsApp o tu correo, los guardamos para contactarte sobre lo que pediste (por ejemplo, una cotización o una demostración).</li>
        <li>El texto de la conversación se procesa con proveedores de inteligencia artificial solo para generar la respuesta; no lo usamos para publicidad ni lo vendemos.</li>
        <li>Puedes pedir hablar con una persona en cualquier momento. Las conversaciones se guardan hasta 12 meses, salvo que pidas antes su <Link href="/eliminar-datos">eliminación</Link>.</li>
      </ul>

      <h2>6. Cuánto tiempo los guardamos</h2>
      <p>Mientras tengas cuenta, licencia o una relación comercial con nosotros. Los datos de facturas y pagos se guardan por el tiempo que exigen las normas fiscales. Después se borran o se anonimizan.</p>

      <h2>7. Seguridad</h2>
      <p>Las conexiones van cifradas (HTTPS), las contraseñas se guardan cifradas y el acceso a los datos está limitado por permisos. Ningún sistema es infalible: si ocurre un incidente que afecte tus datos, te avisaremos.</p>

      <h2>8. Tus derechos</h2>
      <p>Puedes pedir acceso, corrección, actualización u oposición al uso de tus datos, o su eliminación, escribiéndonos {contactoLegal()}. Para borrar tu cuenta y tus datos sigue los pasos de <Link href="/eliminar-datos">eliminación de datos</Link>. Respondemos en un máximo de 10 días hábiles.</p>

      <h2>9. Menores de edad</h2>
      <p>Nuestros servicios son para negocios y personas mayores de 18 años. No recibimos datos de menores a sabiendas.</p>

      <h2>10. Cambios</h2>
      <p>Si cambiamos esta política, publicaremos la nueva versión aquí con su fecha. Para cualquier duda, escríbenos {contactoLegal()}.</p>
    </Legal>
  );
}
