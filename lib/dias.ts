// Días de calendario como texto "AAAA-MM-DD", sin hora ni zona: así los guarda la base en columnas date.
const enArgentina = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Argentina/Buenos_Aires",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function hoyEnArgentina(ahora = new Date()): string {
  return enArgentina.format(ahora);
}

export function esDia(texto: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const dia = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().startsWith(texto);
}

export function formatearDia(dia: string): string {
  const [anio, mes, numero] = dia.split("-");
  return `${numero}/${mes}/${anio}`;
}

export function esMes(texto: unknown): texto is string {
  return typeof texto === "string" && esDia(`${texto}-01`);
}

// Primer y último día de un mes "AAAA-MM".
export function limitesDelMes(mes: string): { desde: string; hasta: string } {
  const [anio, numero] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${ultimo}` };
}

export function sumarDias(dia: string, cantidad: number): string {
  const fecha = new Date(`${dia}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + cantidad);
  return fecha.toISOString().slice(0, 10);
}

// Los registros del taller empiezan en 2020 (lo mismo exige la base) y no hay días futuros.
export function esDiaRegistrable(dia: unknown, hoy = hoyEnArgentina()): dia is string {
  return typeof dia === "string" && esDia(dia) && dia >= "2020-01-01" && dia <= hoy;
}
