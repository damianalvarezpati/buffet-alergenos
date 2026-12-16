import type { NextConfig } from "next";

// Configuración de la plataforma de alérgenos.
// Sin cacheComponents: todo el panel es dinámico (lee la base de datos en cada visita).
const nextConfig: NextConfig = {
  devIndicators: false,
  images: { remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }] },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async rewrites() {
    // La carta pública de cada hotel: /h/<hotel> sirve la página de la carta,
    // que pide sus datos a /api/carta/<hotel>
    return [{ source: "/h/:slug", destination: "/carta.html" }];
  },
  async headers() {
    // El panel no debe salir en buscadores
    return [{ source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
