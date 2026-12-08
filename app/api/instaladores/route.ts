import { NextResponse } from "next/server";
import { PRODUCTOS } from "@/lib/datos";
import { descargas, INTERNOS } from "@/lib/contenido-producto";

export const revalidate = 3600;

/** Todos los instaladores de todos los sistemas, para la sección Instaladores del portal. */
export async function GET() {
  const sistemas = await Promise.all(PRODUCTOS.map(async (p) => ({
    slug: p.slug, nombre: p.nombre, logo: p.logo, color: p.color,
    grupos: await descargas(p.slug), internos: INTERNOS[p.slug] ?? [],
  })));
  return NextResponse.json({ sistemas });
}
