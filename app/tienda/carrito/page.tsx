import type { Metadata } from "next";
import Pagar from "@/components/tienda/Pagar";
import { ajustesTienda, zonasEnvio } from "@/lib/tienda";
import Cerrada from "@/components/tienda/Cerrada";

export const metadata: Metadata = { title: "Carrito", robots: { index: false } };
export const revalidate = 60;

export default async function Carrito() {
  const [a, zonas] = await Promise.all([ajustesTienda(), zonasEnvio()]);
  if (a && !a.abierta) return <Cerrada mensaje={a.mensaje_cerrada} />;
  return (
    <section className="seccion" style={{ paddingTop: 40 }}>
      <div className="contenedor">
        <p className="ceja">Tienda Onetech</p>
        <h1 className="h2" style={{ margin: "8px 0 28px" }}>Tu carrito</h1>
        <Pagar contraEntrega={a?.contra_entrega ?? true} transferencia={!!a?.cuenta} envio={a?.envio ?? ""} zonas={zonas} />
      </div>
    </section>
  );
}
