"use client";

import { useEffect } from "react";

export function RegistrarSw() {
  useEffect(() => {
    // En desarrollo no hace falta y puede confundir. Si falla, la app funciona igual.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch((error) => console.error("No se pudo activar el modo app:", error));
  }, []);
  return null;
}
