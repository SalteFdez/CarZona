create table clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text not null,
  consentimiento_at timestamptz,
  created_at timestamptz not null default now()
);

create table vehiculos (
  id uuid primary key default gen_random_uuid(),
  patente text not null unique,
  marca text not null,
  modelo text not null,
  created_at timestamptz not null default now()
);

create table clientes_vehiculos (
  cliente_id uuid not null references clientes (id) on delete cascade,
  vehiculo_id uuid not null references vehiculos (id) on delete cascade,
  primary key (cliente_id, vehiculo_id)
);

-- Una función de Postgres corre en una sola transacción: o se guardan los tres registros, o ninguno.
create or replace function registrar_cliente_y_vehiculo(
  p_nombre text,
  p_telefono text,
  p_patente text,
  p_marca text,
  p_modelo text,
  p_consentimiento boolean
) returns jsonb
language plpgsql
as $$
declare
  v_cliente clientes;
  v_vehiculo vehiculos;
begin
  insert into clientes (nombre, telefono, consentimiento_at)
    values (p_nombre, p_telefono, case when p_consentimiento then now() end)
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
