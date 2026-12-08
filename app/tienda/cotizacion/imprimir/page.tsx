import type { Metadata } from "next";
import { Suspense } from "react";
import CotizacionImprimir from "@/components/tienda/CotizacionImprimir";

export const metadata: Metadata = { title: "Cotización · Onetech", robots: { index: false } };

export default function PaginaImprimir() {
  return <Suspense><CotizacionImprimir /></Suspense>;
}
