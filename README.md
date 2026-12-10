# Onetech · sitio web

Sitio de Onessis Technology Group (Onetech): inicio, páginas de FactPOS, FactServi y Prezcio, y compra con PayPal.

- **Textos, contactos y precios:** `lib/datos.ts` (WhatsApp, correo, precios en US$ por sucursal, planes de PayPal y tasa de referencia en pesos).
- **Pago único:** `app/api/paypal/orden` crea la orden con el precio del servidor y `app/api/paypal/capturar` la cobra.
- **Mensual y anual:** suscripciones de PayPal; pega el ID de cada plan (`P-…`) en `planes` dentro de `lib/datos.ts`.

## Variables en Vercel

| Nombre | Valor |
|---|---|
| `PAYPAL_ENV` | `sandbox` para pruebas, `live` para cobrar de verdad |
| `PAYPAL_CLIENT_ID` | Client ID de la app de PayPal |
| `PAYPAL_CLIENT_SECRET` | Secret de la app de PayPal (no lo compartas) |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | El mismo Client ID |

Mientras falten el precio o las claves, el botón de PayPal aparece desactivado y el sitio invita a escribir.
