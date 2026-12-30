create table servis (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes (id),
  vehiculo_id uuid not null references vehiculos (id),
  presupuesto_id uuid unique references presupuestos (id),
  mecanico_id uuid not null references empleados (id),
  creado_por uuid references empleados (id) on delete set null,
  estado text not null default 'en_curso'
    check (estado in ('en_curso', 'terminado', 'entregado')),
  listo_estimado_at timestamptz not null,
  ingresado_at timestamptz not null default now()
);

create index servis_cliente_id_idx on servis (cliente_id);
create index servis_vehiculo_id_idx on servis (vehiculo_id);
create index servis_mecanico_id_idx on servis (mecanico_id);
create index servis_creado_por_idx on servis (creado_por);
-- Un vehículo no puede estar dos veces en el taller al mismo tiempo.
create unique index servis_vehiculo_en_taller_idx on servis (vehiculo_id)
  where estado <> 'entregado';

create table servis_items (
  id uuid primary key default gen_random_uuid(),
  servis_id uuid not null references servis (id) on delete cascade,
  tipo text not null check (tipo in ('mantenimiento', 'filtro')),
  descripcion text not null check (btrim(descripcion) <> ''),
  cantidad numeric(10, 2) not null check (cantidad > 0),
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  hecho boolean not null default false,
  orden integer not null,
  subtotal numeric generated always as (round(cantidad * precio_unitario, 2)) stored,
  unique (servis_id, orden)
);

create view servis_resumen with (security_invoker = true) as
select
  s.id,
  s.estado,
  s.presupuesto_id,
  s.cliente_id,
  s.vehiculo_id,
  s.mecanico_id,
  s.ingresado_at,
  s.listo_estimado_at,
  c.nombre as cliente_nombre,
  c.telefono as cliente_telefono,
  v.patente,
  v.marca,
  v.modelo,
  e.nombre as mecanico_nombre,
  coalesce(t.total, 0) as total,
  coalesce(t.items, 0) as items,
  coalesce(t.pendientes, 0) as pendientes
from servis s
join clientes c on c.id = s.cliente_id
join vehiculos v on v.id = s.vehiculo_id
join empleados e on e.id = s.mecanico_id
left join (
  select
    servis_id,
    sum(subtotal) as total,
    count(*) as items,
    count(*) filter (where not hecho) as pendientes
  from servis_items
  group by servis_id
) t on t.servis_id = s.id;

-- Ingresa el vehículo y copia los ítems del presupuesto, si hay uno: todo o nada.
-- El mensaje de los errores CZ1xx se muestra tal cual en la pantalla.
create function ingresar_servis(
  p_cliente_id uuid,
  p_vehiculo_id uuid,
  p_presupuesto_id uuid,
  p_mecanico_id uuid,
  p_listo_estimado_at timestamptz,
  p_creado_por uuid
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
    raise exception 'Ese vehículo no está vinculado a ese cliente.' using errcode = 'CZ101';
  end if;
  if not exists (select 1 from empleados where id = p_mecanico_id and activo) then
    raise exception 'Elegí un mecánico con acceso activo.' using errcode = 'CZ102';
  end if;
  if p_presupuesto_id is not null and not exists (
    select 1 from presupuestos
    where id = p_presupuesto_id
      and cliente_id = p_cliente_id
      and vehiculo_id = p_vehiculo_id
  ) then
    raise exception 'Ese presupuesto es de otro cliente o vehículo.' using errcode = 'CZ103';
  end if;

  begin
    insert into servis (
      cliente_id, vehiculo_id, presupuesto_id, mecanico_id, listo_estimado_at, creado_por
    ) values (
      p_cliente_id, p_vehiculo_id, p_presupuesto_id, p_mecanico_id, p_listo_estimado_at, p_creado_por
    ) returning id into v_id;
  exception when unique_violation then
    if exists (select 1 from servis where presupuesto_id = p_presupuesto_id) then
      raise exception 'Ese presupuesto ya se usó en un servis.' using errcode = 'CZ104';
    end if;
    raise exception 'Ese vehículo ya está en el taller.' using errcode = 'CZ105';
  end;

  insert into servis_items (servis_id, tipo, descripcion, cantidad, precio_unitario, orden)
  select
    v_id,
    case when descripcion ~* '\mfiltros?\M' then 'filtro' else 'mantenimiento' end,
    descripcion, cantidad, precio_unitario, orden
  from presupuesto_items
  where presupuesto_id = p_presupuesto_id;

  return v_id;
end;
$$;

alter table servis enable row level security;
alter table servis_items enable row level security;
revoke all on servis, servis_items, servis_resumen from public, anon, authenticated;
grant select, insert, update, delete on servis, servis_items to service_role;
grant select on servis_resumen to service_role;
revoke execute on function ingresar_servis(uuid, uuid, uuid, uuid, timestamptz, uuid)
  from public, anon, authenticated;
grant execute on function ingresar_servis(uuid, uuid, uuid, uuid, timestamptz, uuid)
  to service_role;
