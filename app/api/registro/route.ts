import { proximoContacto } from "@/lib/prospectos";
import { NextResponse } from "next/server";
import { after } from "next/server";
import { SECRETO, servidor } from "@/lib/marketing";
import { avisarVentas } from "@/lib/agente";
import { producto, rutaDe } from "@/lib/datos";
import { PRUEBA } from "@/lib/contenido-producto";

export const runtime = "nodejs";

const usos = new Map<string, number[]>();
function frenar(ip: string) {
  const ahora = Date.now(), lista = (usos.get(ip) ?? []).filter((t) => ahora - t < 3_600_000);
  lista.push(ahora); usos.set(ip, lista);
  if (usos.size > 5000) usos.clear();
  return lista.length > 8;
}
const t = (v: unknown, max = 120) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (frenar(ip)) return NextResponse.json({ error: "Ya recibimos varios registros desde aquí. Escríbenos por WhatsApp." }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const p = producto(t(b.producto, 20));
  if (!p) return NextResponse.json({ error: "Producto no válido" }, { status: 400 });

  const documento = t(b.documento, 20).replace(/\D/g, "");
  const tipoDoc = b.tipoDoc === "cedula" ? "Cédula" : "RNC";
  const empresa = t(b.empresa), contacto = t(b.contacto, 80), ciudad = t(b.ciudad, 60), giro = t(b.giro, 60), rubro = t(b.rubro, 40), cantidad = t(b.cantidad, 20);
  const correo = t(b.correo, 120).toLowerCase();
  let telefono = t(b.telefono, 20).replace(/\D/g, "");
  if (telefono.length === 10) telefono = "1" + telefono;
  if (!empresa || telefono.length < 10 || !contacto) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  if (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return NextResponse.json({ error: "Revisa el correo" }, { status: 400 });

  const dias = PRUEBA[p.slug];
  const interes = [`Registro para descargar ${p.nombre} (prueba de ${dias} días)`, giro && rubro ? `Rubro: ${giro}` : giro, cantidad && `${cantidad} ${b.unidad ? t(b.unidad, 20) : ""}`.trim(), ciudad].filter(Boolean).join(" · ");
  const negocio = documento ? `${empresa} · ${tipoDoc} ${documento}` : empresa;
  const { error } = await servidor().rpc("agente_prospecto", {
    p_secreto: SECRETO(), p_id: null,
    // Quien descarga para probar ya tiene el negocio y está probando: tibio, y se le llama al siguiente día hábil.
    p_datos: { nombre: contacto, negocio, telefono, correo: correo || undefined, producto: p.nombre, interes, pagina: `/${rutaDe(p)} · registro`, conversacion: [],
      origen: "registro", temperatura: "tibio", proximo_contacto: proximoContacto("tibio").toISOString() },
  });
  if (error) return NextResponse.json({ error: "No pudimos guardar el registro. Intenta de nuevo." }, { status: 500 });

  after(() => avisarVentas(`⬇️ Registro para descargar ${p.nombre}: ${empresa}`,
    `<p><b>${esc(empresa)}</b>${documento ? ` · ${tipoDoc} ${esc(documento)}` : ""}</p>
     <p>${esc(contacto)} · ${esc(telefono)}${correo ? ` · ${esc(correo)}` : ""}</p>
     <p>${esc(interes)}</p>
     ${p.slug === "fumipos" ? "<p><b>Envíale su código de prueba de 15 días.</b></p>" : ""}
     <p><a href="https://portal.onetechrd.com/?pestana=prospectos">Ver en el portal</a></p>`));
  return NextResponse.json({ ok: true });
}
