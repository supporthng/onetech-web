"use client";

import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { SUPABASE_ANON, SUPABASE_URL } from "@/lib/tienda";

let cliente: SupabaseClient | null = null;
/** Cliente de Supabase del navegador con la sesión del usuario (clientes y administradores). */
export const sb = () => (cliente ??= createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: true, storageKey: "onetech-sesion", detectSessionInUrl: true } }));

/** undefined = cargando, null = sin sesión. */
export function useSesion() {
  const [sesion, setSesion] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    sb().auth.getSession().then(({ data }) => setSesion(data.session));
    const { data } = sb().auth.onAuthStateChange((_e, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return sesion;
}

export type Perfil = { nombre: string; negocio: string; telefono: string; direccion: string; ciudad: string; rnc: string; razon_social: string };
export const PERFIL_VACIO: Perfil = { nombre: "", negocio: "", telefono: "", direccion: "", ciudad: "", rnc: "", razon_social: "" };

export async function leerPerfil(): Promise<Perfil> {
  const { data } = await sb().from("clientes").select("nombre,negocio,telefono,direccion,ciudad,rnc,razon_social").maybeSingle();
  if (!data) {
    // datos que puso al crear la cuenta
    const { data: u } = await sb().auth.getUser();
    const m = (u.user?.user_metadata ?? {}) as Partial<Perfil>;
    return { ...PERFIL_VACIO, nombre: m.nombre ?? "", negocio: m.negocio ?? "", telefono: m.telefono ?? "" };
  }
  return Object.fromEntries(Object.entries({ ...PERFIL_VACIO, ...data }).map(([k, v]) => [k, v ?? ""])) as Perfil;
}

export async function guardarPerfil(p: Perfil) {
  const { data: u } = await sb().auth.getUser();
  if (!u.user) return { error: { message: "Inicia sesión." } };
  return sb().from("clientes").upsert({
    id: u.user.id, nombre: p.nombre.trim(), negocio: p.negocio.trim() || null, telefono: p.telefono.trim(),
    direccion: p.direccion.trim() || null, ciudad: p.ciudad.trim() || null, rnc: p.rnc.replace(/\D/g, "") || null, razon_social: p.razon_social.trim() || null, actualizado: new Date().toISOString(),
  });
}
