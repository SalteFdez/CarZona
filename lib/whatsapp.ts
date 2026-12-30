import { formatearPesos } from "./dinero";

// Áreas de 3 dígitos. Las demás tienen 4, salvo el 11. Sirve para ubicar el "15" sin adivinar.
const AREAS_DE_3 = new Set(
  (
    "220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 298 299 " +
    "336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388"
  ).split(" "),
);

// Pasa un teléfono argentino a 549 + área + número (13 dígitos), o null si no se entiende con seguridad:
// es preferible avisar antes que abrir el chat de otra persona.
export function telefonoWhatsapp(telefono: string): string | null {
  const limpio = telefono.trim();
  if (!/^\+?[\d\s().-]+$/.test(limpio)) return null;
  let numero = limpio.replace(/\D/g, "");
  if (limpio.startsWith("+") || numero.startsWith("00")) {
    numero = numero.replace(/^00/, "");
    if (!numero.startsWith("54")) return null;
  }
  // Ningún código de área argentino empieza con 5, 9 ni 0.
  numero = numero.replace(/^54/, "").replace(/^0/, "").replace(/^9/, "").replace(/^0/, "");

  if (numero.length === 12) {
    const area = numero.startsWith("11")
      ? 2
      : AREAS_DE_3.has(numero.slice(0, 3)) && numero.startsWith("15", 3)
        ? 3
        : 4;
    if (!numero.startsWith("15", area)) return null;
    numero = numero.slice(0, area) + numero.slice(area + 2);
  }
  if (!/^(11|2\d|3\d)\d{8}$/.test(numero)) return null;
  // Un número local no empieza con 1: si pasa, sobra un 15 y faltan dígitos.
  const local = numero.startsWith("11") ? 2 : AREAS_DE_3.has(numero.slice(0, 3)) ? 3 : 4;
  if (numero[local] === "1") return null;
  return `549${numero}`;
}

export function mensajeListo(servis: {
  clienteNombre: string;
  marca: string;
  modelo: string;
  patente: string;
  total: number;
}): string {
  const total = formatearPesos(servis.total).replace(/\s/g, " ");
  return (
    `Hola ${servis.clienteNombre}, te escribimos de CarZona. ` +
    `Tu ${servis.marca} ${servis.modelo} (patente ${servis.patente}) ya está listo para retirar. ` +
    `El total es ${total}. ¡Te esperamos!`
  );
}

export function enlaceWhatsapp(telefono: string, mensaje: string): string | null {
  const numero = telefonoWhatsapp(telefono);
  return numero && `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}
