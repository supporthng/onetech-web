"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { foto, rd, type Categoria, type Producto } from "@/lib/tienda";
import { Agregar } from "./Carrito";

export default function Catalogo({ categorias, productos }: { categorias: Categoria[]; productos: Producto[] }) {
  const [cat, setCat] = useState<string>("");
  const [q, setQ] = useState("");
  const usadas = categorias.filter((c) => productos.some((p) => p.categoria_id === c.id));
  const lista = useMemo(() => {
    const t = q.trim().toLowerCase();
    return productos.filter((p) => (!cat || p.categoria_id === cat) && (!t || `${p.nombre} ${p.marca ?? ""} ${p.resumen ?? ""}`.toLowerCase().includes(t)));
  }, [productos, cat, q]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <div className="filtros">
        <div className="chips" role="group" aria-label="Categorías">
          <button type="button" aria-pressed={!cat} onClick={() => setCat("")}>Todo</button>
          {usadas.map((c) => <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.nombre}</button>)}
        </div>
        <input type="search" className="buscar" placeholder="Buscar equipo, marca…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar" />
      </div>
      {lista.length === 0 && <p className="suave">No encontramos productos con esa búsqueda.</p>}
      <div className="vitrina">
        {lista.map((p) => {
          const f = foto(p.fotos[0]);
          return (
            <article key={p.id} className="articulo">
              <Link href={`/tienda/${p.slug}`} className="articulo-foto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {f ? <img src={f} alt={p.nombre} loading="lazy" /> : <span className="sin-foto" aria-hidden="true">{p.nombre.slice(0, 1)}</span>}
                {p.tipo === "combo" && <span className="etiqueta">Combo</span>}
                {p.precio_antes && p.precio_antes > p.precio && <span className="etiqueta oferta">Oferta</span>}
              </Link>
              <div className="articulo-cuerpo">
                {p.marca && <span className="marca-prod">{p.marca}</span>}
                <Link href={`/tienda/${p.slug}`} className="articulo-nombre">{p.nombre}</Link>
                {p.resumen && <p className="suave">{p.resumen}</p>}
                <div className="articulo-pie">
                  <div>
                    {p.precio_antes && p.precio_antes > p.precio && <s className="antes">{rd(p.precio_antes)}</s>}
                    <b className="precio">{rd(p.precio)}</b>
                    <span className={p.existencia > 0 ? "stock" : "stock no"}>{p.existencia > 0 ? (p.existencia <= 3 ? `Quedan ${p.existencia}` : "Disponible") : "Por pedido"}</span>
                  </div>
                  <Agregar l={{ id: p.id, slug: p.slug, nombre: p.nombre, precio: Number(p.precio), foto: f, existencia: p.existencia }} />
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
