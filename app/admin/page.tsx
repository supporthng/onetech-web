import type { Metadata } from "next";
import Admin from "@/components/tienda/Admin";

export const metadata: Metadata = { title: "Administración de la tienda", robots: { index: false, follow: false } };

export default function PaginaAdmin() {
  return (
    <section className="seccion" style={{ paddingTop: 36 }}>
      <div className="contenedor"><Admin /></div>
    </section>
  );
}
