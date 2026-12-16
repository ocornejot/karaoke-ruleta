import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";
import os from "node:os";

/** IP de esta computadora en la red local (para el QR durante pruebas locales). */
function lanHost(): string {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const a of list ?? []) if (a.family === "IPv4" && !a.internal) return a.address;
  }
  return "";
}

export default function config(phase: string): NextConfig {
  const dev = phase === PHASE_DEVELOPMENT_SERVER;
  return {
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
    // Deja que los celulares de la misma red Wi‑Fi usen el servidor de desarrollo.
    allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
    env: { NEXT_PUBLIC_LAN_HOST: dev ? lanHost() : "" },
  };
}
