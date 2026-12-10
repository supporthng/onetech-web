import type { Producto } from "@/lib/datos";

/** Vista de muestra del sistema (dibujada con HTML, datos de ejemplo) para la portada de cada producto. */
export function Pantalla({ p }: { p: Producto }) {
  const [fondo, c1, c2, c3] = p.paleta;
  return (
    <div className="pantalla" style={{ ["--c" as string]: p.color, ["--c1" as string]: c1, ["--c2" as string]: c2 ?? c1, ["--fondo" as string]: fondo }} aria-hidden="true">
      <div className="ventana">
        <div className="barra"><i /><i /><i /><span>{p.slug === "factpos" ? "FactPOS · Caja 1" : p.slug === "facthome" ? "FactHome · Plan de cuotas" : p.slug === "fumipos" ? "FactServi · Agenda de hoy" : "Prezcio · Verificador"}</span></div>
        {p.slug === "factpos" && <Caja />}
        {p.slug === "facthome" && <Cuotas />}
        {p.slug === "fumipos" && <Agenda c={[c1, c2 ?? c1, c3 ?? c1]} />}
        {p.slug === "prezcio" && <Verificador />}
      </div>
      {p.slug === "factpos" && <><span className="globo g1"><b>●</b> e-CF aceptado por la DGII</span><span className="globo g2">Sin internet · sigue vendiendo</span></>}
      {p.slug === "facthome" && <><span className="globo g1"><b>●</b> Cuota cobrada en ruta</span><span className="globo g2">Entrega firmada por el cliente</span></>}
      {p.slug === "fumipos" && <><span className="globo g1"><b>●</b> Constancia enviada al cliente</span><span className="globo g2">3 técnicos en ruta</span></>}
      {p.slug === "prezcio" && <><span className="globo g1"><b>●</b> Precios al día con tu sistema</span><span className="globo g2">Oferta 2 x 1 en pantalla</span></>}
    </div>
  );
}

function Cuotas() {
  const filas: [string, string, string][] = [["Juego de comedor Roma", "1", "38,500.00"], ["Nevera 14 pies", "1", "41,900.00"], ["Inicial", "", "−12,000.00"]];
  return (
    <div className="cuerpo">
      {filas.map(([n, q, v]) => <div key={n} className="linea"><span>{n}</span><span className="suave">{q && `× ${q}`}</span><b>RD$ {v}</b></div>)}
      <div className="linea suave"><span>Plan 12 meses</span><span /><span>12 cuotas</span></div>
      <div className="total"><span>Cuota mensual</span><b>RD$ 6,610.00</b></div>
      <div className="botones"><span>Contrato</span><span>Entrega</span><span className="cobrar">Facturar</span></div>
    </div>
  );
}

function Caja() {
  const filas: [string, string, string][] = [["Arroz selecto 5 lb", "1", "285.00"], ["Aceite de soya 1 L", "2", "390.00"], ["Refresco cola 2 L", "1", "120.00"], ["Salami 1 lb", "1", "175.00"]];
  return (
    <div className="cuerpo">
      {filas.map(([n, q, v]) => <div key={n} className="linea"><span>{n}</span><span className="suave">× {q}</span><b>RD$ {v}</b></div>)}
      <div className="linea suave"><span>ITBIS 18 %</span><span /><span>RD$ 147.97</span></div>
      <div className="total"><span>Total</span><b>RD$ 970.00</b></div>
      <div className="botones"><span>Efectivo</span><span>Tarjeta</span><span className="cobrar">Cobrar</span></div>
    </div>
  );
}

function Agenda({ c }: { c: string[] }) {
  const filas: [string, string, string, number][] = [["8:00", "Supermercado La Fe", "Fumigación general", 0], ["10:30", "Clínica San José", "Control de roedores", 1], ["1:00", "Restaurante El Puerto", "Desinfección", 2], ["3:30", "Residencial Los Pinos", "Mantenimiento A/C", 0]];
  const estado = ["Hecho", "En camino", "Pendiente"];
  return (
    <div className="cuerpo">
      {filas.map(([h, cl, s, e]) => (
        <div key={cl} className="linea" style={{ gridTemplateColumns: "48px 1fr auto" }}>
          <span className="suave">{h}</span>
          <span><b style={{ display: "block", fontWeight: 600 }}>{cl}</b><small className="suave">{s}</small></span>
          <span className="chip" style={{ background: `${c[e]}22`, color: c[e] }}>{estado[e]}</span>
        </div>
      ))}
      <div className="total"><span>Servicios de hoy</span><b>12</b></div>
    </div>
  );
}

function Verificador() {
  return (
    <div className="cuerpo" style={{ alignItems: "center", textAlign: "center", gap: 6, padding: "30px 20px" }}>
      <span className="suave" style={{ fontSize: 12, letterSpacing: "0.2em", fontFamily: "var(--mono)" }}>7 460000 123456</span>
      <b style={{ fontSize: 20 }}>Café molido 454 g</b>
      <b style={{ fontSize: 48, color: "var(--c)", fontFamily: "var(--sora)", letterSpacing: "-0.02em", lineHeight: 1.1 }}>RD$ 395.00</b>
      <span className="chip" style={{ background: "var(--c)", color: "var(--fondo)", fontWeight: 700 }}>Lleva 2, paga 1 este fin de semana</span>
    </div>
  );
}
