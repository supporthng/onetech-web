import type { Metadata } from "next";
import { Suspense } from "react";
import Cotizacion from "@/components/tienda/Cotizacion";

export const metadata: Metadata = { title: "Tu cotización", robots: { index: false } };

export default function PaginaCotizacion() {
  return (
    <section className="seccion" style={{ paddingTop: 40 }}>
      <div className="contenedor" style={{ maxWidth: 860 }}>
        <Suspense><Cotizacion /></Suspense>
      </div>
    </section>
  );
}
