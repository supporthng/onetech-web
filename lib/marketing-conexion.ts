import { SECRETO, graph, servidor } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";

type Conexion = { negocio_id: string; nombre: string; page_id: string; ig_id: string | null; page_token: string | null };

/** Permisos sin los que Valeria no puede publicar. */
const NECESARIOS = ["pages_manage_posts", "pages_read_engagement"];
const esc = (v: string) => v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

/** Problemas de una conexión con Meta (vacío = todo bien). */
export async function problemasConexion(c: Conexion): Promise<string[]> {
  if (!c.page_token) return ["La página no tiene llave guardada."];
  const problemas: string[] = [];
  try {
    const app = `${process.env.META_APP_ID}|${process.env.META_APP_SECRET}`;
    const d = (await graph<{ data: { is_valid?: boolean; scopes?: string[]; error?: { message?: string } } }>("debug_token", { input_token: c.page_token, access_token: app })).data;
    if (!d.is_valid) problemas.push(`Meta desactivó el permiso de la app${d.error?.message ? ` (${d.error.message})` : ""}.`);
    else {
      const faltan = [...NECESARIOS, ...(c.ig_id ? ["instagram_content_publish"] : [])].filter((s) => !(d.scopes ?? []).includes(s));
      if (faltan.length) problemas.push(`Faltan permisos: ${faltan.join(", ")}.`);
    }
  } catch (e) { problemas.push(`No se pudo comprobar el permiso: ${(e as Error).message}`); }
  if (!problemas.length) {
    try { await graph(c.page_id, { fields: "id,name", access_token: c.page_token }); }
    catch (e) { problemas.push(`Facebook: ${(e as Error).message}`); }
    if (c.ig_id) {
      try { await graph(c.ig_id, { fields: "id,username", access_token: c.page_token }); }
      catch (e) { problemas.push(`Instagram: ${(e as Error).message}`); }
    }
  }
  return problemas;
}

/** Una vez al día: comprueba cada conexión con Meta y avisa por correo si se cayó, antes de que falle una publicación. */
export async function revisarConexiones() {
  const { data, error } = await servidor().rpc("mk_conexion_revisar", { p_secreto: SECRETO() });
  if (error) return { revisadas: 0, caidas: 0 };
  let caidas = 0;
  for (const c of (data ?? []) as Conexion[]) {
    const problemas = await problemasConexion(c);
    if (!problemas.length) continue;
    caidas++;
    await avisarVentas("🔌 Valeria perdió la conexión con Facebook o Instagram",
      `<p>${esc(c.nombre)}: al revisar la conexión de hoy encontré esto:</p><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      <p>Mientras no se arregle, las publicaciones programadas van a fallar. Para arreglarlo entra a Marketing y toca <b>Conectar Facebook</b> de nuevo con un usuario que administre la página; acepta todos los permisos que pida.</p>
      <p><a href="https://portal.onetechrd.com/?pestana=marketing">Abrir Marketing en el portal</a></p>`).catch(() => {});
  }
  return { revisadas: (data ?? []).length, caidas };
}
