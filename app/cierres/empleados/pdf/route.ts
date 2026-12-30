import { pdfEmpleados } from "../../../../lib/cierres-pdf";
import { respuestaPdf } from "../../../../lib/pdf";
import { leerPeriodo } from "../../../../lib/periodos";
import { exigirAdmin } from "../../../../lib/sesion";

export async function GET(request: Request): Promise<Response> {
  await exigirAdmin();
  const parametros = new URL(request.url).searchParams;
  const periodo = leerPeriodo(parametros.get("tipo"), parametros.get("dia"));
  if (!periodo) return new Response("Ese período no es válido.", { status: 400 });
  const pdf = await pdfEmpleados(periodo);
  return respuestaPdf(pdf.bytes, pdf.nombre);
}
