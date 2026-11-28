"use client";

import { useState } from "react";

export default function Galeria({ fotos, nombre }: { fotos: string[]; nombre: string }) {
  const [i, setI] = useState(0);
  return (
    <div className="galeria">
      <div className="galeria-grande">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {fotos[i] ? <img src={fotos[i]} alt={nombre} /> : <span className="sin-foto" aria-hidden="true">{nombre.slice(0, 1)}</span>}
      </div>
      {fotos.length > 1 && (
        <div className="galeria-mini">
          {fotos.map((f, k) => (
            <button key={f} type="button" aria-pressed={k === i} aria-label={`Foto ${k + 1}`} onClick={() => setI(k)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
