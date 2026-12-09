import { NextResponse, type NextRequest } from "next/server";

/** portal.onetechrd.com es la dirección del panel de administración: su portada es /admin. */
const PORTAL = "portal.onetechrd.com";

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().replace(/^www\./, "");
  // El panel ya no vive en onetechrd.com/admin: se manda al portal (solo en el dominio propio, no en vistas previas).
  // ?sitio=1 lo deja abrir aquí: Marketing con IA usa la sesión de www.onetechrd.com.
  if (host === "onetechrd.com" && req.nextUrl.pathname === "/admin" && !req.nextUrl.searchParams.has("sitio")) return NextResponse.redirect(`https://${PORTAL}/`, 308);
  if (host === "onetechrd.com" && req.nextUrl.pathname === "/marketing") {
    const u = new URL(`https://${PORTAL}/`); u.search = req.nextUrl.search; u.searchParams.set("pestana", "marketing");
    return NextResponse.redirect(u, 308);
  }
  // La app de Valeria vive en el portal (ahí está la sesión): desde el sitio se manda allá.
  if (host === "onetechrd.com" && req.nextUrl.pathname === "/valeria") {
    const u = new URL(`https://${PORTAL}/valeria`); u.search = req.nextUrl.search;
    return NextResponse.redirect(u, 308);
  }
  if (host !== PORTAL) return NextResponse.next();
  if (req.nextUrl.pathname === "/valeria") { const r = NextResponse.next(); r.headers.set("x-robots-tag", "noindex, nofollow"); return r; }
  const res = req.nextUrl.pathname === "/" ? NextResponse.rewrite(new URL("/admin", req.url)) : NextResponse.redirect(new URL("/", req.url), 308);
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

// Solo la portada y /admin: el resto (API, imágenes, estilos) se sirve igual en los dos dominios.
export const config = { matcher: ["/", "/admin", "/marketing", "/valeria"] };
