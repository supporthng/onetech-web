import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CampoPixeles } from "@/components/ui";
import Contacto from "@/components/Contacto";
import { PRUEBA } from "@/lib/contenido-producto";
import { SITIO } from "@/lib/sitio";
import { desde, producto, rutaDe } from "@/lib/datos";
import { MODULO_EXTRA, RUBROS_SERVI, rubroServi } from "@/lib/rubros-servi";

export const dynamicParams = false;
export const revalidate = 3600;
export function generateStaticParams() {
  return RUBROS_SERVI.map((r) => ({ producto: "factservi", rubro: r.ruta }));
}

type Params = { params: Promise<{ producto: string; rubro: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { rubro } = await params;
  const r = rubroServi(rubro);
  return r ? { title: `FactServi para ${r.corto.toLowerCase()} · ${r.gancho}`, description: r.sub, alternates: { canonical: `${SITIO}/factservi/${r.ruta}` } } : {};
}

export default async function PaginaRubro({ params }: Params) {
  const { producto: slug, rubro } = await params;
  const p = producto(slug);
  const r = rubroServi(rubro);
  if (!p || p.slug !== "fumipos" || !r) notFound();
  const prueba = PRUEBA[p.slug];
  const base = `/${rutaDe(p)}`;
  const otros = RUBROS_SERVI.filter((x) => x.codigo !== r.codigo);
  const vivos = [p.paleta[1], p.paleta[2], "#99F6E4"];
  return (
    <>
      <section className="portada portada-producto" style={{ ["--c" as string]: p.color, ["--c1" as string]: p.paleta[1], ["--c2" as string]: p.paleta[2] }}>
        <div className="brillo" aria-hidden="true" />
        <CampoPixeles ancho={560} alto={460} colores={[p.paleta[2], p.paleta[1]]} />
        <div className="contenedor interior">
          <div className="texto" style={{ position: "relative", gap: 20, maxWidth: 820 }}>
            <p className="ceja"><Link href={base} style={{ color: "inherit", textDecoration: "none" }}>FactServi</Link> · {r.nombre}</p>
            <h1 className="h1" style={{ fontSize: "clamp(32px, 4.4vw, 54px)", lineHeight: 1.08 }}>{r.gancho}</h1>
            <p className="lead">{r.sub}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 6 }}>
              {r.activo ? (
                <a href={`${base}?registro=1&rubro=${r.codigo}#descargas`} className="btn" style={{ background: p.color, color: p.paleta[0] }}>Pruébalo {prueba} días gratis</a>
              ) : (
                <a href="#contacto" className="btn" style={{ background: p.color, color: p.paleta[0] }}>Quiero probarlo</a>
              )}
              <a href="#contacto" className="btn btn-borde">Solicitar demostración</a>
              <Link href={`${base}#precios`} className="btn btn-borde">Ver planes</Link>
            </div>
            <p style={{ margin: 0, fontSize: 14 }} className="suave">
              {r.activo ? <>Sin tarjeta. Al instalarlo eliges <b style={{ color: p.color }}>{r.corto.toLowerCase()}</b> y ya viene listo para tu negocio.</> : <>Estamos preparando la plantilla de {r.corto.toLowerCase()}. Déjanos tus datos y te la mostramos con tu negocio.</>}
              {desde(p) && <> · {desde(p)}</>}
            </p>
          </div>
        </div>
      </section>

      <div className="ventajas" style={{ ["--c" as string]: p.color }}>
        <div className="contenedor">
          {r.dolores.map(([t, d], i) => <div key={t}><b style={{ color: vivos[i % vivos.length], fontSize: 19 }}>«{t}»</b><span>{d}</span></div>)}
        </div>
      </div>

      <div className="cuerpo-producto">
        <section className="seccion">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Hecho para {r.corto.toLowerCase()}</p><h2 className="h2">Lo que trae listo para tu {r.servicio}.</h2></div>
              <p>FactServi habla como tu negocio: dice «{r.servicio}» y «{r.tecnico}», y trae los servicios, frecuencias, checklists y el menú de tu rubro. Si en tu empresa les dicen distinto, lo cambias.</p>
            </div>
            <div className="rejilla funciones">
              {r.funciones.map((f, i) => (
                <div key={f} className="tarjeta funcion" style={{ ["--c" as string]: vivos[i % vivos.length] }}>
                  <span className="icono-color"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg></span>
                  <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5 }}>{f}</p>
                </div>
              ))}
            </div>
            <p className="suave" style={{ margin: "22px 0 0", fontSize: 14 }}>Servicios que ya vienen creados: {r.ejemplos.join(" · ")}.</p>
          </div>
        </section>

        <section className="seccion">
          <div className="contenedor">
            <div className="cabeza-seccion">
              <div><p className="ceja">Y además</p><h2 className="h2">Todo lo de FactServi, en todos los planes.</h2></div>
              <p>Los planes son los mismos para todos los rubros: cambian los equipos y el soporte, no las funciones.</p>
            </div>
            <ul className="lista-check" style={{ ["--c" as string]: p.color, columns: "2 280px", gap: 32 }}>
              {(p.incluyeTodos ?? []).map((x) => <li key={x}>{x}</li>)}
            </ul>
            <div className="tarjeta" style={{ marginTop: 28, padding: 22, borderLeft: `3px solid ${p.color}` }}>
              <b style={{ fontSize: 16 }}>Opcional: {MODULO_EXTRA.nombre}</b>
              <p className="suave" style={{ margin: "6px 0 0", fontSize: 14 }}>{MODULO_EXTRA.texto}</p>
            </div>
          </div>
        </section>

        <section className="seccion">
          <div className="contenedor">
            <div className="cabeza-seccion"><div><p className="ceja">Otros rubros</p><h2 className="h2">FactServi también es para…</h2></div></div>
            <div className="rubros-enlaces">
              {otros.map((x) => <Link key={x.codigo} href={`${base}/${x.ruta}`} className="rubro-enlace">{x.corto}{!x.activo && <small>pronto</small>}</Link>)}
            </div>
          </div>
        </section>

        <section className="seccion" id="contacto">
          <div className="contenedor" style={{ display: "flex", flexWrap: "wrap", gap: 48 }}>
            <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
              <p className="ceja">Demostración</p>
              <h2 className="h2">Míralo con tu negocio de {r.corto.toLowerCase()}.</h2>
              <p style={{ margin: 0 }} className="suave">Te mostramos FactServi con tus servicios, tus clientes y tu forma de trabajar.</p>
              <ul className="lista-check" style={{ ["--c" as string]: p.color }}>
                <li>Demostración con los datos de tu negocio</li>
                <li>Prueba de {prueba} días sin tarjeta</li>
                <li>Instalación y capacitación por Onetech</li>
              </ul>
            </div>
            <Contacto interesInicial={p.nombre} color={p.color} colorTexto={p.paleta[0]} />
          </div>
        </section>
      </div>
    </>
  );
}
