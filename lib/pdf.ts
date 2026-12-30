import {
  PDFDocument,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "pdf-lib";

const ANCHO = 595.28; // A4
const ALTO = 841.89;
const MARGEN = 48;

export type Columna = { ancho: number; derecha?: boolean };

// Documento A4 simple: escribe de arriba hacia abajo, corta renglones largos y agrega páginas solo.
export class DocumentoPdf {
  private pagina!: PDFPage;
  private y = 0;

  private constructor(
    private readonly pdf: PDFDocument,
    private readonly normal: PDFFont,
    private readonly negrita: PDFFont,
  ) {
    this.nuevaPagina();
  }

  static async crear(titulo: string): Promise<DocumentoPdf> {
    const pdf = await PDFDocument.create();
    pdf.setTitle(titulo);
    pdf.setLanguage("es-AR");
    return new DocumentoPdf(
      pdf,
      await pdf.embedFont(StandardFonts.Helvetica),
      await pdf.embedFont(StandardFonts.HelveticaBold),
    );
  }

  titulo(texto: string): void {
    this.escribir([texto], [{ ancho: 1 }], 18, true);
    this.espacio(4);
  }

  subtitulo(texto: string): void {
    this.espacio(10);
    this.escribir([texto], [{ ancho: 1 }], 13, true);
  }

  texto(texto: string, negrita = false): void {
    this.escribir([texto], [{ ancho: 1 }], 10.5, negrita);
  }

  // El ancho de cada columna es una fracción del renglón; entre todas suman 1.
  fila(celdas: string[], columnas: Columna[], negrita = false): void {
    this.escribir(celdas, columnas, 10, negrita);
  }

  linea(): void {
    this.asegurar(12);
    this.y -= 4;
    this.pagina.drawLine({
      start: { x: MARGEN, y: this.y },
      end: { x: ANCHO - MARGEN, y: this.y },
      thickness: 0.7,
      color: rgb(0.6, 0.6, 0.6),
    });
    this.y -= 4;
  }

  espacio(alto: number): void {
    this.y -= alto;
  }

  async bytes(): Promise<Uint8Array<ArrayBuffer>> {
    return new Uint8Array(await this.pdf.save());
  }

  private nuevaPagina(): void {
    this.pagina = this.pdf.addPage([ANCHO, ALTO]);
    this.y = ALTO - MARGEN;
  }

  private asegurar(alto: number): void {
    if (this.y - alto < MARGEN) this.nuevaPagina();
  }

  private escribir(
    celdas: string[],
    columnas: Columna[],
    tamano: number,
    enNegrita: boolean,
  ): void {
    const fuente = enNegrita ? this.negrita : this.normal;
    const util = ANCHO - MARGEN * 2;
    const separacion = columnas.length > 1 ? 8 : 0;
    const renglones = celdas.map((celda, i) =>
      cortar(
        imprimible(celda, fuente),
        fuente,
        tamano,
        columnas[i].ancho * util - separacion,
      ),
    );
    const alto = tamano * 1.4;
    for (let n = 0; n < Math.max(...renglones.map((r) => r.length)); n++) {
      this.asegurar(alto);
      this.y -= alto;
      let x = MARGEN;
      columnas.forEach((columna, i) => {
        const texto = renglones[i]?.[n] ?? "";
        const ancho = columna.ancho * util;
        const corrimiento = columna.derecha
          ? ancho - fuente.widthOfTextAtSize(texto, tamano)
          : 0;
        this.pagina.drawText(texto, {
          x: x + corrimiento,
          y: this.y,
          size: tamano,
          font: fuente,
        });
        x += ancho;
      });
    }
  }
}

// Las fuentes estándar no tienen todos los caracteres (por ejemplo, emojis): se reemplazan por "?".
function imprimible(texto: string, fuente: PDFFont): string {
  return [...texto.normalize("NFC").replace(/\s/g, " ")]
    .map((caracter) => {
      try {
        fuente.encodeText(caracter);
        return caracter;
      } catch {
        return "?";
      }
    })
    .join("");
}

function cortar(
  texto: string,
  fuente: PDFFont,
  tamano: number,
  ancho: number,
): string[] {
  const entra = (parte: string) => fuente.widthOfTextAtSize(parte, tamano) <= ancho;
  const renglones: string[] = [];
  let actual = "";
  for (let palabra of texto.split(" ")) {
    const junto = actual === "" ? palabra : `${actual} ${palabra}`;
    if (entra(junto)) {
      actual = junto;
      continue;
    }
    if (actual !== "") renglones.push(actual);
    // Una palabra más larga que la columna se parte.
    while (!entra(palabra) && palabra.length > 1) {
      let largo = palabra.length - 1;
      while (largo > 1 && !entra(palabra.slice(0, largo))) largo--;
      renglones.push(palabra.slice(0, largo));
      palabra = palabra.slice(largo);
    }
    actual = palabra;
  }
  renglones.push(actual);
  return renglones;
}

export function respuestaPdf(
  bytes: Uint8Array<ArrayBuffer>,
  nombre: string,
): Response {
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
