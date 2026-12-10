import { spawn } from "child_process";
import { mkdtemp, readFile, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import ffmpeg from "ffmpeg-static";
import { experimental_generateVideo as generateVideo } from "ai";
import { capaVideo, imagenHistoria } from "@/lib/imagen-marca";
import { CAJA, FACTPOS, LECTOR, PREZCIO } from "@/lib/escenas";
import { conUso } from "@/lib/gasto-ia";

/** Modelo de video: Veo 3.1 Lite cuesta unos US$0.03 por segundo a 720p sin audio (8 s ≈ US$0.24). */
export const MODELO_VIDEO = process.env.MK_MODELO_VIDEO || "google/veo-3.1-lite-generate-001";
export const SEGUNDOS_VIDEO = 8;
export const videoIaActivo = () => process.env.MK_VIDEO_IA === "1";

const correr = (args: string[]) => new Promise<void>((ok, mal) => {
  const p = spawn(ffmpeg as unknown as string, args);
  let err = ""; p.stderr.on("data", (d) => (err += d));
  p.on("error", mal); p.on("close", (c) => (c === 0 ? ok() : mal(new Error(err.slice(-400) || `ffmpeg ${c}`))));
});

/** Reel con una escena real hecha por IA: el gancho encima, cierre con el llamado y música. */
export async function crearVideoIa(gancho: string, texto: string, estilo = "", clipPrueba?: Uint8Array): Promise<Uint8Array> {
  const ctx = `${gancho} ${texto}`;
  const escena = PREZCIO.test(ctx) ? LECTOR : FACTPOS.test(ctx) ? CAJA
    : /factservi|fumipos|fumig|t[eé]cnico|ruta|servicio/i.test(ctx) ? "A Dominican service technician in a branded uniform finishing a job at a client's business, checking the next visit on a smartphone app, then waving goodbye to the satisfied owner." : "A busy, modern Dominican shop owner smiling while checking today's sales on a smartphone, customers and staff moving in the background.";
  const prompt = `${escena} Vertical 9:16 smartphone-style commercial shot, smooth slow camera push-in, bright natural light, vibrant colors, real Dominican people, lively atmosphere${estilo ? `, ${estilo}` : ""}. No text, no subtitles, no logos, no watermarks.`;
  const datos = clipPrueba ?? (await generateVideo({ model: MODELO_VIDEO, prompt, aspectRatio: "9:16", duration: SEGUNDOS_VIDEO, generateAudio: false, providerOptions: conUso("video") })).video.uint8Array;
  const dir = await mkdtemp(path.join(tmpdir(), "vid-"));
  try {
    const clip = path.join(dir, "clip.mp4"), capa = path.join(dir, "capa.png"), fin = path.join(dir, "fin.png"), salida = path.join(dir, "reel.mp4");
    await writeFile(clip, datos);
    await writeFile(capa, await capaVideo(gancho));
    await writeFile(fin, await imagenHistoria("¿Te sirvió? Guárdalo y compártelo", "Escríbenos por WhatsApp: 809-835-5499 · onetechrd.com", undefined, gancho.length));
    const producto = PREZCIO.test(ctx) ? "prezcio" : FACTPOS.test(ctx) ? "factpos" : /factservi|fumipos|fumig/i.test(ctx) ? "fumipos" : "onetech";
    const musica = path.join(process.cwd(), "public", "musica", `reel-${producto}.mp3`);
    const total = SEGUNDOS_VIDEO + 3;
    await correr(["-y", "-loglevel", "error", "-i", clip, "-i", capa, "-loop", "1", "-framerate", "30", "-t", "3.5", "-i", fin, "-i", musica,
      "-filter_complex",
      `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,settb=AVTB,fps=30[v0];[v0][1:v]overlay=0:0,format=yuv420p,trim=duration=${SEGUNDOS_VIDEO},setpts=PTS-STARTPTS,fps=30[a];` +
      `[2:v]scale=1080:1920,format=yuv420p,setsar=1,settb=AVTB,fps=30[b];[a][b]xfade=transition=slideup:duration=0.5:offset=${SEGUNDOS_VIDEO - 0.5},format=yuv420p[v]`,
      "-map", "[v]", "-map", "3:a", "-t", String(total), "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k", "-af", `afade=t=out:st=${total - 1.5}:d=1.5`, "-shortest", "-movflags", "+faststart", salida]);
    return new Uint8Array(await readFile(salida));
  } finally { await rm(dir, { recursive: true, force: true }); }
}
