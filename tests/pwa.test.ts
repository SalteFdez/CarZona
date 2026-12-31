import { existsSync, readFileSync } from "node:fs";
import { unstable_doesMiddlewareMatch as pasaPorProxy } from "next/experimental/testing/server";
import { describe, expect, it } from "vitest";
import manifest from "../app/manifest";
import { config } from "../proxy";

const pasa = (url: string) => pasaPorProxy({ config, nextConfig: {}, url });

describe("app instalable", () => {
  it("cada ícono del manifiesto existe y mide lo que dice", () => {
    const { icons, display, start_url } = manifest();
    expect([display, start_url]).toEqual(["standalone", "/"]);
    for (const { src, sizes } of icons!) {
      const png = readFileSync(`public${src}`);
      expect(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`).toBe(sizes);
    }
    expect(icons!.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("los archivos de instalación se piden sin sesión", () => {
    const publicos = manifest().icons!.map((i) => i.src);
    publicos.push("/manifest.webmanifest", "/sw.js", "/sin-conexion.html", "/icon.png", "/apple-icon.png");
    for (const url of publicos) expect([url, pasa(url)]).toEqual([url, false]);
    expect(existsSync("public/sin-conexion.html")).toBe(true);
  });

  it("las páginas y los PDF siguen pasando por el control de sesión", () => {
    for (const url of ["/", "/caja", "/caja/pdf", "/clientes/1", "/sw.js/otra", "/iconoss", "/icon.pngx"]) {
      expect([url, pasa(url)]).toEqual([url, true]);
    }
  });
});
