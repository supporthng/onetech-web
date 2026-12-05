import type { NextConfig } from "next";
const config: NextConfig = {
  // Los Reels se arman en el servidor con ffmpeg y la música de public/musica.
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/marketing/reel/[id]": ["./node_modules/ffmpeg-static/ffmpeg", "./public/musica/**"],
    "/api/marketing/video-ia": ["./node_modules/ffmpeg-static/ffmpeg", "./public/musica/**"],
  },
};
export default config;
