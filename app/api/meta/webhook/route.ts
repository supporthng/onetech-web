import { NextResponse, after } from "next/server";
import { anotar, firmaValida, procesarAviso, tokenWebhook } from "@/lib/redes";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Meta verifica el webhook una vez con la clave que se pegó en el panel de la app. */
export function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  if (q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === tokenWebhook()) return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  return new Response("No autorizado", { status: 403 });
}

/** Comentarios y mensajes de Facebook e Instagram: se responde rápido a Meta y Valeria trabaja después. */
export async function POST(req: Request) {
  const texto = await req.text();
  if (!firmaValida(texto, req.headers.get("x-hub-signature-256"))) {
    await anotar("?", "firma no válida", process.env.META_APP_SECRET ? "la firma no coincide con META_APP_SECRET" : "falta META_APP_SECRET");
    return new Response("Firma no válida", { status: 401 });
  }
  const cuerpo = JSON.parse(texto);
  after(() => procesarAviso(cuerpo).catch((e) => anotar(cuerpo?.object ?? "?", "error", (e as Error).message)));
  return NextResponse.json({ ok: true });
}
