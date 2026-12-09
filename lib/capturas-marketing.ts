import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

type Captura = { producto: string; archivo: string; palabras: string[]; origen: string; revision: string; demo: true };
// Solo incorporar archivos obtenidos del sistema original con datos de demostración,
// revisados para evitar información personal. No usar imágenes generadas por IA.
const catalogo: Captura[] = [];
const normalizar = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export async function capturaMarketing(producto: string, tema: string) {
  const t = normalizar(tema);
  const candidatos = catalogo.filter(c => c.producto === producto && c.demo && /^[a-z0-9-]+\.png$/.test(c.archivo))
    .map(c => ({ c, puntos: c.palabras.filter(p => t.includes(normalizar(p))).length }))
    .filter(x => x.puntos > 0).sort((a,b) => b.puntos-a.puntos);
  for (const {c} of candidatos) {
    try {
      const datos = await readFile(join(process.cwd(), "public", "marketing", "capturas", c.archivo));
      if (datos.length > 8 && datos.length < 5_000_000 && datos.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return { datos, tipo: "image/png" };
    } catch { /* recurso no disponible: conservar composición fotográfica */ }
  }
  return undefined;
}
