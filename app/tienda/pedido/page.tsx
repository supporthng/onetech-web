import type { Metadata } from "next";
import { Suspense } from "react";
import Pedido from "@/components/tienda/Pedido";

export const metadata: Metadata = { title: "Tu pedido", robots: { index: false } };

export default function PaginaPedido() {
  return (
    <section className="seccion" style={{ paddingTop: 40 }}>
      <div className="contenedor" style={{ maxWidth: 820 }}>
        <Suspense><Pedido /></Suspense>
      </div>
    </section>
  );
}
