# Historias: seguimiento

Detalle y avance de las historias de [BACKLOG.md](BACKLOG.md).

**Cómo se actualiza:** cada historia se agrega acá al refinarla con `/story`. Durante `/pair` se tilda cada criterio cuando su test pasa. Al terminarla, se cambia su estado, se anota la fecha y se agrega la siguiente.

**Estados:** Por aprobar → Aprobada → En curso → Terminada

## Avance

| # | Historia | Estado | Terminada |
|---|----------|--------|-----------|
| 1 | Registrar cliente y vehículo con consentimiento | Terminada | 2026-12-30 |
| 2 | Armar el presupuesto de un servis | Terminada | 2026-12-30 |
| 3 | Dar acceso a cada empleado | Terminada | 2026-12-30 |
| 4 | Ingresar un vehículo a servis | Terminada | 2026-12-30 |
| 5 | Seguir los servis en curso | Terminada | 2026-12-30 |
| 6 | Avisar por WhatsApp | Terminada | 2026-12-30 |
| 7 | Cobrar y entregar | Terminada | 2026-12-30 |
| 8 | Vender productos sueltos | Terminada | 2026-12-30 |
| 9 | Consultar el expediente de un cliente | Terminada | 2026-12-30 |
| 10 | Generar comprobantes | Terminada | 2026-12-30 |
| 11 | Registrar gastos y pagos a empleados | Terminada | 2026-12-30 |
| 12 | Cerrar la caja del día | Terminada | 2026-12-30 |
| 13 | Ver los cierres del taller | Terminada | 2026-12-30 |
| 14 | Ver los cierres de cada empleado | Terminada | 2026-12-30 |
| 15 | Descargar los cierres en PDF | Terminada | 2026-12-30 |
| 16 | Instalar CarZona como app | Terminada | 2026-12-31 |

---

## #1 Registrar cliente y vehículo con consentimiento

Como empleado, quiero registrar a un cliente y su vehículo con su consentimiento, para tener sus datos desde que llega.

### Criterios de aceptación

- [x] Dado que llega un cliente nuevo, cuando cargo sus datos y los de su vehículo, marco que dio su consentimiento y guardo, entonces veo la confirmación con el cliente y su vehículo registrados.
- [x] Dado que falta un dato obligatorio o el consentimiento, cuando intento guardar, entonces no se registra nada y veo qué falta.
- [x] Dado que la patente ya está registrada, cuando intento guardar, entonces no se duplica y veo un aviso de que ese vehículo ya existe.

### Decisiones

- **Datos obligatorios:** nombre, teléfono, patente, marca y modelo. Año, kilometraje y DNI quedan afuera.
- **Consentimiento:** casilla que marca el empleado, con la fecha guardada, solo para guardar los datos. No hay firma del cliente. El consentimiento para WhatsApp se define en la #6. Se guarda fecha y hora.
- **Patente:** se normaliza a mayúsculas, sin espacios ni guiones (`AB123CD`), antes de comparar y guardar.
- **Relación:** un cliente puede tener varios vehículos y un vehículo varios clientes. En esta historia la base queda preparada; vincular registros existentes va en otra historia.
- **Base de datos:** Supabase local con el runtime nativo de la CLI, sin Docker.
- **Guardado:** cliente, vehículo y su vínculo en una sola transacción.
- **Acceso:** cerrado al público; solo escribe el servidor. No se publica la app hasta tener el login (#3).
- **Tests:** Vitest y Testing Library.

### Plan

- Crear la base mínima del proyecto con el stack del backlog y tests.
- Guardar clientes y vehículos relacionados, con patente única y fecha del consentimiento.
- Validar los datos en el servidor y guardar cliente y vehículo juntos: o se guardan los dos, o ninguno.
- Hacer una sola pantalla, pensada para celular, con el formulario, los errores y la confirmación.
- Mantener los datos cerrados al acceso público y probar solo con datos ficticios hasta tener el login.

### Fuera de alcance

- Login y roles (#3).
- Buscar, editar o borrar clientes, y ver su expediente (#9).
- Vincular un vehículo existente con otro cliente, o agregarle otro vehículo a un cliente existente.
- Instalación como PWA y modo offline.

### Sugerencias

- Hacer la #3 antes de cargar datos reales: esta historia guarda datos personales y todavía no hay login.

---

## #3 Dar acceso a cada empleado

Como admin, quiero darle acceso a cada empleado, para que trabaje en el sistema sin ver costos ni métricas.

### Criterios de aceptación

- [x] Dado que soy admin, cuando cargo nombre, email, contraseña inicial y rol, entonces esa persona puede ingresar con su propio acceso.
- [x] Dado que soy empleado o no ingresé, cuando intento abrir o ejecutar algo del admin, entonces el sistema no me deja.
- [x] Dado que desactivo a un empleado, cuando intenta seguir usando el sistema, entonces pierde el acceso en el momento, aunque tenga la sesión abierta.

### Decisiones

- **Ingreso:** email y contraseña con Supabase Auth. Sin registro público. La sesión va en cookies que el navegador no puede leer.
- **Permisos:** cada página y cada acción revisa el rol y si está activo en la base, en cada pedido. Los datos siguen cerrados para la clave pública.
- **Baja:** se desactiva, no se borra, para conservar su historial. Un admin no puede desactivarse a sí mismo, así que siempre queda uno.
- **Primer admin:** se crea con `npm run crear-admin`; los demás, desde la pantalla Empleados.

### Fuera de alcance

- Cambiar o recuperar la contraseña desde la app.

---

## #2 Armar el presupuesto de un servis

Como empleado, quiero armar el presupuesto de un servis, para que el cliente sepa cuánto cuesta antes de aceptar.

### Criterios de aceptación

- [x] Dado un vehículo registrado, cuando lo busco por patente o nombre del cliente, cargo ítems y guardo, entonces veo el detalle con cada subtotal y el total exacto.
- [x] Dado un ítem incompleto o inválido, cuando guardo, entonces no se registra nada, veo el error en su campo y conservo lo cargado.
- [x] Dado que no tengo sesión, cuando entro a presupuestos o envío el formulario, entonces se rechaza y no se guarda nada.

### Decisiones

- **Montos:** al estilo argentino (`1.500` es mil quinientos), con hasta 2 decimales. Cada línea se redondea y el total suma las líneas.
- **Ítems:** precio 0 permitido; cantidad mayor a 0.
- **Búsqueda:** ignora acentos y mayúsculas, hasta 20 resultados. La lista muestra los últimos 50 presupuestos.
- **Historial:** un cliente o vehículo con presupuestos no se puede borrar.

### Fuera de alcance

- Editar un presupuesto guardado, vencimiento y PDF.

---

## #4 Ingresar un vehículo a servis

Como empleado, quiero ingresar un vehículo a servis, con o sin presupuesto previo, indicando mecánico y demora estimada, para decirle al cliente cuándo va a estar listo.

### Criterios de aceptación

- [x] Dado un vehículo registrado, cuando lo ingreso con mecánico y fecha y hora estimadas, entonces veo su ficha con cuándo va a estar listo.
- [x] Dado un presupuesto de ese cliente y vehículo, cuando lo elijo al ingresar, entonces sus ítems y precios pasan al servis y no se puede volver a usar.
- [x] Dado un vehículo que ya está en el taller, cuando intento ingresarlo otra vez, entonces no se duplica y veo un aviso.

### Decisiones

- **Demora:** se carga como fecha y hora en que va a estar listo, en hora de Argentina.
- **Mecánico:** cualquier persona con acceso activo, incluido el admin.
- **Ítems copiados:** los que dicen "filtro" entran como filtro; el resto, como mantenimiento.
- **Estados:** en curso, listo para retirar y entregado.

### Fuera de alcance

- Cambiar el mecánico o la hora estimada después de ingresar.

---

## #5 Seguir los servis en curso

Como empleado, quiero ver los servis en curso y registrar el mantenimiento y los filtros cambiados hasta terminarlos, para saber qué falta y qué está listo.

### Criterios de aceptación

- [x] Dado que hay vehículos en el taller, cuando abro Servis en curso, entonces veo cuántos trabajos faltan en cada uno, cuáles están atrasados y cuáles están listos para retirar.
- [x] Dado un servis en curso, cuando agrego un trabajo o un filtro y lo marco como hecho, entonces queda registrado y se actualiza el total.
- [x] Dado un servis con trabajos pendientes o sin trabajos, cuando intento terminarlo, entonces no me deja y veo por qué.

### Decisiones

- **Terminado:** no se modifica más. Si hubo un error, se vuelve a "en curso" mientras no se haya entregado.
- **Precio:** se carga con cada trabajo; el total es la suma.

### Fuera de alcance

- Corregir un trabajo cargado: se quita y se vuelve a agregar.

---

## #8 Vender productos sueltos

Como empleado, quiero vender productos sueltos sin un servis, para cobrar las ventas de mostrador y que entren en la caja.

### Criterios de aceptación

- [x] Dado que un cliente compra en el mostrador, cuando cargo los productos, elijo el medio y cobro, entonces veo la venta con su total exacto y aparece en la lista.
- [x] Dado un ítem o medio de pago inválido, cuando cobro, entonces no se registra nada y veo qué corregir sin perder lo cargado.
- [x] Dado que el formulario se envía dos veces, cuando se procesa, entonces queda una sola venta.

### Decisiones

- **Medios de pago:** efectivo, transferencia o tarjeta.
- **Sin cliente ni stock,** según los supuestos del backlog.

### Fuera de alcance

- Anular una venta mal cargada.

---

## #11 Registrar gastos y pagos a empleados

Como admin, quiero registrar los gastos del taller y los pagos a cada empleado, para conocer mis costos reales.

### Criterios de aceptación

- [x] Dado que soy admin, cuando cargo un gasto o un pago a un empleado, entonces aparece en su mes y suma al total.
- [x] Dado un registro cargado por error, cuando lo anulo, entonces queda visible como anulado y deja de sumar.
- [x] Dado que no soy admin, cuando intento entrar a gastos o enviar una de sus acciones, entonces se rechaza y no cambia nada.

### Decisiones

- **Pagos:** sueldo, jornal o adelanto. Se le puede pagar a alguien que ya no tiene acceso.
- **Fecha:** no puede ser futura, según el día de Argentina.
- **Anulación:** pide confirmación, guarda quién y cuándo, y no se deshace.

---

## #7 Cobrar y entregar

Como empleado, quiero cargar el pago y registrar la entrega, para cerrar el servis.

### Criterios de aceptación

- [x] Dado un servis listo para retirar, cuando elijo el medio de pago y confirmo, entonces queda cobrado por su total y entregado.
- [x] Dado un servis sin terminar o ya cobrado, cuando intento cobrarlo, entonces no se registra nada y veo por qué.
- [x] Dado que el total cambió mientras cobraba, cuando confirmo, entonces no se cobra y se me pide revisarlo.

### Decisiones

- **Un solo paso:** se cobra el total al retirar, con un único medio de pago, sin señas ni saldo.
- **Después de entregado** no se modifica ni se reabre.

### Fuera de alcance

- Anular un cobro y dividirlo entre varios medios.

---

## #9 Consultar el expediente de un cliente

Como empleado, quiero consultar el expediente de un cliente con sus vehículos y servis, para saber qué se le hizo a cada uno.

### Criterios de aceptación

- [x] Dado un cliente registrado, cuando lo busco por nombre o patente, entonces veo sus datos y todos sus vehículos.
- [x] Dado un vehículo con servis, cuando abro el expediente, entonces veo cada servis con fecha, estado, mecánico, trabajos y total.
- [x] Dado un vehículo con más de un cliente, cuando abro el expediente de uno, entonces no veo los servis que trajo la otra persona.

### Fuera de alcance

- Editar o borrar clientes, y agregarle otro vehículo a un cliente existente.

---

## #10 Generar comprobantes

Como admin, quiero generar el comprobante X en PDF o marcar que el servis o la venta requiere factura de ARCA, para darle a cada cliente lo que corresponde.

### Criterios de aceptación

- [x] Dado un servis entregado o una venta, cuando genero el comprobante X, entonces queda numerado y puedo abrir su PDF.
- [x] Dado un servis entregado o una venta, cuando marco que requiere factura de ARCA, entonces queda marcado y lo encuentro en Comprobantes.
- [x] Dado que no soy admin, cuando intento generar o abrir un comprobante, entonces el sistema no me deja.

### Decisiones

- **Numeración:** corrida, sin huecos ni repetidos. Un comprobante por operación.
- **Comprobante X:** dice "Documento no válido como factura".
- **ARCA:** solo es una marca; la factura se emite por fuera. La marca se puede cambiar por una X, pero una X emitida no se cambia.

### Fuera de alcance

- Emitir la factura en ARCA y anotar que ya se hizo.

---

## #6 Avisar por WhatsApp

Como empleado, quiero avisarle al cliente por WhatsApp con un mensaje ya escrito, para que venga a retirar la unidad.

### Criterios de aceptación

- [x] Dado un servis listo y un cliente que aceptó recibir avisos, cuando abro el servis, entonces veo el mensaje con nombre, vehículo, patente y total, y un botón que abre su chat.
- [x] Dado un cliente que no lo aceptó, cuando abro el servis, entonces no hay enlace y puedo registrar su consentimiento ahí mismo.
- [x] Dado un teléfono que no se entiende con seguridad, cuando quiero avisar, entonces veo una advertencia en vez de abrir un chat equivocado.

### Decisiones

- **Envío:** lo manda el empleado a mano desde su WhatsApp; no hay envío automático.
- **Consentimiento:** opcional y separado del de guardar los datos, con fecha y hora.
- **Teléfono:** se convierte solo al formato internacional, con o sin 0, 15 o +54.

### Fuera de alcance

- Retirar el consentimiento y corregir el teléfono desde la app.

---

## #12 Cerrar la caja del día

Como admin, quiero hacer el cierre de caja diario, para controlar lo que entró y salió.

### Criterios de aceptación

- [x] Dado un día con movimientos, cuando abro Caja, entonces veo lo que entró y salió por medio de pago, sin lo anulado.
- [x] Dado el efectivo inicial y el contado, cuando cierro la caja, entonces se guardan los totales, el efectivo esperado y la diferencia.
- [x] Dado un día cerrado, cuando cambia un movimiento, entonces veo un aviso y puedo volver a cerrarlo.

### Decisiones

- **Efectivo esperado:** inicial + entradas en efectivo - salidas en efectivo. El inicial sugerido es lo contado en el último cierre anterior.
- **Un cierre por día:** volver a cerrar reemplaza al anterior, sin historial. No se cierran días futuros.
- **No bloquea:** se puede seguir cobrando después del cierre; el sistema avisa.
- **Pendientes:** se listan los días anteriores a hoy sin cerrar o que cambiaron.

---

## #13 Ver los cierres del taller

Como admin, quiero ver los cierres semanal, mensual y anual del taller, para saber cuánto entró, cuánto se gastó y cuánto quedó.

### Criterios de aceptación

- [x] Dado un período (semana, mes o año), cuando lo abro, entonces veo lo que entró por servis y ventas, lo que se gastó y lo que quedó.
- [x] Dado un período, cuando toco anterior o siguiente, entonces paso al período vecino sin llegar a fechas futuras.
- [x] Dado que hay días sin cierre de caja o que cambiaron después, cuando veo el período, entonces me avisa cuántos son.

### Decisiones

- **Origen:** se calcula de los movimientos, no de los cierres guardados, así que incluye los días sin cerrar.
- **Semana:** de lunes a domingo.

---

## #14 Ver los cierres de cada empleado

Como admin, quiero ver los cierres semanal, mensual y anual de cada empleado, para comparar lo que cuesta con lo que facturan sus servis.

### Criterios de aceptación

- [x] Dado un período, cuando abro los cierres por empleado, entonces veo de cada uno lo que facturaron sus servis, lo que se le pagó y la diferencia.
- [x] Dado un empleado sin acceso, cuando tuvo movimientos en el período, entonces también aparece.
- [x] Dado un pago anulado, cuando veo el período, entonces no suma.

### Decisiones

- **Facturado:** los servis donde es el mecánico, por fecha de cobro. Las ventas de mostrador no cuentan.

---

## #15 Descargar los cierres en PDF

Como admin, quiero descargar los cierres y las métricas en PDF, para guardarlos o pasárselos al contador.

### Criterios de aceptación

- [x] Dado un día cerrado, cuando descargo su PDF, entonces tiene los totales guardados, el efectivo esperado, el contado y la diferencia.
- [x] Dado un período del taller o por empleado, cuando descargo su PDF, entonces tiene los mismos números que la pantalla.
- [x] Dado que no soy admin, cuando intento abrir un PDF, entonces el sistema no me deja.

### Decisiones

- **Métricas:** son los cierres del taller y por empleado; no hay otra pantalla de métricas.
- **Avisos:** el PDF dice si el período no terminó o si algo cambió después del cierre.

---

## #16 Instalar CarZona como app

Como empleado, quiero instalar CarZona en el celular, para abrirlo desde la pantalla de inicio como una app más.

### Criterios de aceptación

- [x] Dado que abro CarZona en un navegador compatible, cuando elijo instalarla, entonces tiene su nombre e ícono y se abre a pantalla completa.
- [x] Dado que no hay internet, cuando abro una página, entonces veo un aviso de "Sin conexión" y puedo reintentar.
- [x] Dado que uso la app, cuando salgo de mi cuenta, entonces no quedan páginas ni datos de clientes guardados por la app en el celular.

### Decisiones

- **Sin modo offline:** hace falta internet para ver y guardar datos. Así no quedan datos personales en el teléfono ni se cobra dos veces al volver la señal.
- **Instalación:** desde el menú del navegador, sin un botón propio. Requiere que el sitio esté publicado con HTTPS.

### Fuera de alcance

- Trabajar sin conexión y notificaciones push.
