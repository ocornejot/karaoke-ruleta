import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Deja que los celulares de la misma red Wi‑Fi usen el servidor de desarrollo.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
