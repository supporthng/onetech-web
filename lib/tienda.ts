import { createClient } from "@supabase/supabase-js";

// Base de datos de la tienda (Supabase «onetech»). La clave «anon» es pública: los permisos los da la base (RLS).
export const SUPABASE_URL = "https://oewzrlrgwxpgjneargkf.supabase.co";
export const SUPABASE_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9ld3pybHJnd3hwZ2puZWFyZ2tmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU4NzkwNTUsImV4cCI6MjExMTQ1NTA1NX0.LNFHU19dfofBR4wkS9fk3-IbmisqsiE8b8hCtRjj0jM";

/** Cliente sin sesión (catálogo, pedidos). */
export const publico = () => createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false, autoRefreshToken: false } });

export type Categoria = { id: string; slug: string; nombre: string; orden: number };
export type Producto = {
  id: string; slug: string; nombre: string; marca: string | null; categoria_id: string | null; tipo: "equipo" | "combo" | "verificador";
  resumen: string | null; descripcion: string | null; especificaciones: [string, string][]; incluye: string[]; sistema: string | null;
  precio: number; precio_antes: number | null; existencia: number; garantia: string | null; fotos: string[]; destacado: boolean; activo: boolean; orden: number;
};
export type Ajustes = { banco: string | null; cuenta: string | null; tipo_cuenta: string | null; titular: string | null; rnc_titular: string | null; envio: string; contra_entrega: boolean; abierta: boolean; mensaje_cerrada: string };

export const foto = (ruta: string | undefined) => (ruta ? `${SUPABASE_URL}/storage/v1/object/public/productos/${ruta}` : null);
export const rd = (v: number) => `RD$ ${Number(v).toLocaleString("es-DO", { maximumFractionDigits: 0 })}`;

export async function catalogo() {
  const s = publico();
  const [c, p] = await Promise.all([
    s.from("categorias").select("*").order("orden"),
    s.from("productos").select("*").eq("activo", true).order("destacado", { ascending: false }).order("orden").order("nombre"),
  ]);
  return { categorias: (c.data ?? []) as Categoria[], productos: (p.data ?? []) as Producto[] };
}

export async function ajustesTienda() {
  const { data } = await publico().from("tienda_ajustes").select("*").eq("id", 1).maybeSingle();
  return data as Ajustes | null;
}

export async function zonasEnvio() {
  const { data } = await publico().from("zonas_envio").select("id,nombre,costo").eq("activo", true).order("orden").order("nombre");
  return (data ?? []).map((z) => ({ ...z, costo: Number(z.costo) })) as { id: string; nombre: string; costo: number }[];
}
