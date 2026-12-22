import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Cerrada from "@/components/tienda/Cerrada";
import { foto, publico, rd, type Producto, ajustesTienda } from "@/lib/tienda";
import { CONTACTO, PRODUCTOS, rutaDe } from "@/lib/datos";
import { Agregar } from "@/components/tienda/Carrito";
import Galeria from "@/components/tienda/Galeria";

export const revalidate = 60;

async function leer(slug: string) {
  const { data } = await publico().from("productos").select("*").eq("slug", slug).eq("activo", true).maybeSingle();
  return data as Producto | null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await leer((await params).slug);
  return p ? { title: p.nombre, description: p.resumen ?? undefined, openGraph: { images: p.fotos[0] ? [foto(p.fotos[0])!] : undefined } } : {};
}

export default async function Ficha({ params }: { params: Promise<{ slug: string }> }) {
  const a = await ajustesTienda();
  if (a && !a.abierta) return <Cerrada mensaje={a.mensaje_cerrada} />;
  const p = await leer((await params).slug);
  if (!p) notFound();
  const fotos = p.fotos.map((f) => foto(f)!);
  const sistema = PRODUCTOS.find((s) => s.slug === p.sistema);
  const consulta = CONTACTO.whatsapp ? `https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent(`Hola Onetech, tengo una pregunta sobre «${p.nombre}».`)}` : null;
  return (
    <section className="seccion" style={{ paddingTop: 36 }}>
      <div className="contenedor">
        <p style={{ margin: "0 0 20px", fontSize: 14 }} className="suave"><Link href="/tienda">Tienda</Link> › {p.nombre}</p>
        <div className="ficha">
          <Galeria fotos={fotos} nombre={p.nombre} />
          <div className="ficha-texto">
            {p.marca && <span className="marca-prod">{p.marca}</span>}
            <h1 className="h2" style={{ margin: 0 }}>{p.nombre}</h1>
            {p.resumen && <p className="lead" style={{ margin: 0 }}>{p.resumen}</p>}
            <div>
              {p.precio_antes && p.precio_antes > p.precio && <s className="antes">{rd(p.precio_antes)}</s>}
              <b className="precio" style={{ fontSize: 34 }}>{rd(p.precio)}</b>
              <span className="suave" style={{ fontSize: 13, marginLeft: 8 }}>ITBIS incluido</span>
            </div>
            <span className={p.existencia > 0 ? "stock" : "stock no"}>{p.existencia > 0 ? (p.existencia <= 3 ? `Quedan ${p.existencia}` : "Disponible") : "Por pedido · te confirmamos la entrega por WhatsApp"}</span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <Agregar grande l={{ id: p.id, slug: p.slug, nombre: p.nombre, precio: Number(p.precio), foto: fotos[0] ?? null, existencia: p.existencia }} />
              {consulta && <a className="btn btn-borde" href={consulta} target="_blank" rel="noopener">Preguntar por WhatsApp</a>}
            </div>
            {p.incluye.length > 0 && (<div><b>Incluye</b><ul className="lista-check" style={{ ["--c" as string]: "#3d7bff" }}>{p.incluye.map((x) => <li key={x}>{x}</li>)}</ul></div>)}
            {sistema && <p style={{ margin: 0, fontSize: 14 }} className="suave">Viene con <Link href={`/${rutaDe(sistema)}`} style={{ color: sistema.color }}>{sistema.nombre}</Link> instalado. La licencia del sistema se compra aparte.</p>}
            {p.garantia && <p style={{ margin: 0, fontSize: 14 }}><b>Garantía:</b> {p.garantia}</p>}
          </div>
        </div>
        {(p.descripcion || p.especificaciones.length > 0) && (
          <div className="ficha-detalle">
            {p.descripcion && <div><h2 className="h3">Descripción</h2><p className="texto-largo" style={{ whiteSpace: "pre-line" }}>{p.descripcion}</p></div>}
            {p.especificaciones.length > 0 && (
              <div><h2 className="h3">Especificaciones</h2>
                <table className="specs"><tbody>{p.especificaciones.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
