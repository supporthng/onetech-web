"use client";

import { useEffect, useState } from "react";
import { publico } from "@/lib/tienda";

let estado: Promise<boolean> | null = null;
const leer = () => (estado ??= (async () => {
  try {
    const { data } = await publico().from("tienda_ajustes").select("abierta").eq("id", 1).maybeSingle();
    const v = data?.abierta !== false;
    try { sessionStorage.setItem("onetech-tienda", v ? "1" : "0"); } catch {}
    return v;
  } catch { return true; }
})());

/** Muestra su contenido (enlace Tienda, carrito, cuenta) solo si la tienda está abierta. */
export default function SiAbierta({ children }: { children: React.ReactNode }) {
  const [abierta, setAbierta] = useState<boolean | null>(null);
  useEffect(() => {
    try { const g = sessionStorage.getItem("onetech-tienda"); if (g) setAbierta(g === "1"); } catch {}
    leer().then(setAbierta);
  }, []);
  return abierta ? <>{children}</> : null;
}
