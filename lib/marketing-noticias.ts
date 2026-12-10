import { generateText } from "ai";
import { createGroq } from "@ai-sdk/groq";
import { conUso } from "@/lib/gasto-ia";

/**
 * Una noticia de la semana que le sirva a los dueños de negocio en RD (DGII, e-CF, comercio, tecnología, seguridad),
 * buscada en la web con la búsqueda de Groq. Devuelve «titular — qué pasa — fuente (enlace)» o "" si no hay nada confiable.
 */
export async function noticiaDeLaSemana(): Promise<string> {
  const k = process.env.GROQ_API_KEY?.trim();
  if (!k) return "";
  const groq = createGroq({ apiKey: k });
  try {
    const r = await generateText({
      model: groq("openai/gpt-oss-120b"),
      // Herramienta de Groq (la ejecuta Groq): los tipos de su paquete van un paso detrás de los de «ai».
      tools: { browser_search: groq.tools.browserSearch({}) as never },
      providerOptions: conUso("noticias", { groq: { reasoningEffort: "low" } }),
      prompt: `Busca en la web UNA noticia de los últimos 10 días que le importe a dueños de pequeños y medianos negocios en República Dominicana: facturación electrónica e-CF o la DGII, impuestos, comercio y ventas, ciberseguridad o tecnología para negocios. Prefiere medios dominicanos serios o fuentes oficiales.
Responde en UNA sola línea, en español: titular — qué pasa en una frase — Fuente: nombre del medio (enlace).
Si no encuentras nada reciente y confiable, responde exactamente: NADA`,
    });
    const t = r.text.trim().split("\n")[0]?.trim() ?? "";
    return !t || /^NADA\b/i.test(t) ? "" : t.slice(0, 400);
  } catch {
    return "";
  }
}
