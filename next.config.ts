import type { NextConfig } from "next";

const config: NextConfig = {
  async headers() {
    return [
      {
        // Que el navegador siempre busque la última versión del service worker.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default config;
