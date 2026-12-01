import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/cuenta", "/tienda/carrito", "/tienda/pedido", "/tienda/cotizacion"] }, sitemap: `${SITIO}/sitemap.xml` };
}
