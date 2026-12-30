const fecha = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatearFecha(iso: string): string {
  return fecha.format(new Date(iso));
}

const fechaYHora = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatearFechaYHora(iso: string): string {
  return fechaYHora.format(new Date(iso));
}

// Lee un campo datetime-local ("2026-12-31T15:30") como hora de Argentina, sin importar la zona del servidor.
export function leerFechaYHora(texto: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto)) return null;
  const momento = new Date(`${texto}:00-03:00`);
  if (Number.isNaN(momento.getTime())) return null;
  // Rechaza fechas que JavaScript corre solo, como el 31 de febrero.
  const vuelta = new Date(momento.getTime() - 3 * 3600_000).toISOString();
  return vuelta.startsWith(texto) ? momento : null;
}
