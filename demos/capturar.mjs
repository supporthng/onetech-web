// Entra a la demo local (datos inventados) y captura las pantallas internas para el marketing de Valeria.
// Uso: node demos/capturar.mjs <fumio|prezio> <carpeta>. La clave llega por DEMO_CLAVE (nunca se imprime).
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";

const [producto, carpeta] = process.argv.slice(2);
const BASE = "http://localhost:3000";
const CLAVE = process.env.DEMO_CLAVE;
mkdirSync(carpeta, { recursive: true });
const registro = [];

const navegador = await chromium.launch();
const escritorio = await navegador.newContext({ viewport: { width: 1440, height: 900 }, locale: "es-DO", timezoneId: "America/Santo_Domingo" });
const pagina = await escritorio.newPage();

async function foto(nombre, p = pagina) {
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${carpeta}/${nombre}.png` });
  const texto = (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 400);
  registro.push(`${nombre} · ${p.url()} · ${texto}`);
  console.log(`📸 ${nombre} → ${p.url()}`);
}
async function ir(ruta, nombre, p = pagina) {
  try { await p.goto(BASE + ruta, { waitUntil: "domcontentloaded", timeout: 45000 }); await foto(nombre, p); }
  catch (e) { registro.push(`${nombre} · ERROR · ${String(e).slice(0, 200)}`); console.log(`⚠️ ${nombre}: ${String(e).slice(0, 120)}`); }
}

if (producto === "fumio") {
  await pagina.goto(BASE + "/login");
  await pagina.fill("#correo", "admin@demo.local");
  await pagina.fill("#clave", CLAVE);
  await pagina.click("button[type=submit]");
  await pagina.waitForTimeout(5000);
  await foto("despues-de-entrar");
  for (const [ruta, nombre] of [["/oficina", "inicio"], ["/oficina/rutas", "rutas"], ["/oficina/clientes", "clientes"], ["/oficina/garantias", "garantias"],
    ["/oficina/reprogramar", "reprogramar"], ["/oficina/resumen", "resumen"], ["/oficina/mapa", "mapa"], ["/oficina/estadisticas", "estadisticas"]]) await ir(ruta, nombre);
  // App del técnico en tamaño de celular.
  const movil = await navegador.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "es-DO", timezoneId: "America/Santo_Domingo" });
  const tel = await movil.newPage();
  await tel.goto(BASE + "/login");
  await tel.fill("#correo", "tecnico1@demo.local");
  await tel.fill("#clave", CLAVE);
  await tel.click("button[type=submit]");
  await tel.waitForTimeout(5000);
  await ir("/tecnico", "tecnico-movil", tel);
} else {
  await pagina.goto(BASE + "/entrar?modo=correo");
  await pagina.fill("#correo", "dueno@demo.local");
  await pagina.fill("#clave", CLAVE);
  await pagina.click("form button[type=submit]");
  await pagina.waitForTimeout(5000);
  await foto("despues-de-entrar");
  const n = "/n/la-economica";
  for (const [ruta, nombre] of [[n, "tablero"], [`${n}/inventarios`, "inventarios"], [`${n}/ofertas`, "ofertas"], [`${n}/apariencia`, "apariencia"],
    [`${n}/sucursales`, "sucursales"], [`${n}/equipos`, "equipos"]]) await ir(ruta, nombre);
  // El verificador en línea con un producto consultado.
  const pantalla = await navegador.newContext({ viewport: { width: 1280, height: 800 }, locale: "es-DO" });
  const v = await pantalla.newPage();
  await ir("/v/la-economica/principal", "verificador", v);
  try {
    await v.keyboard.type("7460004000014"); await v.keyboard.press("Enter");
    await foto("verificador-precio", v);
  } catch (e) { registro.push(`verificador-precio · ERROR · ${String(e).slice(0, 200)}`); }
}

writeFileSync(`${carpeta}/registro.txt`, registro.join("\n") + "\n");
await navegador.close();
