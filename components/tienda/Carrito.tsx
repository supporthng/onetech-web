"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";

/** Máximo por producto en el carrito. Lo que no hay en existencia se vende «por pedido» (se pide al proveedor). */
const TOPE = 99;

export type Linea = { id: string; slug: string; nombre: string; precio: number; foto: string | null; existencia: number; cantidad: number };
type Ctx = { lineas: Linea[]; poner: (l: Omit<Linea, "cantidad">, cantidad?: number) => void; cambiar: (id: string, cantidad: number) => void; vaciar: () => void; total: number; cuenta: number };

const C = createContext<Ctx | null>(null);
const LLAVE = "onetech-carrito";

export function ProveedorCarrito({ children }: { children: React.ReactNode }) {
  const [lineas, setLineas] = useState<Linea[]>([]);
  const [listo, setListo] = useState(false);
  useEffect(() => {
    try { const g = JSON.parse(localStorage.getItem(LLAVE) ?? "[]"); if (Array.isArray(g)) setLineas(g); } catch {}
    setListo(true);
  }, []);
  useEffect(() => { if (listo) try { localStorage.setItem(LLAVE, JSON.stringify(lineas)); } catch {} }, [lineas, listo]);

  const poner: Ctx["poner"] = (l, cantidad = 1) => setLineas((xs) => {
    const ya = xs.find((x) => x.id === l.id);
    if (ya) return xs.map((x) => x.id === l.id ? { ...x, ...l, cantidad: Math.min(TOPE, x.cantidad + cantidad) } : x);
    return [...xs, { ...l, cantidad: Math.min(TOPE, cantidad) }];
  });
  const cambiar: Ctx["cambiar"] = (id, cantidad) => setLineas((xs) => cantidad <= 0 ? xs.filter((x) => x.id !== id) : xs.map((x) => x.id === id ? { ...x, cantidad: Math.min(TOPE, cantidad) } : x));
  const vaciar = () => setLineas([]);
  const total = lineas.reduce((t, x) => t + x.precio * x.cantidad, 0);
  const cuenta = lineas.reduce((t, x) => t + x.cantidad, 0);
  return <C.Provider value={{ lineas, poner, cambiar, vaciar, total, cuenta }}>{children}</C.Provider>;
}

export const useCarrito = () => {
  const c = useContext(C);
  if (!c) throw new Error("Falta ProveedorCarrito");
  return c;
};

/** Botón del carrito en la cabecera (solo aparece con algo dentro). */
export function BotonCarrito() {
  const { cuenta } = useCarrito();
  return (
    <Link href="/tienda/carrito" className="boton-carrito" aria-label={`Carrito: ${cuenta} artículo(s)`} data-vacio={cuenta === 0 || undefined}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6" /><circle cx="10" cy="20" r="1.4" /><circle cx="17" cy="20" r="1.4" /></svg>
      {cuenta > 0 && <span>{cuenta}</span>}
    </Link>
  );
}

/** Agregar al carrito desde la ficha o la tarjeta. */
export function Agregar({ l, grande }: { l: Omit<Linea, "cantidad">; grande?: boolean }) {
  const { poner } = useCarrito();
  const [ok, setOk] = useState(false);
  return (
    <button type="button" className={`btn ${grande ? "btn-azul" : "btn-borde"} agregar`} onClick={() => { poner(l); setOk(true); setTimeout(() => setOk(false), 1600); }}>
      {ok ? "✓ Agregado" : l.existencia > 0 ? "Agregar al carrito" : "Pedir por encargo"}
    </button>
  );
}
