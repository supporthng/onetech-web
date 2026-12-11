import type { NextConfig } from "next";
const config: NextConfig = {
  // FumiPOS ahora se llama FactServi: la página vieja redirige (301) a la nueva, con su ?registro=1 y demás
  async redirects() {
    return [{ source: "/fumipos", destination: "/factservi", statusCode: 301 }, { source: "/fumipos/:rubro", destination: "/factservi/:rubro", statusCode: 301 }];
  },
  // Los Reels se arman en el servidor con ffmpeg y la música de public/musica.
  serverExternalPackages: ["ffmpeg-static"],
  outputFileTracingIncludes: {
    "/api/marketing/reel/[id]": ["./node_modules/ffmpeg-static/ffmpeg", "./public/musica/**"],
    "/api/marketing/video-ia": ["./node_modules/ffmpeg-static/ffmpeg", "./public/musica/**"],
  },
};
export default config;
