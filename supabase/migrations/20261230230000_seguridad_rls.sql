-- Cierra el acceso público: la clave pública no lee, escribe ni ejecuta el alta.
-- Solo el servidor (service_role) opera sobre estas tablas y función.

alter table clientes enable row level security;
alter table vehiculos enable row level security;
alter table clientes_vehiculos enable row level security;

revoke all on clientes, vehiculos, clientes_vehiculos from anon, authenticated;

revoke execute on function registrar_cliente_y_vehiculo(text, text, text, text, text, boolean)
  from public, anon, authenticated;
grant execute on function registrar_cliente_y_vehiculo(text, text, text, text, text, boolean)
  to service_role;
