import type { Metadata } from "next";
import Admin from "@/components/tienda/Admin";

export const metadata: Metadata = { title: { absolute: "Portal Onetech" }, robots: { index: false, follow: false } };

/** El portal (portal.onetechrd.com) va sin la cabecera ni el pie del sitio: los oculta la clase .portal (ver globals.css). */
export default function PaginaAdmin() {
  return <div className="portal"><Admin /></div>;
}
