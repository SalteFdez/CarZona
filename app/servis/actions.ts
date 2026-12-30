"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { EstadoCobro } from "../../components/cobro-servis";
import { esUuid } from "../../lib/busqueda";
import { registrarConsentimientoWhatsapp } from "../../lib/consentimiento";
import { esMedio } from "../../lib/medios";
import { cobrarYEntregar } from "../../lib/pagos";
import { validarItems } from "../../lib/presupuesto-formulario";
import { ServisRechazadoError, ingresarServis, obtenerServis } from "../../lib/servis";
import { validarIngreso, type EstadoIngreso } from "../../lib/servis-formulario";
import {
  agregarItem,
  marcarItem,
  quitarItem,
  reabrirServis,
  terminarServis,
  type EstadoItem,
} from "../../lib/servis-trabajo";
import { exigirEmpleado } from "../../lib/sesion";

export async function ingresarDesdeFormulario(
  _previo: EstadoIngreso,
  formData: FormData,
): Promise<EstadoIngreso> {
  const sesion = await exigirEmpleado();
  const texto = (campo: string) => String(formData.get(campo) ?? "");
  const valores = {
    presupuesto: texto("presupuesto"),
    mecanico: texto("mecanico"),
    listo: texto("listo"),
  };
  const { errores, listo } = validarIngreso(valores);
  if (Object.keys(errores).length > 0) return { error: null, errores, valores };

  const clienteId = texto("cliente_id");
  const vehiculoId = texto("vehiculo_id");
  const ids = [clienteId, vehiculoId, valores.mecanico];
  if (valores.presupuesto !== "") ids.push(valores.presupuesto);
  if (!ids.every(esUuid)) {
    return {
      error: "No pudimos leer los datos. Volvé a buscar el vehículo.",
      errores,
      valores,
    };
  }

  let id: string;
  try {
    id = await ingresarServis({
      clienteId,
      vehiculoId,
      presupuestoId: valores.presupuesto || null,
      mecanicoId: valores.mecanico,
      listoEstimado: listo!,
      creadoPor: sesion.empleadoId,
    });
  } catch (error) {
    if (error instanceof ServisRechazadoError) {
      return { error: error.message, errores, valores };
    }
    throw error;
  }
  redirect(`/servis/${id}`);
}

const DATOS_INVALIDOS = "No pudimos leer los datos. Actualizá la página.";

// Botones de la ficha: hecho, pendiente, quitar, terminar y reabrir. Devuelve el aviso si se rechaza.
export async function cambiarServis(
  _previo: string | null,
  formData: FormData,
): Promise<string | null> {
  await exigirEmpleado();
  const servisId = formData.get("servis_id");
  const itemId = formData.get("item_id");
  const accion = formData.get("accion");
  if (!esUuid(servisId)) return DATOS_INVALIDOS;

  try {
    if (accion === "terminar") await terminarServis(servisId);
    else if (accion === "reabrir") await reabrirServis(servisId);
    else if (!esUuid(itemId)) return DATOS_INVALIDOS;
    else if (accion === "hecho") await marcarItem(servisId, itemId, true);
    else if (accion === "pendiente") await marcarItem(servisId, itemId, false);
    else if (accion === "quitar") await quitarItem(servisId, itemId);
    else return DATOS_INVALIDOS;
  } catch (error) {
    if (error instanceof ServisRechazadoError) return error.message;
    throw error;
  }
  revalidatePath(`/servis/${servisId}`);
  return null;
}

export async function agregarItemDesdeFormulario(
  _previo: EstadoItem,
  formData: FormData,
): Promise<EstadoItem> {
  await exigirEmpleado();
  const texto = (campo: string) => String(formData.get(campo) ?? "");
  const valores = {
    tipo: texto("tipo"),
    descripcion: texto("descripcion"),
    cantidad: texto("cantidad"),
    precio: texto("precio"),
  };
  const servisId = formData.get("servis_id");
  const { tipo } = valores;
  if (!esUuid(servisId) || (tipo !== "mantenimiento" && tipo !== "filtro")) {
    return { error: DATOS_INVALIDOS, errores: {}, valores };
  }
  const { items, erroresItems } = validarItems([{ clave: "nuevo", ...valores }]);
  if (erroresItems.nuevo) {
    return { error: null, errores: erroresItems.nuevo, valores };
  }

  try {
    await agregarItem(servisId, tipo, items[0]);
  } catch (error) {
    if (error instanceof ServisRechazadoError) {
      return { error: error.message, errores: {}, valores };
    }
    throw error;
  }
  revalidatePath(`/servis/${servisId}`);
  return {
    error: null,
    errores: {},
    valores: { tipo, descripcion: "", cantidad: "1", precio: "" },
  };
}

export async function cobrarDesdeFormulario(
  _previo: EstadoCobro,
  formData: FormData,
): Promise<EstadoCobro> {
  const sesion = await exigirEmpleado();
  const servisId = formData.get("servis_id");
  const total = String(formData.get("total") ?? "");
  const medio = formData.get("medio");
  if (!esMedio(medio)) return { error: "Elegí el medio de pago.", medio: "" };
  if (!esUuid(servisId) || !/^\d+\.\d{2}$/.test(total)) {
    return { error: DATOS_INVALIDOS, medio };
  }

  try {
    await cobrarYEntregar({
      servisId,
      total,
      medio,
      cobradoPor: sesion.empleadoId,
    });
  } catch (error) {
    if (error instanceof ServisRechazadoError) {
      return { error: error.message, medio };
    }
    throw error;
  }
  revalidatePath(`/servis/${servisId}`);
  return { error: null, medio: "" };
}

export async function registrarConsentimiento(formData: FormData): Promise<void> {
  await exigirEmpleado();
  const servis = await obtenerServis(formData.get("servis_id"));
  if (!servis) return;
  await registrarConsentimientoWhatsapp(servis.clienteId);
  revalidatePath(`/servis/${servis.id}`);
}
