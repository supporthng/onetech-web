import { spawn } from "child_process";
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import ffmpeg from "ffmpeg-static";
import { imagenHistoria, productoDe, titularVisual } from "@/lib/imagen-marca";
import { capturaMarketing } from "@/lib/capturas-marketing";

const PISTAS = ["onetech", "factpos", "prezcio", "fumipos"];
const DOMINIO: Record<string, string> = { FactPOS: "onetechrd.com/factpos", FactHome: "facthome.app", FactServi: "onetechrd.com/factservi", Prezcio: "prezcio.app" };

export type GuionReel = { problema: string; solucion: string; llamado: string };

/** Si la publicación no trae guion (reels viejos), uno sencillo a partir del texto y del producto. */
function guionDe(gancho: string, texto: string, producto?: string): GuionReel {
  const pregunta = texto.split(/(?<=[.!?])\s+|\n+/).map((x) => x.trim()).find((x) => /^¿.{8,70}\?$/.test(x) && x !== gancho);
  return {
    problema: pregunta ?? "¿Errores, pérdidas o falta de control?",
    solucion: producto ? `${producto} lo resuelve por ti` : "Onetech tiene el sistema para tu negocio",
    llamado: "Pide tu demo gratis por WhatsApp",
  };
}

/**
 * Reel de 4 escenas (~24 s), como pide la guía: gancho (0–3 s) → problema → la solución con la pantalla real del producto
 * → el llamado. Cada escena es una pieza de la marca con un zoom lento; transiciones suaves y música de fondo.
 */
export async function crearReel(gancho: string, texto: string, variante: number, guion?: GuionReel | null, origen = "https://www.onetechrd.com"): Promise<Uint8Array> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  try {
    const producto = productoDe(`${gancho} ${texto} ${guion?.solucion ?? ""}`);
    const g = guion?.problema ? guion : guionDe(gancho, texto, producto);
    const captura = producto ? await capturaMarketing(origen, producto, `${gancho} ${g.solucion}`, variante) : undefined;
    const contacto = `WhatsApp 809-835-5499 · ${producto ? DOMINIO[producto] ?? "onetechrd.com" : "onetechrd.com"}`;
    // Estilos sin costo de imágenes: editorial (1), minimalista (3) y pantalla real (4, con la captura del producto).
    const escenas: [string, Promise<Uint8Array>][] = [
      ["1.png", imagenHistoria(titularVisual(gancho), `${gancho} ${texto}`, undefined, 1, false)],
      ["2.png", imagenHistoria(g.problema, `${g.problema} ${producto ?? ""}`, undefined, 3, false)],
      ["3.png", imagenHistoria(g.solucion, `${g.solucion} ${producto ?? ""}`, captura, captura ? 4 : 1, false)],
      ["4.png", imagenHistoria(g.llamado, `${contacto} ${producto ?? ""}`, undefined, 1 + 5, false)],
    ];
    await Promise.all(escenas.map(async ([n, img]) => writeFile(path.join(dir, n), await img)));

    const pista = producto ? producto.toLowerCase() : PISTAS[variante % PISTAS.length];
    const musica = path.join(process.cwd(), "public", "musica", `reel-${PISTAS.includes(pista) ? pista : "onetech"}.mp3`);
    const dur = [3.5, 5, 11, 5.5], cruce = 0.5;
    const total = dur.reduce((a, b) => a + b, 0) - cruce * (dur.length - 1);
    const salida = path.join(dir, "reel.mp4");
    const entradas = escenas.flatMap(([n], i) => ["-loop", "1", "-framerate", "30", "-t", String(dur[i]), "-i", path.join(dir, n)]);
    // Zoom lento en cada escena (un poco más en la pantalla del producto) y transiciones distintas entre escenas.
    // 720×1280 (Instagram lo acepta para reels): casi la mitad de memoria y tiempo que 1080p en el servidor.
    const zoom = (i: number, z: number) => `[${i}]scale=792:1408,zoompan=z='1+${z}*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=30,format=yuv420p[v${i}]`;
    let off = dur[0] - cruce;
    const filtros = [zoom(0, 0.0009), zoom(1, 0.0006), zoom(2, 0.0004), zoom(3, 0.0006),
      `[v0][v1]xfade=transition=slideup:duration=${cruce}:offset=${off}[x1]`,
      `[x1][v2]xfade=transition=fade:duration=${cruce}:offset=${(off += dur[1] - cruce)}[x2]`,
      `[x2][v3]xfade=transition=slideleft:duration=${cruce}:offset=${(off += dur[2] - cruce)},format=yuv420p[v]`,
      `[4:a]afade=t=in:d=0.4,afade=t=out:st=${(total - 1.5).toFixed(2)}:d=1.5[a]`].join(";");
    const args = ["-y", "-loglevel", "error", ...entradas, "-stream_loop", "-1", "-i", musica,
      "-filter_complex", filtros, "-map", "[v]", "-map", "[a]", "-t", total.toFixed(2),
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-threads", "2", "-r", "30", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", salida];
    await new Promise<void>((ok, mal) => {
      const p = spawn(ffmpeg as unknown as string, args);
      let err = ""; p.stderr.on("data", (d) => (err += d));
      p.on("error", mal); p.on("close", (c) => (c === 0 ? ok() : mal(new Error(err.slice(-400) || `ffmpeg ${c}`))));
    });
    return new Uint8Array(await readFile(salida));
  } finally { await rm(dir, { recursive: true, force: true }); }
}

/** Respaldo: el reel sencillo de antes (gancho con zoom y cierre, 9 s, 720p). Se usa si el de 4 escenas falla. */
export async function crearReelSimple(gancho: string, variante: number): Promise<Uint8Array> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  try {
    const a = path.join(dir, "a.png"), b = path.join(dir, "b.png"), salida = path.join(dir, "reel.mp4");
    await writeFile(a, await imagenHistoria(gancho, "", undefined, variante));
    await writeFile(b, await imagenHistoria("¿Te sirvió? Guárdalo y compártelo", "Escríbenos por WhatsApp: 809-835-5499 · onetechrd.com", undefined, variante + 1));
    const pista = productoDe(gancho)?.toLowerCase() ?? PISTAS[variante % PISTAS.length];
    const musica = path.join(process.cwd(), "public", "musica", `reel-${PISTAS.includes(pista) ? pista : "onetech"}.mp3`);
    const args = ["-y", "-loglevel", "error", "-loop", "1", "-framerate", "30", "-t", "6", "-i", a, "-loop", "1", "-framerate", "30", "-t", "3.6", "-i", b, "-i", musica,
      "-filter_complex", "[0]scale=792:1408,zoompan=z='1+0.0006*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=720x1280:fps=30,format=yuv420p[va];[1]scale=720:1280,format=yuv420p[vb];[va][vb]xfade=transition=slideup:duration=0.5:offset=5.5,format=yuv420p[v]",
      "-map", "[v]", "-map", "2:a", "-t", "9", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-threads", "2", "-r", "30", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", salida];
    await new Promise<void>((ok, mal) => {
      const p = spawn(ffmpeg as unknown as string, args);
      let err = ""; p.stderr.on("data", (d) => (err += d));
      p.on("error", mal); p.on("close", (c) => (c === 0 ? ok() : mal(new Error(err.slice(-400) || `ffmpeg ${c}`))));
    });
    return new Uint8Array(await readFile(salida));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
