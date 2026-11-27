import type { Metadata } from "next";
import "@fontsource/sora/800.css";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "@fontsource/ibm-plex-mono/400.css";
import "./globals.css";
import { Cabecera, Pie } from "@/components/ui";

export const metadata: Metadata = {
  title: { default: "Onetech · Ingeniería para negocios que crecen", template: "%s · Onetech" },
  description: "Onessis Technology Group: software propio (FactPOS, FumiPOS, Prezcio) y equipos tecnológicos para empresas y oficinas en República Dominicana.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Cabecera />
        <main>{children}</main>
        <Pie />
      </body>
    </html>
  );
}
