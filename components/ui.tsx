import Link from "next/link";
import { EMPRESA, PRODUCTOS } from "@/lib/datos";

export function Logo({ alto = 28 }: { alto?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" alt="Onetech" height={alto} style={{ height: alto, width: "auto" }} />;
}

/** Campo de píxeles de la marca, siempre igual (sin azar). */
export function CampoPixeles({ ancho, alto, celda = 30, alcance = 0.42, colores = ["#3D7BFF", "#8DB8FF"] }: { ancho: number; alto: number; celda?: number; alcance?: number; colores?: [string, string] }) {
  const R = alcance * Math.hypot(ancho, alto);
  const rects: { x: number; y: number; s: number; c: string }[] = [];
  for (let i = 0; i <= ancho / celda; i++) {
    for (let j = 0; j <= alto / celda; j++) {
      const x = i * celda, y = j * celda;
      const d = Math.hypot(x - ancho, y) / R;
      if (d > 1) continue;
      const h = (((i * 73856093) ^ (j * 19349663) ^ 7) >>> 0) % 1000 / 1000;
      if (h > Math.pow(1 - d, 1.6) * 0.9) continue;
      rects.push({ x, y, s: celda * (0.3 + 0.5 * (1 - d)), c: h < 0.35 ? colores[0] : colores[1] });
    }
  }
  return (
    <svg className="campo" width={ancho} height={alto} viewBox={`0 0 ${ancho} ${alto}`} aria-hidden="true">
      {rects.map((r) => <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.s} height={r.s} fill={r.c} />)}
    </svg>
  );
}

/** Franja con los colores de la marca de cada sistema. */
export function Franja({ colores }: { colores: string[] }) {
  const vivos = colores.slice(1);
  return (
    <div aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 4, display: "flex" }}>
      {vivos.map((c) => <span key={c} style={{ flex: 1, background: c }} />)}
    </div>
  );
}

const TRAZOS: Record<string, React.ReactNode> = {
  codigo: <><polyline points="8 7 3 12 8 17" /><polyline points="16 7 21 12 16 17" /><line x1="13.5" y1="5" x2="10.5" y2="19" /></>,
  equipo: <><rect x="3" y="4" width="18" height="12" rx="2" /><line x1="8" y1="20" x2="16" y2="20" /><line x1="12" y1="16" x2="12" y2="20" /></>,
  laptop: <><rect x="5" y="4" width="14" height="10" rx="1.5" /><path d="M2 18h20l-2-4H4z" /></>,
  impresora: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><rect x="7" y="14" width="10" height="7" /></>,
  pos: <><rect x="4" y="3" width="16" height="11" rx="1.5" /><path d="M8 18h8M10 14v4M14 14v4" /><rect x="3" y="18" width="18" height="3" rx="1" /></>,
  red: <><path d="M2 9a15 15 0 0 1 20 0" /><path d="M5 12.5a10 10 0 0 1 14 0" /><path d="M8.5 16a5 5 0 0 1 7 0" /><circle cx="12" cy="19.5" r="1" /></>,
};
export function Icono({ nombre }: { nombre: string }) {
  return (
    <span className="icono-caja">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#3D7BFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{TRAZOS[nombre]}</svg>
    </span>
  );
}

export function Cabecera() {
  return (
    <header className="cabecera">
      <div className="contenedor">
        <nav aria-label="Principal">
          <Link href="/" aria-label="Onetech, inicio"><Logo alto={26} /></Link>
          <div className="menu">
            <Link href="/#nosotros">Nosotros</Link>
            <Link href="/#servicios">Servicios</Link>
            <Link href="/#productos">Productos</Link>
            <Link href="/#equipos">Equipos</Link>
            <Link href="/#contacto" className="btn btn-azul">Hablemos</Link>
          </div>
          <details className="menu-movil">
            <summary aria-label="Abrir menú"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg></summary>
            <nav aria-label="Menú">
              <Link href="/#nosotros">Nosotros</Link>
              <Link href="/#servicios">Servicios</Link>
              <Link href="/#productos">Productos</Link>
              {PRODUCTOS.map((p) => <Link key={p.slug} href={`/${p.slug}`}>· {p.nombre}</Link>)}
              <Link href="/#equipos">Equipos</Link>
              <Link href="/comprar">Comprar software</Link>
              <Link href="/#contacto">Contacto</Link>
            </nav>
          </details>
        </nav>
      </div>
    </header>
  );
}

export function Pie() {
  return (
    <footer className="pie">
      <div className="contenedor interior">
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 10 }}>
          <Logo alto={22} />
          <p style={{ margin: 0, fontSize: 13 }} className="suave">© {new Date().getFullYear()} {EMPRESA.nombre}</p>
        </div>
        <div className="enlaces">
          {PRODUCTOS.map((p) => <Link key={p.slug} href={`/${p.slug}`}>{p.nombre}</Link>)}
          <Link href="/#equipos">Equipos</Link>
          <Link href="/#contacto">Contacto</Link>
          <Link href="/terminos">Términos</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link href="/reembolsos">Reembolsos</Link>
        </div>
      </div>
    </footer>
  );
}
