import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CampoPixeles } from "@/components/ui";
import { Pantalla } from "@/components/Pantalla";
import Precios from "@/components/Precios";
import { ECF, PREGUNTAS, PRUEBA, descargas } from "@/lib/contenido-producto";
import Contacto from "@/components/Contacto";
import { BotonRegistro, PuertaDescargas } from "@/components/Registro";
import { SITIO } from "@/lib/sitio";
import { MODULO_EXTRA } from "@/lib/rubros-servi";
import { PRODUCTOS, SOPORTE_ANUAL, desde, producto, type Producto, rutaDe } from "@/lib/datos";

export const dynamicParams = false;
export const revalidate = 3600;
export function generateStaticParams() {
  return PRODUCTOS.map((p) => ({ producto: rutaDe(p) }));
}

export async function generateMetadata({ params }: { params: Promise<{ producto: string }> }): Promise<Metadata> {
  const p = producto((await params).producto);
  return p ? { title: `${p.nombre} · ${p.titulo}`, description: `${p.titulo}. ${p.para}` } : {};
}

export default async function PaginaProducto({ params }: { params: Promise<{ producto: string }> }) {
  const p = producto((await params).producto);
  if (!p) notFound();
  // Colores de la marca que se leen bien sobre fondo oscuro
  const luz = (h: string) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const vivos = p.paleta.slice(1).filter((c) => luz(c) > 0.45);
  const ventajas = VENTAJAS[p.slug];
  const grupos = await descargas(p.slug);
  const prueba = PRUEBA[p.slug];
  const principal = grupos[0]?.items[0]?.url ?? null;
  const minimo = Math.min(...[p.precios.mensual, ...(p.ediciones ?? []).map((e) => e.precios.mensual), ...(p.niveles ?? []).map((n) => n.precios.mensual)].filter((x): x is number => x != null));
  const ld = [
    {
      "@context": "https://schema.org", "@type": "SoftwareApplication", name: p.nombre, description: `${p.titulo}. ${p.para}`,
      applicationCategory: "BusinessApplication", operatingSystem: "Windows, Android, iOS, Web", url: `${SITIO}/${rutaDe(p)}`, inLanguage: "es",
      publisher: { "@type": "Organization", name: "Onessis Technology Group", url: SITIO },
      ...(Number.isFinite(minimo) ? { offers: { "@type": "Offer", price: minimo, priceCurrency: "DOP", url: `${SITIO}/${rutaDe(p)}#precios`, availability: "https://schema.org/InStock" } } : {}),
    },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: PREGUNTAS[p.slug].map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <section className="portada portada-producto" style={{ ["--c" as string]: p.color, ["--c1" as string]: p.paleta[1], ["--c2" as string]: p.paleta[2] ?? p.paleta[1] }}>
        <div className="brillo" aria-hidden="true" />
        <CampoPixeles ancho={560} alto={460} colores={[p.paleta[2], p.paleta[1]]} />
        <div className="contenedor interior">
          <div className="texto" style={{ position: "relative", gap: 20 }}>
            <p className="ceja">Software by Onetech</p>
            <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.logo} alt="" width={72} height={72} style={{ borderRadius: 18, flex: "none", boxShadow: `0 10px 40px ${p.color}55` }} />
              <h1 className="h1" style={{ color: p.color }}>{p.nombre}</h1>
            </div>
            <p style={{ margin: 0, fontFamily: "var(--sora)", fontWeight: 800, fontSize: "clamp(22px, 2.6vw, 30px)", lineHeight: 1.15 }}>{p.titulo}</p>
            <p className="lead">{p.para}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
              <a href="#precios" className="btn" style={{ background: p.color, color: p.paleta[0] }}>Ver planes y precios</a>
              <BotonRegistro className="btn btn-borde">Descargar prueba gratis</BotonRegistro>
              {p.slug === "factpos" && <a href="https://factpos.app/demo" className="btn btn-borde" rel="noopener">Ver la demo ↗</a>}
              <a href="#contacto" className="btn btn-borde">Solicitar demostración</a>
            </div>
            {desde(p) && <p style={{ margin: 0, fontSize: 14 }} className="suave"><b style={{ color: p.color }}>{desde(p)}</b> · pago en línea con PayPal</p>}
          </div>
          <Pantalla p={p} />
        </div>
      </section>

      <div className="ventajas" style={{ ["--c" as string]: p.color }}>
        <div className="contenedor">
          {ventajas.map(([t, d], i) => (
            <div key={t}><b style={{ color: vivos[i % vivos.length] }}>{t}</b><span>{d}</span></div>
          ))}
        </div>
      </div>

      <div className="cuerpo-producto">
      <section className="seccion" id="funciones">
        <div className="contenedor">
          <div className="cabeza-seccion"><div><p className="ceja">Qué incluye</p><h2 className="h2">Lo que hace {p.nombre}.</h2></div></div>
          <div className="rejilla funciones">
            {p.funciones.map((f, i) => {
              const c = vivos[i % vivos.length];
              return (
                <div key={f} className="tarjeta funcion" style={{ ["--c" as string]: c }}>
                  <span className="icono-color"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{ICONOS[p.slug][i % ICONOS[p.slug].length]}</svg></span>
                  <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{f}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {p.cargaPrecios && (
        <section className="seccion" id="carga">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Carga de precios</p><h2 className="h2">Tus precios, desde donde ya los tienes.</h2></div>
              <p>Elige una forma o combínalas por sucursal. Los verificadores reciben los cambios solos y, si se cae el internet, siguen con los últimos precios.</p>
            </div>
            <div className="rejilla carga">
              {p.cargaPrecios.map((m, i) => {
                const c = vivos[i % vivos.length];
                return (
                  <div key={m.titulo} className="tarjeta funcion" style={{ ["--c" as string]: c }}>
                    <span className="icono-color"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{CARGA[m.icono]}</svg></span>
                    <h3 className="h3" style={{ fontSize: 18 }}>{m.titulo}</h3>
                    <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55 }} className="suave">{m.texto}</p>
                    <p style={{ margin: "auto 0 0", paddingTop: 8, fontSize: 13, fontWeight: 600, color: c }}>{m.nota}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {p.slug === "factpos" && (
        <section className="seccion" id="ecf">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Facturación electrónica</p><h2 className="h2">De la venta a la DGII, sin que el cajero haga nada extra.</h2></div>
              <p>FactPOS genera, firma y envía tus e-CF desde tu propio servidor, te guía en la certificación y revisa que todo esté en orden antes de dejarte facturar.</p>
            </div>
            <ol className="pasos-inicio" style={{ ["--c" as string]: p.color }}>
              {ECF.pasos.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
            </ol>
            <div className="ecf-dos">
              <div className="tarjeta" style={{ padding: 24 }}>
                <h3 className="h3" style={{ fontSize: 18 }}>Certificación ante la DGII, paso por paso</h3>
                <ol className="etapas" style={{ ["--c" as string]: p.color }}>
                  {ECF.certificacion.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
                </ol>
                <p className="suave" style={{ margin: 0, fontSize: 13 }}>La autorización como emisor la otorga la DGII. FactPOS la prepara y la acompaña.</p>
              </div>
              <div className="tarjeta" style={{ padding: 24 }}>
                <h3 className="h3" style={{ fontSize: 18 }}>Lo que ya viene resuelto</h3>
                <ul className="lista-check" style={{ ["--c" as string]: p.color }}>{ECF.extras.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
            </div>
          </div>
        </section>
      )}

      {p.ramas && (
        <section className="seccion" id="ediciones">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Para tu tipo de negocio</p><h2 className="h2">{p.ramas.titulo}</h2></div>
              <p>{p.ramas.nota}</p>
            </div>
            <div className="rejilla">
              {p.ramas.items.map((r, i) => {
                const c = vivos[i % vivos.length];
                return (
                  <div key={r.nombre} className="tarjeta rama" style={{ ["--c" as string]: c }}>
                    <span className="punto" />
                    <h3 className="h3" style={{ fontSize: 17 }}>{r.nombre}{r.pronto && <small className="suave" style={{ marginLeft: 8, fontSize: 11, fontWeight: 600, letterSpacing: ".08em", textTransform: "uppercase" }}>pronto</small>}</h3>
                    <p style={{ margin: 0, fontSize: 14 }} className="suave">{r.texto}</p>
                    {r.href && <Link href={r.href} style={{ marginTop: "auto", paddingTop: 6, fontSize: 14, fontWeight: 600, color: c, textDecoration: "none" }}>Ver FactServi para este rubro →</Link>}
                    {r.edicion && <Link href={`/comprar?p=${p.slug}&e=${r.edicion}`} style={{ marginTop: "auto", paddingTop: 6, fontSize: 14, fontWeight: 600, color: c, textDecoration: "none" }}>Comprar esta edición →</Link>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {(p.niveles || p.ediciones?.some((e) => e.niveles)) && (
        <section className="seccion" id="precios">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Precios</p><h2 className="h2">Elige el plan que necesitas.</h2></div>
              <p>{p.porNegocio ? "Todas las funciones en todos los planes; cambian los lectores, las sucursales y los usuarios." : p.slug === "fumipos" ? "Todas las funciones en todos los niveles; cambian los equipos y el soporte." : "Cambian las cajas y el soporte; el verificador de precios y la consulta de precios desde el celular vienen del plan Pro en adelante."}</p>
            </div>
            <Precios p={p} />
            {p.slug === "fumipos" && <p style={{ margin: "14px 0 0", fontSize: 14 }} className="suave"><b style={{ color: p.color }}>Opcional · {MODULO_EXTRA.nombre}:</b> {MODULO_EXTRA.texto}</p>}
            <p style={{ margin: "20px 0 0", fontSize: 13 }} className="suave">{p.notaPrecios ?? `${p.slug === "factpos" ? "La instalación tiene un costo adicional. " : ""}También hay licencia de pago único con el primer año de soporte incluido; luego RD$ ${SOPORTE_ANUAL.toLocaleString("es-DO")} al año (opcional). Precios en pesos; PayPal cobra el equivalente en US$.`}</p>
          </div>
        </section>
      )}

      <section className="seccion" id="descargas">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Descargas</p><h2 className="h2">Descárgalo y pruébalo {prueba} días gratis.</h2></div>
            <p>Sin tarjeta. Registra tu empresa, descárgalo y, cuando quieras seguir, compras tu plan en línea: todo lo configurado se queda.</p>
          </div>
          <PuertaDescargas marca={{ slug: p.slug, nombre: p.nombre, logo: p.logo, color: p.color, fondo: p.paleta[0], dias: prueba }} principal={principal}>
          <div className="descargas">
            {grupos.map((g) => (
              <div key={g.titulo} className="grupo-descarga">
                <div><h3 className="h3" style={{ fontSize: 18 }}>{g.titulo}</h3><p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>{g.texto}</p></div>
                {g.items.map((d) => (
                  <div key={d.titulo} className="descarga" style={{ ["--c" as string]: p.color }}>
                    <span className="icono-color" style={{ ["--c" as string]: p.color }}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{PLATAFORMA[d.plataforma]}</svg></span>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <b>{d.titulo}</b> <span className="chip-plataforma">{d.nota ?? d.plataforma}</span>
                      <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>{d.detalle}</p>
                      {d.opciones && (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
                          {d.opciones.map((o) => <a key={o.texto} className="btn btn-borde boton-descarga" href={o.url} rel="noopener">↓ {o.texto}</a>)}
                        </div>
                      )}
                    </div>
                    {!d.opciones && d.url && <a className="btn boton-descarga lleno" href={d.url} rel="noopener" style={{ background: p.color, color: p.paleta[0] }}>↓ Descargar</a>}
                  </div>
                ))}
              </div>
            ))}
          </div>
          </PuertaDescargas>
        </div>
      </section>

      <section className="seccion" id="empezar">
        <div className="contenedor">
          <div className="cabeza-seccion"><div><p className="ceja">Cómo empezamos</p><h2 className="h2">De la demo a trabajar con {p.nombre}.</h2></div></div>
          <ol className="pasos-inicio" style={{ ["--c" as string]: p.color }}>
            {[
              ["Demo", `Te mostramos ${p.nombre} con los datos de tu negocio, en tu local o por videollamada.`],
              ["Instalación", "Descargas el sistema o lo instalamos nosotros. Te ayudamos a cargar tus datos."],
              [`Prueba de ${prueba} días`, "Úsalo de verdad, sin pagar. Lo que configures en la prueba se queda."],
              ["Eliges tu plan", "Pagas en línea con PayPal, mensual o anual, y activamos tu licencia."],
            ].map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
          </ol>
        </div>
      </section>

      <section className="seccion" id="preguntas">
        <div className="contenedor" style={{ maxWidth: 900 }}>
          <div className="cabeza-seccion"><div><p className="ceja">Preguntas frecuentes</p><h2 className="h2">Lo que más nos preguntan.</h2></div></div>
          <div className="preguntas" style={{ ["--c" as string]: p.color }}>
            {PREGUNTAS[p.slug].map(([q, r]) => <details key={q}><summary>{q}</summary><p>{r}</p></details>)}
          </div>
        </div>
      </section>

      <section className="seccion" id="contacto">
        <div className="contenedor" style={{ display: "flex", flexWrap: "wrap", gap: 48 }}>
          <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
            <p className="ceja">Demostración</p>
            <h2 className="h2">Míralo funcionando en tu negocio.</h2>
            <p style={{ margin: 0 }} className="suave">Déjanos tus datos y te mostramos {p.nombre} con tus propios productos y procesos.</p>
            <ul className="lista-check" style={{ ["--c" as string]: p.color }}>
              <li>Demostración con los datos de tu negocio</li>
              <li>Te recomendamos {p.ediciones ? "la edición y el nivel" : "el plan"} que te conviene</li>
              <li>Instalación y capacitación por Onetech</li>
              <li>Soporte local en República Dominicana</li>
            </ul>
          </div>
          <Contacto interesInicial={p.nombre} color={p.color} colorTexto={p.paleta[0]} />
        </div>
      </section>
      </div>
    </>
  );
}

const PLATAFORMA = {
  Windows: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  Android: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>,
  Celular: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2M10 6h4" /></>,
};

const VENTAJAS: Record<Producto["slug"], [string, string][]> = {
  factpos: [["e-CF", "Facturación electrónica DGII"], ["Sin internet", "Cada caja sigue vendiendo"], ["Multisucursal", "Todo desde una administración"], ["4 ediciones", "Para tu tipo de negocio"]],
  facthome: [["A plazos", "Meses, quincenas o semanas"], ["Cobranza", "Rutas y app del cobrador"], ["Entregas", "Con firma, series y garantía"], ["e-CF", "Facturación electrónica DGII"]],
  fumipos: [["En ruta", "Agenda y rutas por técnico"], ["Sin internet", "App del técnico offline"], ["e-CF", "Facturación electrónica DGII"], ["13 rubros", "Cada uno llega listo"]],
  prezcio: [["Al instante", "Precios desde tu sistema o Excel"], ["Sin internet", "El verificador sigue mostrando"], ["Ofertas", "En pantalla, por día y hora"], ["QR", "Consulta desde el celular"]],
};

const I = {
  caja: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M7 20h10M12 16v4" /></>,
  factura: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
  inventario: <><path d="M3 7l9-4 9 4-9 4z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
  dinero: <><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="3" /></>,
  nube: <><path d="M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.5 3.5 0 0 1 17.5 18z" /><path d="M12 12v5M10 15l2 2 2-2" /></>,
  ruta: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M8 19h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8" /></>,
  telefono: <><rect x="7" y="2" width="10" height="20" rx="2" /><path d="M11 18h2" /></>,
  herramienta: <><path d="M14 7a4 4 0 0 0 5 5l-8 8a2 2 0 0 1-3-3l8-8a4 4 0 0 0-2-2z" /></>,
  grafica: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  escaner: <><path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2M8 8v8M11 8v8M14 8v8M17 8v8" /></>,
  etiqueta: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  qr: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM20 14v7M14 20h3" /></>,
};
const CARGA = {
  excel: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6" /><path d="M9 13l4 5M13 13l-4 5" /></>,
  google: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M10 3v18" /></>,
  conector: <><ellipse cx="12" cy="5" rx="7" ry="3" /><path d="M5 5v6c0 1.7 3.1 3 7 3s7-1.3 7-3V5" /><path d="M5 11v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></>,
};

const ICONOS: Record<Producto["slug"], React.ReactNode[]> = {
  factpos: [I.caja, I.factura, I.inventario, I.dinero, I.nube],
  facthome: [I.dinero, I.grafica, I.ruta, I.inventario, I.factura, I.caja, I.dinero, I.conector, I.grafica, I.factura, I.herramienta, I.nube],
  fumipos: [I.ruta, I.telefono, I.factura, I.herramienta, I.grafica],
  prezcio: [I.escaner, I.nube, I.etiqueta, I.grafica, I.qr, I.telefono],
};
