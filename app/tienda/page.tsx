import type { Metadata } from "next";
import Link from "next/link";
import { ajustesTienda, catalogo } from "@/lib/tienda";
import Cerrada from "@/components/tienda/Cerrada";
import { CONTACTO } from "@/lib/datos";
import Catalogo from "@/components/tienda/Catalogo";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Tienda de equipos",
  description: "Computadoras, impresoras, equipos de punto de venta, redes y combos listos con FactPOS, FactServi o Prezcio. Paga con PayPal, transferencia o contra entrega.",
};

export default async function Tienda() {
  const a = await ajustesTienda();
  if (a && !a.abierta) return <Cerrada mensaje={a.mensaje_cerrada} />;
  const { categorias, productos } = await catalogo();
  return (
    <>
      <section className="tienda-portada">
        <div className="contenedor">
          <p className="ceja">Tienda Onetech</p>
          <h1 className="h1" style={{ fontSize: "clamp(34px, 4.6vw, 54px)" }}>Equipos listos para trabajar.</h1>
          <p className="lead" style={{ maxWidth: 640 }}>Computadoras, impresoras, punto de venta y redes, y combos que llegan con tu sistema instalado. Paga en línea con PayPal, por transferencia o contra entrega.</p>
          <div className="garantias">
            <span>✓ Precios con ITBIS</span><span>✓ Te lo dejamos instalado</span><span>✓ Soporte de Onetech</span>
          </div>
        </div>
      </section>
      <section className="seccion" style={{ paddingTop: 32 }}>
        <div className="contenedor">
          {productos.length ? <Catalogo categorias={categorias} productos={productos} /> : (
            <div className="tarjeta" style={{ padding: 32, alignItems: "flex-start" }}>
              <h2 className="h3">Estamos cargando el catálogo.</h2>
              <p className="suave" style={{ margin: 0 }}>Mientras, dinos qué equipo necesitas y te lo cotizamos.</p>
              {CONTACTO.whatsapp && <a className="btn btn-azul" href={`https://wa.me/${CONTACTO.whatsapp}`}>Escribir por WhatsApp</a>}
            </div>
          )}
          <p className="suave" style={{ marginTop: 28, fontSize: 14 }}>¿Buscas algo que no está aquí? <Link href="/#contacto">Escríbenos</Link> y te lo conseguimos.</p>
        </div>
      </section>
    </>
  );
}
