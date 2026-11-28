import Link from "next/link";
import { CONTACTO } from "@/lib/datos";

/** Lo que se ve cuando el interruptor de la tienda está apagado. */
export default function Cerrada({ mensaje }: { mensaje: string }) {
  return (
    <section className="seccion">
      <div className="contenedor" style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start", minHeight: "40vh", justifyContent: "center" }}>
        <p className="ceja">Tienda Onetech</p>
        <h1 className="h1">La tienda abre pronto.</h1>
        <p className="lead">{mensaje}</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          {CONTACTO.whatsapp && <a className="btn btn-azul" style={{ background: "#25D366", color: "#06240f" }} target="_blank" rel="noopener" href={`https://wa.me/${CONTACTO.whatsapp}?text=${encodeURIComponent("Hola Onetech, quiero cotizar unos equipos.")}`}>Cotizar por WhatsApp</a>}
          <Link href="/" className="btn btn-borde">Ir al inicio</Link>
        </div>
      </div>
    </section>
  );
}
