import type { Metadata } from "next";
import Legal, { contactoLegal } from "@/components/Legal";

export const metadata: Metadata = { title: "Cancelaciones y reembolsos" };

export default function Reembolsos() {
  return (
    <Legal titulo="Cancelaciones y reembolsos">
      <h2>Suscripciones mensuales y anuales</h2>
      <ul>
        <li>Puedes cancelar cuando quieras desde tu cuenta de PayPal o escribiéndonos. No hay penalidad.</li>
        <li>Al cancelar, el sistema sigue activo hasta el final del periodo que ya pagaste y no se vuelve a cobrar.</li>
        <li>No se reembolsan periodos ya iniciados.</li>
      </ul>

      <h2>Licencias de pago único</h2>
      <ul>
        <li>Puedes pedir el reembolso completo dentro de los 7 días siguientes al pago si la licencia todavía no se ha activado.</li>
        <li>Una vez activada e instalada, la licencia no es reembolsable.</li>
      </ul>

      <h2>Pruebas gratis</h2>
      <p>FactPOS, FactHome, FactServi y Prezcio incluyen 15 días de prueba. Si cancelas antes de que termine, no se te cobra.</p>

      <h2>Equipos de la tienda</h2>
      <ul>
        <li>Puedes devolver un equipo dentro de los 7 días siguientes a la entrega si está sin usar, completo y en su empaque original. Te devolvemos el monto del equipo; el envío no es reembolsable.</li>
        <li>Si un equipo llega dañado o con defecto de fábrica, avísanos dentro de las 48 horas siguientes a la entrega y lo cambiamos.</li>
        <li>Después de esos plazos aplica la garantía indicada en el producto.</li>
        <li>Las licencias de sistema incluidas en un combo siguen las reglas de su plan.</li>
      </ul>

      <h2>Cómo pedirlo</h2>
      <p>Escríbenos {contactoLegal()} con el correo de la compra y el número de pedido o de transacción de PayPal. El reembolso se hace por el mismo medio con que pagaste: PayPal o transferencia.</p>
    </Legal>
  );
}
