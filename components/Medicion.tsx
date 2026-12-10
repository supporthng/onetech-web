"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { medir } from "@/lib/medir";

const GA = process.env.NEXT_PUBLIC_GA_ID;
// Píxel de Meta del conjunto de datos «Onetech Marketing». No es secreto (va a la vista en la página); la variable manda si está puesta.
// Si en la variable se pegó el código completo de Meta, se toma solo el número.
const PIXEL = /\d{12,20}/.exec(process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "")?.[0] || "1729641602173150";
const PRIVADAS = /^\/(admin|cuenta|marketing)(\/|$)/;

/** Google Analytics 4 + Pixel de Meta. No carga nada si las variables no están puestas, ni en el panel. */
export default function Medicion() {
  const ruta = usePathname();
  const primera = useRef(true);

  // Página vista al navegar (la primera la cuentan los propios scripts)
  useEffect(() => {
    if (primera.current) { primera.current = false; return; }
    if (PRIVADAS.test(ruta)) return;
    const w = window as Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
    w.gtag?.("event", "page_view", { page_path: ruta, page_location: location.href });
    w.fbq?.("track", "PageView");
  }, [ruta]);

  // Clics a WhatsApp en cualquier parte del sitio
  useEffect(() => {
    const clic = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest?.("a") as HTMLAnchorElement | null;
      if (!a) return;
      if (/wa\.me|api\.whatsapp\.com/.test(a.href)) medir("contacto", { origen: `whatsapp ${location.pathname}` });
      else if (a.href.startsWith("tel:")) medir("contacto", { origen: `telefono ${location.pathname}` });
    };
    document.addEventListener("click", clic, true);
    return () => document.removeEventListener("click", clic, true);
  }, []);

  if (PRIVADAS.test(ruta)) return null;
  return (
    <>
      {GA && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${GA}');`}</Script>
        </>
      )}
      {PIXEL && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${PIXEL}');fbq('track','PageView');`}</Script>
      )}
    </>
  );
}
