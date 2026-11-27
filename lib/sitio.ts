/** Dirección pública del sitio. Cuando tengas dominio propio, Vercel lo usa automáticamente. */
export const SITIO = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";
