import Link from "next/link";
import { Icono } from "@/components/ui";
import Contacto from "@/components/Contacto";
import { CONTACTO, EMPRESA, EQUIPOS, LITE, PASOS, PRODUCTOS, rutaDe } from "@/lib/datos";

const SECTORES = ["Supermercados", "Colmados", "Farmacias", "Restaurantes y bares", "Fumigadoras", "Mueblerías", "Autolavados", "Talleres", "Oficinas", "Empresas de servicios"];

const SERVICIOS = [
  { icono: "codigo", titulo: "Software propio y a la medida", texto: "Desarrollamos nuestros sistemas y también el que tu proceso necesita: lo diseñamos, lo programamos y lo mantenemos." },
  { icono: "factura", titulo: "Facturación electrónica", texto: "Te llevamos a emitir e-CF ante la DGII: certificación, configuración y acompañamiento hasta la primera factura." },
  { icono: "red", titulo: "Soporte técnico y redes", texto: "Instalación, mantenimiento y soporte de computadoras y redes para que tu operación no se detenga." },
  { icono: "equipo", titulo: "Equipos tecnológicos", texto: "Computadoras, impresoras, equipos de punto de venta y redes, listos para trabajar con tu sistema." },
];

const VALORES = [
  ["Ingeniería propia", "Hacemos nuestro software en República Dominicana, pensado para cómo trabajan los negocios de aquí."],
  ["Cercanía", "Te atiende gente que conoce tu negocio, por WhatsApp, en tu local o por videollamada."],
  ["Acompañamiento", "No entregamos y nos vamos: instalamos, capacitamos y seguimos contigo después."],
];

const TRAZOS: Record<string, React.ReactNode> = {
  factura: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>,
};

export default function Inicio() {
  return (
    <>
      {/* ---------- FactPOS Lite: el enganche ---------- */}
      <section className="lite" id="lite" aria-labelledby="lite-titulo">
        <div className="lite-brillo" aria-hidden="true" />
        <div className="contenedor lite-interior">
          <div className="lite-texto">
            <p className="lite-sello">Nuevo · FactPOS Lite</p>
            <h2 id="lite-titulo" className="lite-titulo">Facturación electrónica <span>desde</span></h2>
            <div className="lite-precio" aria-label={`RD$ ${LITE.porDia} al día`}>
              <small>RD$</small><b>{LITE.porDia}</b><em>al día</em>
            </div>
            <p className="lite-mes">Equivale a <b>RD$ {Math.round((LITE.precios.anual ?? 0) / 12).toLocaleString("en-US")} al mes</b></p>
            <p className="lite-lead">Vende, factura con e-CF ante la DGII, cotiza y controla tu inventario desde una sola computadora. Todo lo que tu negocio necesita para empezar.</p>
            <div className="acciones">
              <Link href="/factpos#descargas" className="btn lite-btn">Pruébalo 15 días gratis</Link>
              <Link href="/comprar?p=factpos&e=base&n=emprendedores" className="btn btn-borde">Lo quiero</Link>
            </div>
            <p className="lite-letra">Plan anual de RD$ {(LITE.precios.anual ?? 0).toLocaleString("en-US")} · 1 sucursal y 1 caja · hasta 250 e-CF al mes · 3 usuarios</p>
            <p className="lite-incluye">Incluye</p>
            <ul className="lite-funciones">
              {(LITE.funciones ?? []).map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
          <div className="lite-pantalla">
            <div className="lite-marco">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/materiales/factpos-caja.webp" alt="Pantalla real de la caja de FactPOS con una venta en curso" width={1200} height={750} loading="eager" />
            </div>
            <div className="lite-chapa lite-chapa-1">🧾 Factura electrónica e-CF</div>
            <div className="lite-chapa lite-chapa-2">⚡ Funciona sin internet</div>
          </div>
        </div>
      </section>

      {/* ---------- Portada ---------- */}
      <section className="inicio-portada" id="inicio">
        <div className="rejilla-fondo" aria-hidden="true" />
        <div className="contenedor inicio-interior">
          <div className="inicio-texto">
            <Link href="/guia-ecf" className="aviso-ecf">🧾 <b className="largo">Facturación electrónica e-CF incluida</b><b className="corto">e-CF incluida</b> <span>Guía gratis →</span></Link>
            <p className="ceja">{EMPRESA.nombre}</p>
            <h1 className="inicio-titulo">Ingeniería para negocios <span>que crecen.</span></h1>
            <p className="lead">Somos una empresa dominicana de tecnología. Desarrollamos software, implementamos facturación electrónica, damos soporte y equipamos empresas y oficinas.</p>
            <div className="acciones">
              <a href="#contacto" className="btn btn-azul">Pide tu demostración</a>
              <a href="#productos" className="btn btn-borde">Nuestros productos</a>
            </div>
          </div>
          <Orbita />
        </div>
        <div className="cinta" aria-label="Sectores que atendemos">
          <div className="cinta-pista">
            {[...SECTORES, ...SECTORES].map((s, i) => <span key={i} aria-hidden={i >= SECTORES.length}>{s}</span>)}
          </div>
        </div>
      </section>

      {/* ---------- Productos ---------- */}
      <section className="seccion" id="productos">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Software by Onetech</p><h2 className="h2">Nuestros productos.</h2></div>
            <p>Sistemas que desarrollamos y distribuimos. Cada uno tiene su propia marca; detrás de todos está Onetech.</p>
          </div>
          <div className="productos">
            {PRODUCTOS.map((p) => (
              <Link key={p.slug} href={`/${rutaDe(p)}`} className="producto" style={{ ["--c" as string]: p.color, ["--f" as string]: p.paleta[0] }}>
                <div className="producto-cabeza">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.logo} alt="" width={56} height={56} />
                  <span className="by">by Onetech</span>
                </div>
                <h3 className="h3" style={{ fontSize: 26, color: p.color }}>{p.nombre}</h3>
                <p className="producto-titulo">{p.titulo}</p>
                <p className="suave" style={{ margin: 0, fontSize: 15 }}>{p.para}</p>
                <ul>{p.funciones.slice(0, 3).map((f) => <li key={f}>{f}</li>)}</ul>
                <span className="producto-enlace">Conocer {p.nombre} <span aria-hidden="true">→</span></span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Qué hacemos ---------- */}
      <section className="seccion seccion-alt" id="servicios">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Qué hacemos</p><h2 className="h2">Todo lo que tu empresa necesita en tecnología.</h2></div>
            <p>Un solo aliado para el software, la facturación electrónica, los equipos y el soporte.</p>
          </div>
          <div className="bento">
            {SERVICIOS.map((s, i) => (
              <article key={s.titulo} className={`bento-item${i === 0 ? " grande" : ""}`}>
                {TRAZOS[s.icono]
                  ? <span className="icono-caja"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3D7BFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TRAZOS[s.icono]}</svg></span>
                  : <Icono nombre={s.icono} />}
                <h3 className="h3">{s.titulo}</h3>
                <p>{s.texto}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Cómo trabajamos ---------- */}
      <section className="seccion" id="como-trabajamos">
        <div className="contenedor">
          <div className="cabeza-seccion"><div><p className="ceja">Cómo trabajamos</p><h2 className="h2">Del primer café a la última actualización.</h2></div></div>
          <ol className="linea-tiempo">
            {PASOS.map((p) => (
              <li key={p.n}><span className="nodo">{p.n}</span><b>{p.titulo}</b><p>{p.texto}</p></li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------- Nosotros ---------- */}
      <section className="seccion seccion-alt" id="nosotros">
        <div className="contenedor nosotros">
          <div className="nosotros-ano">
            <span>Un sistema para cada negocio</span>
            <div className="nosotros-sistemas">
              {PRODUCTOS.map((p) => (
                <a key={p.slug} href={`/${rutaDe(p)}`} style={{ borderColor: `${p.color}55` }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.logo} alt="" width={40} height={40} />
                  <b>{p.nombre}</b>
                </a>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <p className="ceja">Quiénes somos</p>
            <h2 className="h2">La tecnología, al alcance de cualquier negocio.</h2>
            <p className="texto-largo">Onetech parte de una idea simple: que un colmado, una farmacia o una oficina tengan la misma tecnología que una gran empresa. Hoy, como {EMPRESA.nombre}, somos la casa matriz que desarrolla sus propios sistemas, los instala y les da soporte, y que equipa a las empresas para trabajar.</p>
            <div className="valores">
              {VALORES.map(([t, d], i) => (
                <div key={t}><span className="num">0{i + 1}</span><b>{t}</b><p>{d}</p></div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Equipos ---------- */}
      <section className="seccion" id="equipos">
        <div className="contenedor">
          <div className="cabeza-seccion">
            <div><p className="ceja">Equipos tecnológicos</p><h2 className="h2">Equipamos empresas y oficinas.</h2></div>
            <p>Te asesoramos para elegir los equipos correctos y los dejamos listos para trabajar con tu sistema.</p>
          </div>
          <div className="equipos">
            {EQUIPOS.map((e) => (
              <div key={e.titulo} className="equipo">
                <Icono nombre={e.icono} />
                <div><b>{e.titulo}</b><p>{e.texto}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Contacto ---------- */}
      <section className="seccion contacto-inicio" id="contacto">
        <div className="contenedor" style={{ display: "flex", flexWrap: "wrap", gap: 48 }}>
          <div style={{ flex: "1 1 320px", display: "flex", flexDirection: "column", gap: 16 }}>
            <p className="ceja">Contacto</p>
            <h2 className="h2">Hablemos de tu negocio.</h2>
            <p style={{ margin: 0, fontSize: 16 }} className="suave">Cuéntanos qué necesitas: un sistema, facturación electrónica, equipos o soporte. Te respondemos con una propuesta.</p>
            {CONTACTO.whatsapp && <p style={{ margin: 0 }}><a href={`https://wa.me/${CONTACTO.whatsapp}`}>WhatsApp: +{CONTACTO.whatsapp}</a></p>}
            {CONTACTO.correo && <p style={{ margin: 0 }}><a href={`mailto:${CONTACTO.correo}`}>{CONTACTO.correo}</a></p>}
          </div>
          <Contacto interesInicial="Software a la medida" />
        </div>
      </section>
    </>
  );
}

/** El símbolo de Onetech con sus sistemas girando alrededor: la matriz y sus productos. */
function Orbita() {
  return (
    <div className="orbita" aria-hidden="true">
      <div className="anillo a1" />
      <div className="anillo a2" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="nucleo" src="/simbolo.svg" alt="" width={190} height={180} />
      <div className="giro">
        {PRODUCTOS.map((p, i) => (
          <span key={p.slug} className="satelite" style={{ ["--a" as string]: `${(360 / PRODUCTOS.length) * i}deg`, ["--c" as string]: p.color }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.logo} alt="" width={54} height={54} />
          </span>
        ))}
      </div>
      {Array.from({ length: 14 }, (_, i) => <i key={i} className="pixel" style={{ ["--i" as string]: i }} />)}
    </div>
  );
}
