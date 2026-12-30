import { obtenerCaja, type PorMedio } from "./caja";
import { avisosDeCaja, cierreTaller } from "./cierres";
import { cierreEmpleados } from "./cierres-empleados";
import { formatearDia, hoyEnArgentina } from "./dias";
import { formatearPesos } from "./dinero";
import { formatearFechaYHora } from "./fechas";
import { MEDIOS, type Medio } from "./medios";
import { DocumentoPdf, type Columna } from "./pdf";
import type { Periodo } from "./periodos";

// Los datos salen de las mismas funciones que las pantallas, para que los números coincidan.
export type Pdf = { bytes: Uint8Array<ArrayBuffer>; nombre: string };

const RENGLON: Columna[] = [{ ancho: 0.6 }, { ancho: 0.4, derecha: true }];

async function documento(titulo: string, detalle: string): Promise<DocumentoPdf> {
  const pdf = await DocumentoPdf.crear(`${titulo} - ${detalle}`);
  pdf.titulo("CarZona");
  pdf.texto(titulo, true);
  pdf.texto(detalle);
  pdf.linea();
  return pdf;
}

function seccion(
  pdf: DocumentoPdf,
  titulo: string,
  filas: [string, number][],
  total?: [string, number],
): void {
  pdf.subtitulo(titulo);
  for (const [nombre, monto] of filas) pdf.fila([nombre, formatearPesos(monto)], RENGLON);
  if (total) {
    pdf.linea();
    pdf.fila([total[0], formatearPesos(total[1])], RENGLON, true);
  }
}

function pie(pdf: DocumentoPdf): void {
  pdf.linea();
  pdf.texto(`Emitido el ${formatearFechaYHora(new Date().toISOString())}`);
}

function porMedio(montos: PorMedio): [string, number][] {
  return Object.entries(MEDIOS).map(([medio, nombre]) => [nombre, montos[medio as Medio]]);
}

function nombreArchivo(base: string, periodo: Periodo): string {
  return `${base}-${periodo.desde}-a-${periodo.hasta}.pdf`;
}

// Lo que quedó guardado al cerrar. Devuelve null si ese día no se cerró.
export async function pdfCaja(dia: string): Promise<Pdf | null> {
  const { cierre, cambio } = await obtenerCaja(dia);
  if (!cierre) return null;
  const pdf = await documento("Cierre de caja", formatearDia(dia));
  if (cambio) {
    pdf.texto("Atención: los movimientos de este día cambiaron después del cierre.", true);
  }
  seccion(pdf, "Entró", porMedio(cierre.entradasPorMedio));
  seccion(pdf, "Salió", porMedio(cierre.salidasPorMedio));
  seccion(
    pdf,
    "Efectivo",
    [
      ["Al empezar el día", cierre.saldoInicial],
      ["Esperado", cierre.esperado],
      ["Contado", cierre.contado],
    ],
    ["Diferencia", cierre.diferencia],
  );
  pdf.linea();
  pdf.texto(
    `Cerrado el ${formatearFechaYHora(cierre.cerradoEl)}` +
      (cierre.cerradoPor ? ` por ${cierre.cerradoPor}` : ""),
  );
  pie(pdf);
  return { bytes: await pdf.bytes(), nombre: `caja-${dia}.pdf` };
}

export async function pdfTaller(periodo: Periodo): Promise<Pdf> {
  const cierre = await cierreTaller(periodo);
  const { totales } = cierre;
  const pdf = await documento("Cierre del taller", periodo.titulo);
  if (periodo.enCurso) pdf.texto(avisoEnCurso());
  seccion(
    pdf,
    "Entró",
    [
      ["Servis", totales.servis],
      ["Ventas", totales.ventas],
    ],
    ["Total", totales.entradas],
  );
  seccion(
    pdf,
    "Se gastó",
    [
      ["Gastos del taller", totales.gastos],
      ["Pagos a empleados", totales.pagos],
    ],
    ["Total", totales.salidas],
  );
  seccion(pdf, "Resultado", [], ["Quedó", totales.resultado]);
  pdf.espacio(8);
  for (const aviso of avisosDeCaja(cierre)) pdf.texto(aviso);
  pie(pdf);
  return { bytes: await pdf.bytes(), nombre: nombreArchivo("cierre-taller", periodo) };
}

const COLUMNAS: Columna[] = [
  { ancho: 0.31 },
  { ancho: 0.09, derecha: true },
  { ancho: 0.2, derecha: true },
  { ancho: 0.2, derecha: true },
  { ancho: 0.2, derecha: true },
];

export async function pdfEmpleados(periodo: Periodo): Promise<Pdf> {
  const empleados = await cierreEmpleados(periodo);
  const pdf = await documento("Cierre por empleado", periodo.titulo);
  if (periodo.enCurso) pdf.texto(avisoEnCurso());
  pdf.espacio(8);
  pdf.fila(["Empleado", "Servis", "Facturado", "Pagado", "Diferencia"], COLUMNAS, true);
  pdf.linea();
  for (const empleado of empleados) {
    pdf.fila(
      [
        empleado.nombre,
        String(empleado.servis),
        formatearPesos(empleado.facturado),
        formatearPesos(empleado.pagado),
        formatearPesos(empleado.diferencia),
      ],
      COLUMNAS,
    );
  }
  pie(pdf);
  return { bytes: await pdf.bytes(), nombre: nombreArchivo("cierre-empleados", periodo) };
}

function avisoEnCurso(): string {
  return `Período sin terminar: datos hasta el ${formatearDia(hoyEnArgentina())}.`;
}
