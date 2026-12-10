import Medicion from "@/components/Medicion";
import type { Metadata } from "next";
import "@fontsource/sora/800.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { Cabecera, Pie, BotonWhatsApp } from "@/components/ui";
import { SITIO } from "@/lib/sitio";
import { DIRECCION } from "@/lib/datos";
import { ProveedorCarrito } from "@/components/tienda/Carrito";
import AgenteChat from "@/components/AgenteChat";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  openGraph: { type: "website", locale: "es_DO", siteName: "Onetech" },
  title: { default: "Onetech · Ingeniería para negocios que crecen", template: "%s · Onetech" },
  description: "Onessis Technology Group: software propio (FactPOS, FactServi, Prezcio) y equipos tecnológicos para empresas y oficinas en República Dominicana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <ProveedorCarrito>
          <Cabecera />
          <main>{children}</main>
          <Pie />
          <BotonWhatsApp />
          <AgenteChat />
        </ProveedorCarrito>
        <Analytics />
        <Medicion />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@type": "Organization", name: "Onessis Technology Group", alternateName: "Onetech", url: SITIO, logo: `${SITIO}/logo.svg`, foundingDate: "2016", areaServed: "DO", slogan: "Ingeniería para negocios que crecen", address: { "@type": "PostalAddress", streetAddress: DIRECCION.calle, addressLocality: DIRECCION.ciudad, addressRegion: DIRECCION.region, addressCountry: "DO" }, contactPoint: { "@type": "ContactPoint", telephone: "+1-809-723-0340", contactType: "sales", areaServed: "DO", availableLanguage: "Spanish" } }) }} />
      </body>
    </html>
  );
}
