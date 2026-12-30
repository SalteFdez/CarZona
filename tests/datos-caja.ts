import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
export const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

type Resultado<T> = { data: T; error: { message: string } | null };
async function ok<T>(consulta: PromiseLike<Resultado<T>>): Promise<NonNullable<T>> {
  const { data, error } = await consulta;
  if (error) throw error;
  return data as NonNullable<T>;
}

// Movimientos de prueba en fechas viejas. Cada archivo usa su número (teléfono, patentes, empleados) y sus días.
export function sembrador(numero: string, desde: string, hasta: string) {
  const telefono = `119900${numero}0`;
  const prefijo = `ZZ${numero}`;
  const nombre = (n: string) => `Caja ${numero} ${n}`;
  let patentes = 0;

  async function limpiar() {
    const empleados = (await ok(servidor.from("empleados").select("id").like("nombre", nombre("%")))).map((e) => e.id);
    const clientes = (await ok(servidor.from("clientes").select("id").eq("telefono", telefono))).map((c) => c.id);
    const servis = (await ok(servidor.from("servis").select("id").in("cliente_id", clientes))).map((s) => s.id);
    for (const { error } of [
      await servidor.from("cierres_caja").delete().gte("dia", desde).lte("dia", hasta).in("cerrado_por", empleados),
      await servidor.from("pagos").delete().in("servis_id", servis),
      await servidor.from("servis").delete().in("id", servis),
      await servidor.from("clientes").delete().in("id", clientes),
      await servidor.from("vehiculos").delete().like("patente", `${prefijo}%`),
      await servidor.from("ventas").delete().in("vendido_por", empleados),
      await servidor.from("gastos").delete().in("cargado_por", empleados),
      await servidor.from("pagos_empleados").delete().in("empleado_id", empleados),
      await servidor.from("empleados").delete().in("id", empleados),
    ]) if (error) throw error;
  }

  return {
    limpiar,
    nombre,
    async empleado(n: string, activo = true): Promise<string> {
      return (await ok(servidor.from("empleados").insert({ nombre: nombre(n), rol: "empleado", activo }).select("id").single())).id;
    },
    async servis(mecanico: string, cobradoAt: string, monto: number, medio = "efectivo") {
      const patente = `${prefijo}${String.fromCharCode(65 + patentes++)}`;
      const alta = await ok(servidor.rpc("registrar_cliente_y_vehiculo", {
        p_nombre: "Caja Prueba", p_telefono: telefono, p_patente: patente, p_marca: "Fiat", p_modelo: "Uno", p_consentimiento: true,
      }));
      const id = await ok(servidor.rpc("ingresar_servis", {
        p_cliente_id: alta.cliente.id, p_vehiculo_id: alta.vehiculo.id, p_presupuesto_id: null,
        p_mecanico_id: mecanico, p_listo_estimado_at: "2099-01-01T12:00:00Z", p_creado_por: null,
      }));
      await ok(servidor.from("servis").update({ estado: "entregado", entregado_at: cobradoAt }).eq("id", id));
      await ok(servidor.from("pagos").insert({ servis_id: id, monto, medio, created_at: cobradoAt }));
    },
    async venta(vendedor: string, creadaAt: string, precio: number, medio = "efectivo") {
      const venta = await ok(servidor.from("ventas").insert({ clave: randomUUID(), vendido_por: vendedor, medio, created_at: creadaAt }).select("id").single());
      await ok(servidor.from("venta_items").insert({ venta_id: venta.id, descripcion: "Producto", cantidad: 1, precio_unitario: precio, orden: 1 }));
    },
    async gasto(cargadoPor: string, fecha: string, monto: number, medio = "efectivo", anulado = false): Promise<string> {
      return (await ok(servidor.from("gastos").insert({
        clave: randomUUID(), fecha, concepto: "Prueba", monto, medio, cargado_por: cargadoPor,
        anulado_at: anulado ? new Date().toISOString() : null,
      }).select("id").single())).id;
    },
    async pago(empleado: string, fecha: string, monto: number, medio = "efectivo", anulado = false) {
      await ok(servidor.from("pagos_empleados").insert({
        clave: randomUUID(), empleado_id: empleado, tipo: "jornal", fecha, monto, medio,
        anulado_at: anulado ? new Date().toISOString() : null,
      }));
    },
  };
}
