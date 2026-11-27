import { CONTACTO, EMPRESA } from "@/lib/datos";

export const ACTUALIZADO = "27 de noviembre de 2026";

/** Cómo contactar a Onetech en los textos legales. */
export function contactoLegal() {
  return CONTACTO.correo ? `al correo ${CONTACTO.correo}` : "por el formulario de contacto de este sitio";
}

export default function Legal({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="seccion" style={{ paddingTop: 56 }}>
      <div className="contenedor legal">
        <p className="ceja">{EMPRESA.nombre}</p>
        <h1 className="h2" style={{ marginTop: 12 }}>{titulo}</h1>
        <p className="suave" style={{ fontSize: 14 }}>Última actualización: {ACTUALIZADO}</p>
        {children}
      </div>
    </section>
  );
}
