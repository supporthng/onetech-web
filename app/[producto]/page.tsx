import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CampoPixeles } from "@/components/ui";
import Contacto from "@/components/Contacto";
import { PRODUCTOS, SOPORTE_ANUAL, desde, producto } from "@/lib/datos";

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

      {(() => {
        const filas = (p.ediciones ?? [{ id: "", nombre: p.nombre, niveles: p.niveles, precios: p.precios }]).filter((e) => e.niveles);
        if (!filas.length) return null;
        const niv = filas[0].niveles!;
        const rd = (v: number | null) => (v == null ? "A medida" : `RD$ ${v.toLocaleString("es-DO")}`);
        return (
          <section className={p.ramas ? "seccion seccion-alt" : "seccion"} id="precios">
            <div className="contenedor">
              <div className="cabeza-seccion">
                <div><p className="ceja">Precios</p><h2 className="h2">Elige el nivel que necesitas.</h2></div>
                <p>{p.porNegocio ? "Precio mensual por negocio. Todas las funciones vienen en todos los planes; cambian los lectores, las sucursales y los usuarios incluidos." : `Precio mensual por sucursal. Todas las funciones vienen en todos los niveles; cambian ${p.slug === "fumipos" ? "los equipos" : "las cajas"} y el soporte.`}</p>
              </div>
              <div className="rejilla" style={{ marginBottom: 24 }}>
                {niv.map((n) => (
                  <div key={n.id} className="tarjeta" style={{ padding: 20, gap: 6, borderTop: `3px solid ${p.color}` }}>
                    <h3 className="h3" style={{ fontSize: 17 }}>{n.nombre}</h3>
                    <p style={{ margin: 0, fontSize: 14 }} className="suave">{n.incluye}</p>
                  </div>
                ))}
              </div>
              <div style={{ overflowX: "auto", border: "1px solid var(--borde)", borderRadius: 16 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 15, minWidth: 520 }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign: "left", padding: "12px 16px" }}>{p.ediciones ? "Edición" : "Sistema"}</th>
                      {niv.map((n) => <th key={n.id} style={{ textAlign: "right", padding: "12px 16px", color: p.color }}>{n.nombre}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map((e) => (
                      <tr key={e.id || "sistema"} style={{ borderTop: "1px solid var(--borde)" }}>
                        <td style={{ padding: "12px 16px", fontWeight: 600 }}>{e.nombre}</td>
                        {e.niveles!.map((n) => (
                          <td key={n.id} style={{ padding: "12px 16px", textAlign: "right" }}>
                            <Link href={`/comprar?p=${p.slug}${e.id ? `&e=${e.id}` : ""}&n=${n.id}`} style={{ color: "inherit" }}>{rd(n.precios.mensual)}</Link>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ margin: "16px 0 0", fontSize: 14 }} className="suave">{p.notaPrecios ?? `Pago anual: 2 meses gratis. También hay licencia de pago único con el primer año de soporte incluido; luego ${rd(SOPORTE_ANUAL)} al año (opcional). Precios en pesos; PayPal cobra el equivalente en US$.`}</p>
            </div>
          </section>
        );
      })()}

      <section className={p.ramas ? "seccion" : "seccion seccion-alt"} id="contacto">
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
