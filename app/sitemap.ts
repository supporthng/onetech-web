import type { MetadataRoute } from "next";
import { PRODUCTOS, rutaDe } from "@/lib/datos";
import { SITIO } from "@/lib/sitio";

export default function sitemap(): MetadataRoute.Sitemap {
  const rutas = ["", ...PRODUCTOS.map((p) => `/${rutaDe(p)}`), "/comprar", "/guia-ecf", "/terminos", "/privacidad", "/reembolsos", "/eliminar-datos"];
  return rutas.map((r) => ({ url: `${SITIO}${r}`, changeFrequency: "monthly", priority: r === "" ? 1 : 0.7 }));
}
