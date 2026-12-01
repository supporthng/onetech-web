"use client";

import { useEffect, useRef, useState } from "react";
import { aUSD } from "@/lib/datos";
import { cargarSDK } from "@/components/Comprar";
import { medir } from "@/lib/medir";

/** Botones de PayPal para pagar un pedido ya creado (el total sale de la base). */
export default function PayPalPedido({ id, clave, total, pagado }: { id: string; clave: string; total: number; pagado: () => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!caja.current) return;
    const el = caja.current;
    let vivo = true;
    cargarSDK("orden").then((pp) => {
      if (!vivo) return;
      el.innerHTML = "";
      pp.Buttons({
        style: { layout: "vertical", color: "gold", shape: "rect", label: "pay" },
        createOrder: async () => {
          const r = await fetch("/api/tienda/orden", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, clave }) });
          const d = await r.json();
          if (!r.ok) { setError(d.error); throw new Error(d.error); }
          return d.id;
        },
        onApprove: async (d: { orderID: string }) => {
          const r = await fetch("/api/tienda/capturar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, clave, orden: d.orderID }) });
          const x = await r.json();
          if (!r.ok) { setError(x.error); return; }
          medir("compra", { valor: total, origen: "tienda" });
          pagado();
        },
        onError: () => setError("No se pudo completar el pago. Intenta de nuevo o escríbenos por WhatsApp."),
      }).render(el).catch(() => {});
    }).catch(() => setError("No se pudo cargar PayPal."));
    return () => { vivo = false; };
  }, [id, clave, pagado, total]);
  return (
    <div className="tarjeta" style={{ padding: 24, gap: 12, maxWidth: 520 }}>
      <b>Paga ahora con PayPal o tarjeta</b>
      <p className="suave" style={{ margin: 0, fontSize: 14 }}>Se cobra US$ {aUSD(total).toFixed(2)}. Tus artículos quedan apartados.</p>
      <div ref={caja} style={{ minHeight: 50 }} />
      {error && <p role="alert" style={{ margin: 0, color: "#FF8A80" }}>{error}</p>}
    </div>
  );
}

/** Avisa por correo de un pedido nuevo (no detiene al cliente si falla). */
export function avisarPedido(id: string, clave: string) {
  try { fetch("/api/tienda/aviso", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, clave }), keepalive: true }).catch(() => {}); } catch {}
}
