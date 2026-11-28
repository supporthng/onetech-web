import Link from "next/link";

export default function NoEncontrado() {
  return (
    <section className="seccion">
      <div className="contenedor" style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start", minHeight: "40vh", justifyContent: "center" }}>
        <p className="ceja">Error 404</p>
        <h1 className="h1">Esta página no existe.</h1>
        <p className="lead">Puede que el enlace haya cambiado o que el producto ya no esté disponible.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link href="/" className="btn btn-azul">Ir al inicio</Link>
          <Link href="/tienda" className="btn btn-borde">Ver la tienda</Link>
        </div>
      </div>
    </section>
  );
}
