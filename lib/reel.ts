import { spawn } from "child_process";
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import ffmpeg from "ffmpeg-static";
import { imagenHistoria } from "@/lib/imagen-marca";

const PISTAS = ["onetech", "factpos", "prezcio", "fumipos"];

/** Reel de 9 segundos: el gancho en grande con zoom lento, cierre con el llamado y música. */
export async function crearReel(gancho: string, texto: string, variante: number): Promise<Uint8Array> {
  const dir = await mkdtemp(path.join(tmpdir(), "reel-"));
  try {
    const a = path.join(dir, "a.png"), b = path.join(dir, "b.png"), salida = path.join(dir, "reel.mp4");
    await writeFile(a, await imagenHistoria(gancho, texto, undefined, variante));
    await writeFile(b, await imagenHistoria("¿Te sirvió? Guárdalo y compártelo", "Escríbenos por WhatsApp: 809-723-0340 · onetechrd.com", undefined, variante + 1));
    const producto = /factpos|caja|factura/i.test(`${gancho} ${texto}`) ? "factpos" : /prezcio|precio|verificador/i.test(`${gancho} ${texto}`) ? "prezcio" : /fumipos|fumig|ruta|t[eé]cnico/i.test(`${gancho} ${texto}`) ? "fumipos" : PISTAS[variante % PISTAS.length];
    const musica = path.join(process.cwd(), "public", "musica", `reel-${producto}.mp3`);
    const args = ["-y", "-loglevel", "error",
      "-loop", "1", "-framerate", "30", "-t", "6", "-i", a,
      "-loop", "1", "-framerate", "30", "-t", "3.6", "-i", b,
      "-i", musica,
      "-filter_complex",
      "[0]scale=1188:2112,zoompan=z='1+0.0006*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,format=yuv420p[va];" +
      "[1]scale=1080:1920,format=yuv420p[vb];[va][vb]xfade=transition=slideup:duration=0.5:offset=5.5,format=yuv420p[v]",
      "-map", "[v]", "-map", "2:a", "-t", "9", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-r", "30", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", salida];
    await new Promise<void>((ok, mal) => {
      const p = spawn(ffmpeg as unknown as string, args);
      let err = ""; p.stderr.on("data", (d) => (err += d));
      p.on("error", mal); p.on("close", (c) => (c === 0 ? ok() : mal(new Error(err.slice(-400) || `ffmpeg ${c}`))));
    });
    return new Uint8Array(await readFile(salida));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
