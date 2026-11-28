import type { Metadata } from "next";
import MiCuenta from "@/components/tienda/MiCuenta";

export const metadata: Metadata = { title: "Mi cuenta", robots: { index: false, follow: false } };

export default function PaginaCuenta() {
  return (
    <section className="seccion" style={{ paddingTop: 36 }}>
      <div className="contenedor" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div><p className="ceja">Tienda Onetech</p><h1 className="h2" style={{ margin: "6px 0 0" }}>Mi cuenta</h1></div>
        <MiCuenta />
      </div>
    </section>
  );
}
