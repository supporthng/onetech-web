import type { Metadata } from "next";
import Comprar from "@/components/Comprar";

export const metadata: Metadata = { title: "Comprar software", description: "Compra FactPOS, FactServi o Prezcio y paga en línea con PayPal." };

export default async function PaginaComprar({ searchParams }: { searchParams: Promise<{ p?: string; e?: string; n?: string }> }) {
  const { p, e, n } = await searchParams;
  return (
    <section className="seccion" style={{ paddingTop: 64 }}>
      <div className="contenedor">
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 32 }}>
          <p className="ceja">Comprar software</p>
          <h1 className="h2">Elige tu sistema y paga en línea.</h1>
        </div>
        <Comprar key={`${p ?? "inicio"}-${e ?? ""}-${n ?? ""}`} inicial={p} edicionInicial={e} nivelInicial={n} />
      </div>
    </section>
  );
}
