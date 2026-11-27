import Link from "next/link";
import { CampoPixeles, Franja, Icono } from "@/components/ui";
import Contacto from "@/components/Contacto";
import { CONTACTO, EMPRESA, EQUIPOS, PASOS, PRODUCTOS, desde } from "@/lib/datos";

export default function Inicio() {
  return (
    <>
      <section className="portada" id="inicio">
        <CampoPixeles ancho={620} alto={520} />
        <div className="contenedor">
          <div className="interior">
            <div className="texto">
              <p className="ceja">{EMPRESA.nombre} · Desde {EMPRESA.desde}</p>
              <h1 className="h1">{EMPRESA.eslogan}</h1>
              <p className="lead">Software y equipos tecnológicos para empresas y oficinas en República Dominicana.</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8 }}>
                <Link href="/#contacto" className="btn btn-azul">Solicitar cotización</Link>
                {CONTACTO.whatsapp && <a href={`https://wa.me/${CONTACTO.whatsapp}`} className="btn btn-borde"><span className="punto-wa" />WhatsApp</a>}
              </div>
            </div>
            <div className="marca">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/simbolo.svg" alt="" width={240} height={225} />
            </div>
          </div>
          <div className="datos">
            <div><b>{EMPRESA.desde}</b><span className="suave">Desde</span></div>
            <div><b>{PRODUCTOS.length}</b><span className="suave">Sistemas propios</span></div>
            <div><b>Software + equipos</b><span className="suave">Todo en un solo lugar</span></div>
          </div>
        </div>
      </section>

      <section className="seccion seccion-alt" id="que-hacemos">
        <div className="contenedor">
          <div className="cabeza-seccion"><div><p className="ceja">Lo que hacemos</p><h2 className="h2">Software propio y equipos para tu empresa.</h2></div></div>
          <div className="fila">
            <Pilar icono="codigo" ceja="Software" titulo="Nuestro software" texto="Somos la casa matriz que desarrolla y distribuye los sistemas by Onetech."
              items={["FactPOS, FumiPOS y Prezcio", "Software a la medida para tu proceso", "Facturación electrónica e-CF ante la DGII", "Instalación, capacitación y soporte"]} href="/#software" cta="Ver el software" />
            <Pilar icono="equipo" ceja="Equipos" titulo="Equipos tecnológicos" texto="Equipamos empresas y oficinas con la tecnología que necesitan para trabajar."
              items={["Computadoras y laptops", "Impresoras y equipos de punto de venta", "Redes y conectividad", "Asesoría para elegir lo que necesitas"]} href="/#equipos" cta="Ver los equipos" />
          </div>
        </div>
      </section>

      <section className="seccion" id="software">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Software by Onetech</p><h2 className="h2">Sistemas que distribuimos.</h2></div>
            <p>Cada sistema tiene su propia marca. Onetech lo desarrolla, lo instala y te da soporte.</p>
          </div>
          <div className="fila">
            {PRODUCTOS.map((p) => (
              <article key={p.slug} className="tarjeta" style={{ ["--c" as string]: p.color, position: "relative", overflow: "hidden" }}>
                <Franja colores={p.paleta} />
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.logo} alt="" width={44} height={44} style={{ borderRadius: 12 }} />
                    <h3 className="h3" style={{ fontSize: 24, color: p.color }}>{p.nombre}</h3>
                  </div>
                  <span style={{ fontFamily: "var(--mono)", fontSize: 11, letterSpacing: "0.14em", color: "var(--azul-claro)", border: "1px solid #2a3550", borderRadius: 999, padding: "5px 10px" }}>BY ONETECH</span>
                </div>
                <p style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{p.titulo}</p>
                <p style={{ margin: 0, fontSize: 15 }} className="suave">{p.para}</p>
                <ul className="lista">{p.funciones.map((f) => <li key={f}>{f}</li>)}</ul>
                {p.ramas && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, paddingTop: 4 }}>
                    {p.ramas.items.slice(p.slug === "factpos" ? 1 : 0).map((r) => (
                      <span key={r.nombre} style={{ fontSize: 12, color: "var(--texto-2)", border: "1px solid #2a3345", borderRadius: 999, padding: "3px 10px" }}>{r.nombre.replace("FactPOS ", "")}</span>
                    ))}
                  </div>
                )}
                {desde(p) && <p style={{ margin: "auto 0 0", paddingTop: 8, fontSize: 14, fontWeight: 600, color: p.color }}>{desde(p)}</p>}
                <div style={{ marginTop: desde(p) ? 0 : "auto", display: "flex", flexWrap: "wrap", gap: 10, paddingTop: 8 }}>
                  <Link href={`/${p.slug}`} className="btn btn-borde" style={{ borderColor: p.color, color: p.color }}>Ver {p.nombre}</Link>
                  <Link href={`/comprar?p=${p.slug}`} className="btn btn-azul">Comprar</Link>
                </div>
              </article>
            ))}
          </div>
          <div style={{ marginTop: 24, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, border: "1px solid var(--borde)", borderRadius: 20, padding: "24px 28px" }}>
            <p style={{ margin: 0, fontSize: 15, color: "var(--texto-2)" }}><b style={{ color: "#fff" }}>¿Necesitas algo específico?</b> Desarrollamos software a la medida e implementamos facturación electrónica.</p>
            <Link href="/#contacto" className="btn btn-borde">Conversemos</Link>
          </div>
        </div>
      </section>

      <section className="seccion seccion-alt" id="equipos">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Equipos tecnológicos</p><h2 className="h2">Equipamos empresas y oficinas.</h2></div>
            <p>Te asesoramos para elegir los equipos correctos y los dejamos listos para trabajar con tu sistema.</p>
          </div>
          <div className="fila">
            {EQUIPOS.map((e) => (
              <div key={e.titulo} className="tarjeta" style={{ padding: 26 }}>
                <Icono nombre={e.icono} />
                <h3 className="h3" style={{ fontSize: 17 }}>{e.titulo}</h3>
                <p style={{ margin: 0, fontSize: 15 }} className="suave">{e.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion" id="nosotros">
        <div className="contenedor">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 48, marginBottom: 48 }}>
            <div style={{ flex: "1 1 380px", display: "flex", flexDirection: "column", gap: 16 }}>
              <p className="ceja">Nosotros</p>
              <h2 className="h2">Desde {EMPRESA.desde} llevando tecnología a los negocios dominicanos.</h2>
            </div>
            <div style={{ flex: "1 1 420px", display: "flex", flexDirection: "column", gap: 14 }}>
              <p style={{ margin: 0, fontSize: 16, lineHeight: 1.7, color: "var(--texto-2)" }}>Onetech nació en {EMPRESA.desde} con una idea simple: que la tecnología esté al alcance de cualquier negocio. Hoy, como {EMPRESA.nombre}, somos la matriz que desarrolla y distribuye su propio software y que equipa empresas y oficinas.</p>
            </div>
          </div>
          <p className="ceja" style={{ marginBottom: 28 }}>Cómo trabajamos</p>
          <div className="fila" style={{ gap: 28 }}>
            {PASOS.map((p) => (
              <div key={p.n} style={{ borderTop: "2px solid var(--azul)", paddingTop: 20, display: "flex", flexDirection: "column", gap: 10 }}>
                <span style={{ fontFamily: "var(--mono)", fontSize: 13, letterSpacing: "0.2em", color: "var(--azul-claro)" }}>{p.n}</span>
                <h3 className="h3" style={{ fontSize: 17 }}>{p.titulo}</h3>
                <p style={{ margin: 0, fontSize: 15 }} className="suave">{p.texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="seccion seccion-alt" id="contacto">
        <div className="contenedor" style={{ display: "flex", flexWrap: "wrap", gap: 48 }}>
          <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
            <p className="ceja">Contacto</p>
            <h2 className="h2">Hablemos de tu negocio.</h2>
            <p style={{ margin: 0, fontSize: 16 }} className="suave">Cuéntanos qué necesitas y te preparamos una propuesta.</p>
            {CONTACTO.whatsapp && <p style={{ margin: 0 }}><a href={`https://wa.me/${CONTACTO.whatsapp}`}>WhatsApp: +{CONTACTO.whatsapp}</a></p>}
            {CONTACTO.correo && <p style={{ margin: 0 }}><a href={`mailto:${CONTACTO.correo}`}>{CONTACTO.correo}</a></p>}
          </div>
          <Contacto />
        </div>
      </section>
    </>
  );
}

function Pilar({ icono, ceja, titulo, texto, items, href, cta }: { icono: string; ceja: string; titulo: string; texto: string; items: string[]; href: string; cta: string }) {
  return (
    <article className="tarjeta" style={{ flexBasis: 440, padding: 30, gap: 14 }}>
      <Icono nombre={icono} />
      <p className="ceja">{ceja}</p>
      <h3 className="h3" style={{ fontSize: 24 }}>{titulo}</h3>
      <p style={{ margin: 0, fontSize: 15 }} className="suave">{texto}</p>
      <ul className="lista">{items.map((i) => <li key={i}>{i}</li>)}</ul>
      <Link href={href} className="btn btn-azul" style={{ marginTop: "auto", alignSelf: "flex-start" }}>{cta}</Link>
    </article>
  );
}
