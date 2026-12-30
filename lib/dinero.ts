// Lee un número escrito como en Argentina y lo devuelve como texto exacto ("1234.56"), o null si no es válido.
// Acepta "1.234,56", "1234,56", "1234.56" y "1.500" (mil quinientos). Hasta 2 decimales, sin signo.
export function leerDecimal(texto: string, enteros = 10): string | null {
  const limpio = texto.trim();
  let normal: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(limpio)) {
    normal = limpio.replaceAll(".", "").replace(",", ".");
  } else if (/^\d+([.,]\d{1,2})?$/.test(limpio)) {
    normal = limpio.replace(",", ".");
  } else {
    return null;
  }
  const [entero, decimales = ""] = normal.split(".");
  const sinCeros = entero.replace(/^0+(?=\d)/, "");
  if (sinCeros.length > enteros) return null;
  return `${sinCeros}.${decimales.padEnd(2, "0")}`;
}

function aCentesimos(decimal: string): bigint {
  return BigInt(decimal.replace(".", ""));
}

// Total orientativo para la pantalla: redondea cada línea como la base. El que vale es el de la base.
export function totalEnVivo(
  items: { cantidad: string; precio: string }[],
): number {
  let total = 0n;
  for (const item of items) {
    const cantidad = leerDecimal(item.cantidad, 8);
    const precio = leerDecimal(item.precio);
    if (cantidad === null || precio === null) continue;
    total += (aCentesimos(cantidad) * aCentesimos(precio) + 50n) / 100n;
  }
  return Number(total) / 100;
}

const pesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
});

export function formatearPesos(monto: number): string {
  return pesos.format(monto);
}
