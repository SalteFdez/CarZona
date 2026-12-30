# Historias: seguimiento

Detalle y avance de las historias de [BACKLOG.md](BACKLOG.md).

**Cómo se actualiza:** cada historia se agrega acá al refinarla con `/story`. Durante `/pair` se tilda cada criterio cuando su test pasa. Al terminarla, se cambia su estado, se anota la fecha y se agrega la siguiente.

**Estados:** Por aprobar → Aprobada → En curso → Terminada

## Avance

| # | Historia | Estado | Terminada |
|---|----------|--------|-----------|
| 1 | Registrar cliente y vehículo con consentimiento | Terminada | 2026-12-30 |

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
