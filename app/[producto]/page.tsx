import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CampoPixeles } from "@/components/ui";
import Contacto from "@/components/Contacto";
import { PRODUCTOS, desde, producto } from "@/lib/datos";

export const dynamicParams = false;
export function generateStaticParams() {
  return PRODUCTOS.map((p) => ({ producto: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ producto: string }> }): Promise<Metadata> {
  const p = producto((await params).producto);
  return p ? { title: `${p.nombre} · ${p.titulo}`, description: `${p.titulo}. ${p.para}` } : {};
}

export default async function PaginaProducto({ params }: { params: Promise<{ producto: string }> }) {
  const p = producto((await params).producto);
  if (!p) notFound();
  return (
    <>
      <section className="portada" style={{ borderTop: `4px solid ${p.paleta[1]}` }}>
        <CampoPixeles ancho={560} alto={460} colores={[p.paleta[2], p.paleta[1]]} />
        <div className="contenedor">
          <div className="texto" style={{ position: "relative", display: "flex", flexDirection: "column", gap: 22, maxWidth: 760 }}>
            <p className="ceja">Software by Onetech</p>
            <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.logo} alt="" width={88} height={88} style={{ borderRadius: 22, flex: "none" }} />
              <h1 className="h1" style={{ color: p.color }}>{p.nombre}</h1>
            </div>
            <p style={{ margin: 0, fontFamily: "var(--sora)", fontWeight: 800, fontSize: "clamp(20px, 2.4vw, 26px)", lineHeight: 1.15 }}>{p.titulo}</p>
            <p className="lead">{p.para}</p>
            {desde(p) && <p style={{ margin: 0, fontSize: 15, fontWeight: 600, color: p.color }}>{desde(p)}</p>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
              <Link href={`/comprar?p=${p.slug}`} className="btn" style={{ background: p.color, color: p.paleta[0] }}>Comprar {p.nombre}</Link>
              <a href="#contacto" className="btn btn-borde">Solicitar demostración</a>
              <a href={`https://${p.dominio}`} className="btn btn-borde">{p.dominio} ↗</a>
            </div>
          </div>
        </div>
      </section>

      <section className="seccion seccion-alt">
        <div className="contenedor">
          <div className="cabeza-seccion"><div><p className="ceja">Qué incluye</p><h2 className="h2">Lo que hace {p.nombre}.</h2></div></div>
          <div className="rejilla">
            {p.funciones.map((f, i) => (
              <div key={f} className="tarjeta" style={{ padding: 26, ["--c" as string]: p.color }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 13, letterSpacing: "0.2em", color: p.color }}>{String(i + 1).padStart(2, "0")}</span>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{f}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {p.ramas && (
        <section className="seccion">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Para tu tipo de negocio</p><h2 className="h2">{p.ramas.titulo}</h2></div>
              <p>{p.ramas.nota}</p>
            </div>
            <div className="rejilla">
              {p.ramas.items.map((r) => (
                <div key={r.nombre} className="tarjeta" style={{ padding: 24, gap: 8, borderTop: `3px solid ${p.color}` }}>
                  <h3 className="h3" style={{ fontSize: 17 }}>{r.nombre}</h3>
                  <p style={{ margin: 0, fontSize: 14 }} className="suave">{r.texto}</p>
                  {r.edicion && <Link href={`/comprar?p=${p.slug}&e=${r.edicion}`} style={{ marginTop: "auto", paddingTop: 6, fontSize: 14, fontWeight: 600, color: p.color, textDecoration: "none" }}>Comprar esta edición →</Link>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className={p.ramas ? "seccion seccion-alt" : "seccion"} id="contacto">
        <div className="contenedor" style={{ display: "flex", flexWrap: "wrap", gap: 48 }}>
          <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
            <p className="ceja">Demostración</p>
            <h2 className="h2">Míralo funcionando en tu negocio.</h2>
            <p style={{ margin: 0 }} className="suave">Déjanos tus datos y te mostramos {p.nombre} con tus propios productos y procesos.</p>
          </div>
          <Contacto interesInicial={p.nombre} />
        </div>
      </section>
    </>
  );
}
