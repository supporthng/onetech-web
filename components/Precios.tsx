"use client";

import Link from "next/link";
import { useState } from "react";
import type { Producto } from "@/lib/datos";

const rd = (v: number) => `RD$ ${v.toLocaleString("es-DO")}`;

/** Tarjetas de precios: se elige la edición (FactPOS) y mensual/anual; el nivel del medio va destacado. */
export default function Precios({ p }: { p: Producto }) {
  const ediciones = (p.ediciones ?? []).filter((e) => e.niveles);
  const [ed, setEd] = useState(ediciones[0]?.id ?? "");
  const [anual, setAnual] = useState(false);
  const e = ediciones.find((x) => x.id === ed);
  const niveles = e?.niveles ?? p.niveles ?? [];
  if (!niveles.length) return null;
  // Destacado: Pro (o el del medio si no hay Pro)
  const iPro = niveles.findIndex((n) => n.id === "pro");
  const destacado = iPro >= 0 ? iPro : niveles.length >= 3 ? 1 : -1;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
        {ediciones.length > 0 ? (
          <div className="seg" role="group" aria-label="Edición">
            {ediciones.map((x) => (
              <button key={x.id} type="button" aria-pressed={x.id === ed} onClick={() => setEd(x.id)}
                style={x.id === ed ? { background: p.color, color: p.paleta[0] } : undefined}>
                {x.nombre === p.nombre ? "Estándar" : x.nombre.replace(`${p.nombre} `, "")}
              </button>
            ))}
          </div>
        ) : <span />}
        <div className="seg" role="group" aria-label="Forma de pago">
          {[false, true].map((a) => (
            <button key={String(a)} type="button" aria-pressed={anual === a} onClick={() => setAnual(a)}
              style={anual === a ? { background: p.color, color: p.paleta[0] } : undefined}>
              {a ? "Anual" : "Mensual"}{a && <small style={{ marginLeft: 6, opacity: 0.8 }}>1 mes gratis</small>}
            </button>
          ))}
        </div>
      </div>

      <div className="planes" style={{ ["--c" as string]: p.color }}>
        {niveles.map((n, i) => {
          const v = anual ? n.precios.anual : n.precios.mensual;
          const funciones = n.funciones ?? p.incluyeTodos;
          const dest = i === destacado;
          const items = n.incluye.split(/ · |\. /).map((s) => s.replace(/\.$/, "")).map((s) => s.charAt(0).toUpperCase() + s.slice(1)).filter(Boolean);
          return (
            <article key={n.id} className={`plan${dest ? " dest" : ""}`}>
              {dest && <span className="insignia" style={{ background: p.color, color: p.paleta[0] }}>Más elegido</span>}
              <h3 className="h3">{n.nombre}</h3>
              <div className="monto">
                {n.porDia ? <><small style={{ fontSize: 15, marginRight: 6 }}>Desde</small><b>{rd(n.porDia)}</b><span>/ día</span></>
                  : v != null ? <><b>{rd(v)}</b><span>{anual ? "/ año" : "/ mes"}</span></> : <b style={{ fontSize: 28 }}>A medida</b>}
              </div>
              <p className="suave" style={{ margin: 0, fontSize: 13 }}>{n.porDia ? <>Equivale a <b style={{ color: "var(--texto)" }}>{rd(Math.round((n.precios.anual ?? 0) / 12))} al mes</b> · pago anual de {rd(n.precios.anual ?? 0)}</> : v == null ? "Cotizamos según tu operación" : p.porNegocio ? "por negocio" : "por sucursal"}</p>
              <ul>{items.map((it) => <li key={it}>{it}</li>)}</ul>
              {funciones && (
                <>
                  <p className="incluye-titulo">Funciones incluidas</p>
                  <ul className="todos">{funciones.map((it) => <li key={it}>{it}</li>)}</ul>
                </>
              )}
              {v != null || n.porDia
                ? <Link className="btn" href={`/comprar?p=${p.slug}${e ? `&e=${e.id}` : ""}&n=${n.id}`}
                    style={dest ? { background: p.color, color: p.paleta[0] } : { border: `1px solid ${p.color}`, color: p.color, background: "transparent" }}>Elegir {n.nombre}</Link>
                : <a className="btn" href="#contacto" style={{ border: `1px solid ${p.color}`, color: p.color }}>Pedir cotización</a>}
            </article>
          );
        })}
      </div>

      {p.extras && (
        <div className="extras" style={{ ["--c" as string]: p.color }}>
          {p.extras.map((x) => (
            <div key={x.id} className="extra">
              <div style={{ minWidth: 0 }}>
                <b>{x.nombre}</b>
                <p className="suave" style={{ margin: "4px 0 0", fontSize: 14 }}>{x.texto}</p>
                {x.id === "movil" && <span className="precio-extra" style={{ display: "block", marginTop: 12 }}>+ {rd(x.mensual)}<small> / mes por {x.unidad}</small></span>}
                {x.incluidoEn && x.incluidoEn.length > 0 && niveles.length > 0 && <p className="suave" style={{ margin: "8px 0 0", fontSize: 13 }}>Incluida sin costo en los planes {niveles.filter((n) => x.incluidoEn!.includes(n.id)).map((n) => n.nombre).join(", ")}.</p>}
              </div>
              {x.id !== "movil" && <span className="precio-extra">+ {rd(x.mensual)}<small> / mes por {x.unidad}</small></span>}
              {x.id === "movil" && <Celular color={p.color} fondo={p.paleta[0]} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Celular de muestra: el cliente escanea el QR de la tienda y ve el precio. */
function Celular({ color, fondo }: { color: string; fondo: string }) {
  return (
    <div className="celular" aria-hidden="true" style={{ ["--c" as string]: color, ["--f" as string]: fondo }}>
      <div className="cel-pantalla">
        <span className="cel-isla" />
        <span className="cel-tienda">Supermercado La Fe</span>
        <div className="cel-camara"><span className="cel-linea" /><span className="cel-codigo" /></div>
        <b className="cel-nombre">Café molido 454 g</b>
        <b className="cel-precio">RD$ 395.00</b>
        <span className="cel-oferta">Lleva 2, paga 1</span>
      </div>
    </div>
  );
}
