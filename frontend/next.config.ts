import type { NextConfig } from "next";

// Adresse du backend FastAPI. Les appels /api/* du navigateur sont relayés vers elle :
// le cookie de session reste ainsi sur le même domaine que l'interface (httpOnly, SameSite=Lax).
const API_URL = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  // Image Docker : sortie autonome (node server.js). En local, `npm run build && npm start` suffit.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};

export default nextConfig;
