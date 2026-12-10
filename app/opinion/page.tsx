import type { Metadata } from "next";
import Opinion from "@/components/Opinion";

export const metadata: Metadata = { title: "Cuéntanos tu experiencia · Onetech", description: "Tu opinión sobre FactPOS, FactHome, FactServi o Prezcio nos ayuda a mejorar y a que otros negocios nos conozcan." };

export default function PaginaOpinion() {
  return (
    <section className="seccion" style={{ paddingTop: 48 }}>
      <div className="contenedor" style={{ maxWidth: 620 }}>
        <Opinion />
      </div>
    </section>
  );
}
