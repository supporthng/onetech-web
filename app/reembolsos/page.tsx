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

      <h2>Prezcio · prueba gratis</h2>
      <p>Prezcio incluye 30 días de prueba. Si cancelas antes de que termine, no se te cobra.</p>

      <h2>Cómo pedirlo</h2>
      <p>Escríbenos {contactoLegal()} con el correo de la compra y el número de transacción de PayPal. El reembolso se hace por PayPal, al mismo medio con que pagaste.</p>
    </Legal>
  );
}
