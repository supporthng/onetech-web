import { NextResponse, type NextRequest } from "next/server";

/** portal.onetechrd.com es la dirección del panel de administración: su portada es /admin. */
const PORTAL = "portal.onetechrd.com";

export function proxy(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().replace(/^www\./, "");
  if (host !== PORTAL) return NextResponse.next();
  const res = req.nextUrl.pathname === "/" ? NextResponse.rewrite(new URL("/admin", req.url)) : NextResponse.redirect(new URL("/", req.url), 308);
  res.headers.set("x-robots-tag", "noindex, nofollow");
  return res;
}

// Solo la portada y /admin: el resto (API, imágenes, estilos) se sirve igual en los dos dominios.
export const config = { matcher: ["/", "/admin"] };
