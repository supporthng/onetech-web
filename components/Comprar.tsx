"use client";

import { medir } from "@/lib/medir";
import { useEffect, useRef, useState } from "react";
import { PERIODOS, PRODUCTOS, SOPORTE_ANUAL, TASA, aUSD, extraIncluido, precioExtras, tarifa, type Periodo, rutaDe } from "@/lib/datos";

type PayPalButtons = { render: (el: HTMLElement) => Promise<void>; close: () => Promise<void> };
type PayPalSDK = { Buttons: (o: Record<string, unknown>) => PayPalButtons };
declare global { interface Window { paypal?: PayPalSDK } }

const CLIENT_ID = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;

/** Carga el SDK de PayPal; las suscripciones necesitan otra versión del script. */
export function cargarSDK(modo: "orden" | "suscripcion"): Promise<PayPalSDK> {
  const id = `paypal-sdk-${modo}`;
  const previo = document.querySelector<HTMLScriptElement>("script[data-paypal]");
  if (previo && previo.id === id && window.paypal) return Promise.resolve(window.paypal);
  previo?.remove();
  delete window.paypal;
  return new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.id = id;
    s.dataset.paypal = "1";
    s.src = `https://www.paypal.com/sdk/js?client-id=${CLIENT_ID}&currency=USD` + (modo === "suscripcion" ? "&vault=true&intent=subscription" : "&intent=capture");
    s.onload = () => (window.paypal ? ok(window.paypal) : mal(new Error("PayPal no cargó")));
    s.onerror = () => mal(new Error("PayPal no cargó"));
    document.body.appendChild(s);
  });
}

export default function Comprar({ inicial, edicionInicial, nivelInicial }: { inicial?: string; edicionInicial?: string; nivelInicial?: string }) {
  const [slug, setSlugBase] = useState(PRODUCTOS.some((p) => p.slug === inicial) ? inicial! : PRODUCTOS[0].slug);
  const [edicion, setEdicion] = useState<string | null>(edicionInicial ?? null);
  const [nivel, setNivel] = useState<string | null>(nivelInicial ?? null);
  const [periodo, setPeriodo] = useState<Periodo>("mensual");
  const [moneda, setMoneda] = useState<"usd" | "dop">("dop");
  const [n, setN] = useState(1);
  const [extras, setExtras] = useState<Record<string, number>>({});
  const setSlug = (s: string) => { setSlugBase(s); setEdicion(null); setNivel(null); setPeriodo("mensual"); setN(1); setExtras({}); };
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [cliente, setCliente] = useState({ negocio: "", nombre: "", correo: "", telefono: "", rnc: "" });
  const [entrega, setEntrega] = useState<{ tipo: string; valor?: string; mensaje: string } | null>(null);
  const datos = useRef(cliente);
  datos.current = cliente;
  const datosOk = cliente.negocio.trim().length >= 2 && cliente.nombre.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cliente.correo.trim())
    && cliente.telefono.replace(/\D/g, "").length >= 10 && (!cliente.rnc.trim() || /^\d{9}(\d{2})?$/.test(cliente.rnc.replace(/\D/g, "")));
  const caja = useRef<HTMLDivElement>(null);

  const p = PRODUCTOS.find((x) => x.slug === slug)!;
  const per = PERIODOS.find((x) => x.id === periodo)!;
  const t = tarifa(p, edicion, nivel);
  const precio = t.precios[periodo];
  const edicionId = t.edicion?.id ?? null;
  const nivelId = t.nivel?.id ?? null;
  // Solo las formas de pago que ofrece el nivel elegido (Prezcio no tiene pago único; FactPOS Lite es solo anual)
  const periodos = PERIODOS.filter((x) => (t.nivel?.precios.mensual != null || t.nivel?.precios.anual != null || t.nivel?.precios.unico != null ? [t.nivel] : t.niveles ?? [t]).some((v) => v.precios[x.id] != null));
  const maxN = t.nivel?.maxSucursales ?? 50;
  // Al elegir un nivel que no tiene esa forma de pago (Lite solo anual), pasar a la que sí tiene; y respetar su tope de sucursales
  useEffect(() => { if (precio == null && periodos.length && !periodos.some((x) => x.id === periodo)) setPeriodo(periodos[0].id); }, [nivelId, periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (n > maxN) setN(maxN); }, [maxN, n]);
  const k = (p.ediciones ? 1 : 0) + (t.niveles ? 1 : 0);
  const sePuede = !!CLIENT_ID && precio != null && datosOk && !entrega;
  const extrasMonto = precio != null ? precioExtras(p, extras, periodo, nivelId) : 0;
  const total = precio != null ? precio * n + extrasMonto : null;
  const extrasClave = JSON.stringify(extras);
  const rd = (v: number) => `RD$ ${v.toLocaleString("es-DO", { maximumFractionDigits: 0 })}`;
  const us = (v: number) => `US$ ${aUSD(v).toLocaleString("es-DO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const fmt = (v: number) => (moneda === "dop" ? rd(v) : us(v));

  useEffect(() => {
    setEstado(null);
    const el = caja.current;
    if (!sePuede || !el) return;
    let botones: PayPalButtons | null = null, vivo = true;
    cargarSDK(periodo === "unico" ? "orden" : "suscripcion").then((pp) => {
      if (!vivo) return;
      el.innerHTML = "";
      const comunes = {
        style: { layout: "vertical", color: "gold", shape: "rect", label: periodo === "unico" ? "pay" : "subscribe" },
        onError: () => setEstado((x) => x?.tipo === "error" ? x : { tipo: "error", texto: "No se pudo completar el pago. Intenta de nuevo." }),
      };
      botones = periodo === "unico"
        ? pp.Buttons({
            ...comunes,
            createOrder: async () => {
              medir("inicio_compra", { valor: total ?? 0, producto: slug });
              const r = await fetch("/api/paypal/orden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ producto: slug, edicion: edicionId, nivel: nivelId, sucursales: n }) });
              const d = await r.json();
              if (!r.ok) { setEstado({ tipo: "error", texto: `PayPal: ${d.error ?? "no se pudo crear la orden"}` }); throw new Error(d.error); }
              return d.id;
            },
            onApprove: async (data: { orderID: string }) => {
              setEstado({ tipo: "ok", texto: "Confirmando el pago y activando tu licencia…" });
              const r = await fetch("/api/paypal/capturar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orden: data.orderID, cliente: datos.current }) });
              const d = await r.json();
              if (r.ok) { setEstado(null); setEntrega(d.entrega); medir("compra", { valor: total ?? 0, producto: slug }); } else setEstado({ tipo: "error", texto: d.error });
            },
          })
        : pp.Buttons({
            ...comunes,
            createSubscription: async (_: unknown, actions: { subscription: { create: (o: object) => Promise<string> } }) => {
              // El plan de PayPal lo busca (o lo crea) el servidor con el precio de la web
              const r = await fetch("/api/paypal/plan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ producto: slug, edicion: edicionId, nivel: nivelId, periodo, extras }) });
              const d = await r.json();
              if (!r.ok) { setEstado({ tipo: "error", texto: `PayPal: ${d.error ?? "no se pudo preparar el plan"}` }); throw new Error(d.error); }
              return actions.subscription.create({ plan_id: d.id, quantity: String(n), custom_id: `${slug}|${edicionId ?? ""}|${nivelId ?? ""}|${periodo}|${n}|${Object.entries(extras).filter(([, q]) => q > 0).map(([id, q]) => id + q).join(".")}`.slice(0, 127) });
            },
            onApprove: async (data: { subscriptionID?: string }) => {
              setEstado({ tipo: "ok", texto: "Confirmando la suscripción y activando tu licencia…" });
              const r = await fetch("/api/paypal/suscripcion", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ suscripcion: data.subscriptionID, cliente: datos.current }) });
              const d = await r.json();
              if (r.ok) { setEstado(null); setEntrega(d.entrega); medir("compra", { valor: total ?? 0, producto: slug }); } else setEstado({ tipo: "error", texto: d.error });
            },
          });
      botones.render(el).catch(() => {});
    }).catch(() => vivo && setEstado({ tipo: "error", texto: "No se pudo cargar PayPal." }));
    return () => { vivo = false; botones?.close().catch(() => {}); };
  }, [slug, edicionId, nivelId, periodo, n, sePuede, extrasClave]); // eslint-disable-line react-hooks/exhaustive-deps

  const Seg = <T extends string>({ valor, opciones, cambiar, etiqueta }: { valor: T; opciones: { id: T; nombre: string }[]; cambiar: (v: T) => void; etiqueta: string }) => (
    <div className="seg" role="group" aria-label={etiqueta}>
      {opciones.map((o) => <button key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => cambiar(o.id)}>{o.nombre}</button>)}
    </div>
  );

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 32, alignItems: "flex-start" }}>
      <div style={{ flex: "2 1 520px", minWidth: 0, display: "flex", flexDirection: "column", gap: 28 }}>
        <Paso n={`1. Sistema`}><Seg etiqueta="Sistema" valor={slug} cambiar={setSlug} opciones={PRODUCTOS.map((x) => ({ id: x.slug, nombre: x.nombre }))} /></Paso>
        {p.ediciones && (
          <Paso n="2. Edición">
            <Seg etiqueta="Edición" valor={edicionId ?? p.ediciones[0].id} cambiar={setEdicion} opciones={p.ediciones.map((e) => ({ id: e.id, nombre: e.nombre.replace(`${p.nombre} `, "") }))} />
          </Paso>
        )}
        {t.niveles && (
          <Paso n={`${(p.ediciones ? 1 : 0) + 2}. Nivel`}>
            <div className="rejilla" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
              {t.niveles.map((x) => {
                const activo = x.id === nivelId;
                return (
                  <button key={x.id} type="button" aria-pressed={activo} onClick={() => setNivel(x.id)}
                    style={{ textAlign: "left", cursor: "pointer", borderRadius: 14, padding: "14px 16px", display: "flex", flexDirection: "column", gap: 6, background: activo ? "rgba(96,165,250,.10)" : "transparent", border: `1.5px solid ${activo ? p.color : "var(--borde)"}`, color: "inherit", font: "inherit" }}>
                    <span style={{ fontFamily: "var(--sora)", fontWeight: 800, fontSize: 16, color: activo ? p.color : "#fff" }}>{x.nombre}</span>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{x.porDia && x.precios[periodo] == null ? `RD$ ${x.porDia} al día (RD$ ${Math.round((x.precios.anual ?? 0) / 12)} al mes) · pago anual` : x.precios[periodo] != null ? `${fmt(x.precios[periodo]!)} ${per.nota}` : "A medida"}</span>
                    <span style={{ fontSize: 13, lineHeight: 1.4 }} className="suave">{x.incluye}</span>
                  </button>
                );
              })}
            </div>
          </Paso>
        )}
        <Paso n={`${k + 2}. Forma de pago de la licencia`}><Seg etiqueta="Forma de pago" valor={periodo} cambiar={setPeriodo} opciones={periodos} /></Paso>
        <Paso n={`${k + 3}. Moneda`}>
          <Seg etiqueta="Moneda" valor={moneda} cambiar={setMoneda} opciones={[{ id: "dop", nombre: "RD$ Pesos" }, { id: "usd", nombre: "US$ Dólares" }]} />
          <p style={{ margin: 0, fontSize: 14 }} className="suave">PayPal no cobra en pesos: se cobra el equivalente en dólares a RD$ {TASA} por US$. Tu banco lo convierte a pesos en tu estado de cuenta.</p>
        </Paso>
        {!p.porNegocio && <Paso n={`${k + 4}. Sucursales`}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 12 }}>
            <button type="button" className="btn btn-borde" style={{ width: 48, padding: 0 }} aria-label="Quitar una sucursal" onClick={() => setN(Math.max(1, n - 1))}>−</button>
            <output aria-live="polite" style={{ minWidth: 40, textAlign: "center", fontFamily: "var(--sora)", fontWeight: 800, fontSize: 24 }}>{n}</output>
            <button type="button" className="btn btn-borde" style={{ width: 48, padding: 0 }} aria-label="Agregar una sucursal" onClick={() => setN(Math.min(maxN, n + 1))}>+</button>
            <span style={{ fontSize: 14 }} className="suave">{maxN === 1 ? "este plan es para una sucursal" : "la licencia se cobra por sucursal"}</span>
          </div>
        </Paso>}
        {p.extras && periodo !== "unico" && (
          <Paso n="Servicios adicionales (opcional)">
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {p.extras.map((x) => {
                if (extraIncluido(x, nivelId)) return (
                  <div key={x.id} style={{ border: "1px solid var(--borde)", borderRadius: 14, padding: "14px 16px" }}>
                    <b>{x.nombre}</b> <span style={{ color: p.color, fontWeight: 600, fontSize: 14 }}>Incluida en tu plan</span>
                    <p style={{ margin: "4px 0 0", fontSize: 13 }} className="suave">{x.texto}</p>
                  </div>
                );
                const q = extras[x.id] ?? 0;
                const poner = (v: number) => setExtras({ ...extras, [x.id]: Math.max(0, Math.min(x.max, v)) });
                return (
                  <div key={x.id} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 14, justifyContent: "space-between", border: `1px solid ${q ? p.color : "var(--borde)"}`, borderRadius: 14, padding: "14px 16px" }}>
                    <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                      <b>{x.nombre}</b> <span style={{ color: p.color, fontWeight: 600, fontSize: 14 }}>RD$ {x.mensual.toLocaleString("es-DO")} al mes por {x.unidad}</span>
                      <p style={{ margin: "4px 0 0", fontSize: 13 }} className="suave">{x.texto}</p>
                    </div>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                      <button type="button" className="btn btn-borde" style={{ width: 40, minHeight: 40, padding: 0 }} aria-label={`Quitar ${x.nombre}`} onClick={() => poner(q - 1)}>−</button>
                      <output aria-live="polite" style={{ minWidth: 24, textAlign: "center", fontFamily: "var(--sora)", fontWeight: 800, fontSize: 20 }}>{q}</output>
                      <button type="button" className="btn btn-borde" style={{ width: 40, minHeight: 40, padding: 0 }} aria-label={`Agregar ${x.nombre}`} onClick={() => poner(q + 1)}>+</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Paso>
        )}
        <Paso n="Datos de tu negocio (para tu licencia y tu factura)">
          <span id="datos" />
          <div className="datos-compra">
            {([
              ["negocio", "Nombre del negocio", "organization", "text", "Colmado La Esquina"],
              ["nombre", "Tu nombre", "name", "text", "Nombre y apellido"],
              ["correo", "Correo", "email", "email", "tucorreo@ejemplo.com"],
              ["telefono", "Teléfono o WhatsApp", "tel", "tel", "809 000 0000"],
              ["rnc", "RNC o cédula (opcional, para tu factura)", "off", "text", "9 u 11 dígitos"],
            ] as const).map(([k, et, ac, tipo, ph]) => (
              <label key={k} className="campo-form" style={k === "rnc" ? { flexBasis: "100%" } : undefined}>{et}
                <input type={tipo} autoComplete={ac} placeholder={ph} value={cliente[k]} required={k !== "rnc"}
                  onChange={(e) => setCliente({ ...cliente, [k]: e.target.value })} />
              </label>
            ))}
          </div>
        </Paso>
        <div style={{ border: "1px solid var(--borde)", borderRadius: 18, padding: "20px 24px", display: "flex", flexDirection: "column", gap: 8, fontSize: 15, color: "var(--texto-2)" }}>
          <p style={{ margin: 0 }}><b style={{ color: "#fff" }}>Después del pago</b></p>
          <p style={{ margin: 0 }}>Tu licencia se activa al momento: aquí mismo ves tu clave o tu acceso, y te llega el recibo de PayPal a tu correo. Tu factura (e-CF) te la enviamos por correo.</p>
          <p style={{ margin: 0 }}>Las suscripciones se renuevan solas en PayPal y puedes cancelarlas cuando quieras.</p>
        </div>
      </div>

      <aside className="tarjeta" style={{ flex: "1 1 340px", minWidth: 0, padding: 28, gap: 16 }}>
        <p className="ceja" style={{ fontSize: 12 }}>Resumen</p>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.logo} alt="" width={40} height={40} style={{ borderRadius: 11 }} />
          <p style={{ margin: 0, fontFamily: "var(--sora)", fontWeight: 800, fontSize: 22, lineHeight: 1.15, color: p.color }}>{t.nombre}</p>
        </div>
        <Linea a={`Licencia · ${per.nombre.toLowerCase()}`} b={precio != null ? fmt(precio) : "Por definir"} />
        {!p.porNegocio && <Linea a="Sucursales" b={`× ${n}`} />}
        {periodo !== "unico" && p.extras?.filter((x) => (extras[x.id] ?? 0) > 0 && !extraIncluido(x, nivelId)).map((x) => (
          <Linea key={x.id} a={`${x.nombre} × ${extras[x.id]}`} b={fmt(precioExtras(p, { [x.id]: extras[x.id] }, periodo, nivelId))} />
        ))}
        <div style={{ borderTop: "1px solid #2a3345", paddingTop: 14, display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
          <span style={{ fontSize: 15, color: "var(--texto-2)" }}>Total {per.nota}</span>
          <span style={{ fontFamily: "var(--sora)", fontWeight: 800, fontSize: 22 }}>{total != null ? fmt(total) : "—"}</span>
        </div>
        {precio != null && moneda === "dop" && <p style={{ margin: 0, fontSize: 13 }} className="suave">Se cobra en PayPal: {us(total ?? 0)}</p>}
        {periodo === "unico" && <p style={{ margin: 0, fontSize: 13 }} className="suave">Incluye el primer año de soporte y actualizaciones de la DGII. Luego, {rd(SOPORTE_ANUAL)} al año por sucursal (opcional).</p>}
        {sePuede ? <div ref={caja} style={{ minHeight: 50 }} /> : !entrega && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button type="button" className="btn" disabled style={{ background: "var(--paypal)", color: "#111", opacity: 0.55, cursor: "not-allowed" }}>Pagar con PayPal</button>
            <p style={{ margin: 0, fontSize: 13 }} className="suave">{precio == null && t.nivel ? <>Este plan se cotiza a tu medida. <a href="/#contacto">Escríbenos</a>.</>
              : !CLIENT_ID || precio == null ? <>La compra en línea de este plan estará disponible muy pronto. Mientras, <a href="/#contacto">escríbenos</a>.</>
              : <>Completa los <a href="#datos">datos de tu negocio</a> para pagar.</>}</p>
          </div>
        )}
        {estado && <p role="status" style={{ margin: 0, fontSize: 14, color: estado.tipo === "ok" ? "#34C77B" : "#FF8A80" }}>{estado.texto}</p>}
        {entrega && (
          <div role="status" className="entrega" style={{ ["--c" as string]: p.color }}>
            <b>¡Listo! Gracias por tu compra.</b>
            {entrega.valor && <><span className="suave">{entrega.tipo === "clave" ? "Tu clave de activación" : entrega.tipo === "codigo" ? "Tu código de licencia" : "Tu acceso"}</span>
              <code>{entrega.valor}</code></>}
            <p>{entrega.mensaje}</p>
            {entrega.valor && entrega.tipo !== "invitacion" && <p className="suave" style={{ fontSize: 13 }}>Guárdala: por seguridad solo se muestra esta vez. También te la enviamos si nos escribes.</p>}
            <a href={`/${rutaDe(p)}#descargas`} className="btn btn-borde" style={{ alignSelf: "flex-start" }}>Ir a las descargas</a>
          </div>
        )}
        <p style={{ margin: 0, fontSize: 12.5 }} className="suave">El pago se procesa en PayPal. Onetech no guarda los datos de tu tarjeta. Al pagar aceptas los <a href="/terminos">términos</a> y la <a href="/reembolsos">política de reembolsos</a>.</p>
      </aside>
    </div>
  );
}

function Paso({ n, children }: { n: string; children: React.ReactNode }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}><p style={{ margin: 0, fontSize: 14 }} className="suave">{n}</p>{children}</div>;
}
function Linea({ a, b }: { a: string; b: string }) {
  return <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15, color: "var(--texto-2)" }}><span>{a}</span><span>{b}</span></div>;
}
