/** Dirección pública del sitio: el dominio propio en producción; en desarrollo, la local. */
export const SITIO = process.env.VERCEL_ENV === "production"
  ? "https://www.onetechrd.com"
  : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000";
