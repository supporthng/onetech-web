import type { Metadata, Viewport } from "next";
import AppValeria from "@/components/valeria-app/AppValeria";

export const metadata: Metadata = {
  title: { absolute: "Valeria · Onetech" },
  description: "Publicaciones, prospectos, resultados y chat con Valeria, la agente de marketing de Onetech.",
  manifest: "/valeria/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Valeria", statusBarStyle: "black-translucent" },
  icons: { apple: "/valeria/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0B1430", width: "device-width", initialScale: 1, viewportFit: "cover" };

/** La app de Valeria (portal.onetechrd.com/valeria): se instala en el celular desde el navegador. Sin cabecera ni pie del sitio (.portal). */
export default function PaginaValeria() {
  return <div className="portal"><AppValeria /></div>;
}
