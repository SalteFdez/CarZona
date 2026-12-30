-- Presupuestos de servis. Los ítems se copian al servis en la historia #4.
create table presupuestos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id),
  vehiculo_id uuid not null references vehiculos (id),
  creado_por uuid references empleados (id) on delete set null,
  created_at timestamptz not null default now()
);

create index presupuestos_created_at_idx on presupuestos (created_at desc);
create index presupuestos_cliente_id_idx on presupuestos (cliente_id);
create index presupuestos_vehiculo_id_idx on presupuestos (vehiculo_id);
create index presupuestos_creado_por_idx on presupuestos (creado_por);

create table presupuesto_items (
  id uuid primary key default gen_random_uuid(),
  presupuesto_id uuid not null references presupuestos (id) on delete cascade,
  descripcion text not null check (btrim(descripcion) <> ''),
  cantidad numeric(10, 2) not null check (cantidad > 0),
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  orden integer not null,
  subtotal numeric generated always as (round(cantidad * precio_unitario, 2)) stored,
  unique (presupuesto_id, orden)
);

-- security_invoker: la vista respeta los permisos de quien consulta.
create view presupuestos_resumen with (security_invoker = true) as
select
  p.id,
  p.created_at,
  p.cliente_id,
  p.vehiculo_id,
  c.nombre as cliente_nombre,
  c.telefono as cliente_telefono,
  v.patente,
  v.marca,
  v.modelo,
  coalesce(t.total, 0) as total
from presupuestos p
join clientes c on c.id = p.cliente_id
join vehiculos v on v.id = p.vehiculo_id
left join (
  select presupuesto_id, sum(subtotal) as total
  from presupuesto_items
  group by presupuesto_id
) t on t.presupuesto_id = p.id;

-- Guarda el presupuesto con todos sus ítems, o nada.
-- CZ001: el vehículo no está vinculado al cliente. CZ002: no hay ítems.
create function crear_presupuesto(
  p_cliente_id uuid,
  p_vehiculo_id uuid,
  p_creado_por uuid,
  p_items jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  if not exists (
    select 1 from clientes_vehiculos
    where cliente_id = p_cliente_id and vehiculo_id = p_vehiculo_id
  ) then
    raise exception 'El vehículo no pertenece al cliente' using errcode = 'CZ001';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El presupuesto no tiene ítems' using errcode = 'CZ002';
  end if;

  insert into presupuestos (cliente_id, vehiculo_id, creado_por)
    values (p_cliente_id, p_vehiculo_id, p_creado_por)
    returning id into v_id;

  insert into presupuesto_items (presupuesto_id, descripcion, cantidad, precio_unitario, orden)
  select
    v_id,
    btrim(item ->> 'descripcion'),
    (item ->> 'cantidad')::numeric,
    (item ->> 'precio_unitario')::numeric,
    posicion
  from jsonb_array_elements(p_items) with ordinality as i (item, posicion);

  return v_id;
end;
$$;

-- Busca por patente o por nombre del cliente, sin distinguir mayúsculas ni acentos.
-- Devuelve una fila por cada par cliente-vehículo vinculado.
create function buscar_vehiculos(p_texto text)
returns table (
  cliente_id uuid,
  cliente_nombre text,
  cliente_telefono text,
  vehiculo_id uuid,
  patente text,
  marca text,
  modelo text
)
language sql
stable
set search_path = public
as $$
  with busqueda as (
    select
      translate(lower(btrim(p_texto)), 'áéíóúüñ', 'aeiouun') as nombre,
      regexp_replace(upper(p_texto), '[\s-]', '', 'g') as patente
  )
  select c.id, c.nombre, c.telefono, v.id, v.patente, v.marca, v.modelo
  from busqueda b
  cross join clientes_vehiculos cv
  join clientes c on c.id = cv.cliente_id
  join vehiculos v on v.id = cv.vehiculo_id
  where (b.nombre <> '' and strpos(translate(lower(c.nombre), 'áéíóúüñ', 'aeiouun'), b.nombre) > 0)
     or (b.patente <> '' and strpos(v.patente, b.patente) > 0)
  order by c.nombre, v.patente
  limit 20;
$$;

alter table presupuestos enable row level security;
alter table presupuesto_items enable row level security;

revoke all on presupuestos, presupuesto_items, presupuestos_resumen from public, anon, authenticated;
grant select, insert, update, delete on presupuestos, presupuesto_items to service_role;
grant select on presupuestos_resumen to service_role;

revoke execute on function crear_presupuesto(uuid, uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function buscar_vehiculos(text) from public, anon, authenticated;
grant execute on function crear_presupuesto(uuid, uuid, uuid, jsonb) to service_role;
grant execute on function buscar_vehiculos(text) to service_role;
