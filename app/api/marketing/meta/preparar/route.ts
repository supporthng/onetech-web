import { NextResponse } from "next/server";
import { adminDe, graph } from "@/lib/marketing";
import { CONTACTO } from "@/lib/datos";

export const runtime = "nodejs";

/** Deja la app de Meta lista para la revisión: privacidad, condiciones, dominio, web y correos de contacto. */
export async function POST(req: Request) {
  if (!(await adminDe(req))) return NextResponse.json({ error: "Solo administradores" }, { status: 401 });
  const id = process.env.META_APP_ID, app = `${id}|${process.env.META_APP_SECRET}`;
  const campos: Record<string, string> = {
    privacy_policy_url: "https://www.onetechrd.com/privacidad",
    terms_of_service_url: "https://www.onetechrd.com/terminos",
    website_url: "https://www.onetechrd.com",
    user_support_url: "https://www.onetechrd.com/eliminar-datos",
    app_domains: JSON.stringify(["onetechrd.com", "www.onetechrd.com", "portal.onetechrd.com"]),
    ...(CONTACTO.correo ? { contact_email: CONTACTO.correo, user_support_email: CONTACTO.correo } : {}),
  };
  const hecho: string[] = [], fallo: string[] = [];
  // Uno por uno: si Meta rechaza un campo, los demás quedan igual.
  for (const [k, v] of Object.entries(campos)) {
    try { await graph(id!, { [k]: v, access_token: app }, "POST"); hecho.push(k); }
    catch (e) { fallo.push(`${k}: ${(e as Error).message}`); }
  }
  return NextResponse.json({ hecho, fallo, falta_a_mano: ["Ícono 1024×1024", "URL de eliminación de datos: https://www.onetechrd.com/eliminar-datos", "Categoría: Negocios y páginas"] });
}
