-- Consentimiento propio para avisos por WhatsApp, separado del de guardar los datos.
alter table clientes add column consentimiento_whatsapp_at timestamptz;

-- Cambia la firma: se borra la anterior para que no queden dos funciones vivas.
drop function registrar_cliente_y_vehiculo(text, text, text, text, text, boolean);

create function registrar_cliente_y_vehiculo(
  p_nombre text,
  p_telefono text,
  p_patente text,
  p_marca text,
  p_modelo text,
  p_consentimiento boolean,
  p_consentimiento_whatsapp boolean default false
) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  v_cliente clientes;
  v_vehiculo vehiculos;
begin
  insert into clientes (nombre, telefono, consentimiento_at, consentimiento_whatsapp_at)
    values (
      p_nombre,
      p_telefono,
      case when p_consentimiento then now() end,
      case when p_consentimiento_whatsapp then now() end
    )
    returning * into v_cliente;

  insert into vehiculos (patente, marca, modelo)
    values (p_patente, p_marca, p_modelo)
    returning * into v_vehiculo;

  insert into clientes_vehiculos (cliente_id, vehiculo_id)
    values (v_cliente.id, v_vehiculo.id);

  return jsonb_build_object(
    'cliente', jsonb_build_object('id', v_cliente.id, 'nombre', v_cliente.nombre),
    'vehiculo', jsonb_build_object('id', v_vehiculo.id, 'patente', v_vehiculo.patente)
  );
end;
$$;

revoke execute on function registrar_cliente_y_vehiculo(text, text, text, text, text, boolean, boolean)
  from public, anon, authenticated;
grant execute on function registrar_cliente_y_vehiculo(text, text, text, text, text, boolean, boolean)
  to service_role;
