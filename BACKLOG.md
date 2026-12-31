# Backlog: sistema de gestión para taller mecánico

## Contexto

Sistema de gestión de servis (mantenimiento y cambio de filtros) y venta de productos para un taller mecánico. Es la demo inicial para negociar con el cliente, con datos reales y uso desde el primer día.

**Stack:** Next.js + TypeScript + Supabase + Vercel, como PWA.

**Decisiones caras:** dos roles (empleado y admin).

## Historias

1. Como empleado, quiero registrar a un cliente y su vehículo con su consentimiento, para tener sus datos desde que llega.
2. Como empleado, quiero armar el presupuesto de un servis, para que el cliente sepa cuánto cuesta antes de aceptar. Requiere: #1
3. Como admin, quiero darle acceso a cada empleado, para que trabaje en el sistema sin ver costos ni métricas.
4. Como empleado, quiero ingresar un vehículo a servis, con o sin presupuesto previo, indicando mecánico y demora estimada, para decirle al cliente cuándo va a estar listo. Requiere: #1, #3
5. Como empleado, quiero ver los servis en curso y registrar el mantenimiento y los filtros cambiados hasta terminarlos, para saber qué falta y qué está listo. Requiere: #4
6. Como empleado, quiero avisarle al cliente por WhatsApp con un mensaje ya escrito, para que venga a retirar la unidad. Requiere: #5
7. Como empleado, quiero cargar el pago y registrar la entrega, para cerrar el servis. Requiere: #5
8. Como empleado, quiero vender productos sueltos sin un servis, para cobrar las ventas de mostrador y que entren en la caja.
9. Como empleado, quiero consultar el expediente de un cliente con sus vehículos y servis, para saber qué se le hizo a cada uno. Requiere: #5
10. Como admin, quiero generar el comprobante X en PDF o marcar que el servis o la venta requiere factura de ARCA, para darle a cada cliente lo que corresponde. Requiere: #7, #8
11. Como admin, quiero registrar los gastos del taller y los pagos a cada empleado, para conocer mis costos reales. Requiere: #3
12. Como admin, quiero hacer el cierre de caja diario, para controlar lo que entró y salió. Requiere: #7, #8, #11
13. Como admin, quiero ver los cierres semanal, mensual y anual del taller, para saber cuánto entró, cuánto se gastó y cuánto quedó. Requiere: #12
14. Como admin, quiero ver los cierres semanal, mensual y anual de cada empleado, para comparar lo que cuesta con lo que facturan sus servis. Requiere: #7, #11
15. Como admin, quiero descargar los cierres y las métricas en PDF, para guardarlos o pasárselos al contador. Requiere: #13, #14
16. Como empleado, quiero instalar CarZona en el celular, para abrirlo desde la pantalla de inicio como una app más. Requiere: #3

## Supuestos a confirmar con el cliente

- El gasto de cada empleado se calcula con los pagos que registra el admin (sueldo, jornal, adelantos).
- El total se paga al retirar el vehículo, sin señas ni saldo pendiente.
- El cierre de caja diario lo hace el admin.
- La venta de productos sueltos no exige registrar al cliente.
- La venta de productos sueltos no incluye control de stock.
