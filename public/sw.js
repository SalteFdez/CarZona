// Solo guarda la pantalla "Sin conexión". Nunca guarda páginas ni datos: tienen información
// de clientes y de caja, y no deben quedar en el teléfono después de salir.
const CACHE = "carzona-v1";
const SIN_CONEXION = "/sin-conexion.html";

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(SIN_CONEXION, { cache: "reload" })))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(claves.filter((clave) => clave !== CACHE).map((clave) => caches.delete(clave))),
      )
      .then(() => self.clients.claim()),
  );
});

// Los envíos de formularios (POST) siguen de largo: un cobro nunca se reintenta solo.
self.addEventListener("fetch", (evento) => {
  const { request } = evento;
  if (request.mode !== "navigate" || request.method !== "GET") return;
  evento.respondWith(fetch(request).catch(() => caches.match(SIN_CONEXION)));
});
