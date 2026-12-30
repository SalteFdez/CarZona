-- Costos del taller: solo los ve el admin. Un registro cargado por error se anula, no se borra.
create table gastos (
  id uuid primary key default gen_random_uuid(),
  -- La genera el formulario: reenviarlo no carga el gasto dos veces.
  clave uuid not null unique,
  fecha date not null check (fecha >= '2020-01-01'),
  concepto text not null check (btrim(concepto) <> ''),
  monto numeric(12, 2) not null check (monto > 0),
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta')),
  cargado_por uuid references empleados (id) on delete set null,
  created_at timestamptz not null default now(),
  anulado_at timestamptz,
  anulado_por uuid references empleados (id) on delete set null
);

create table pagos_empleados (
  id uuid primary key default gen_random_uuid(),
  clave uuid not null unique,
  empleado_id uuid not null references empleados (id),
  tipo text not null check (tipo in ('sueldo', 'jornal', 'adelanto')),
  fecha date not null check (fecha >= '2020-01-01'),
  monto numeric(12, 2) not null check (monto > 0),
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta')),
  cargado_por uuid references empleados (id) on delete set null,
  created_at timestamptz not null default now(),
  anulado_at timestamptz,
  anulado_por uuid references empleados (id) on delete set null
);

create index gastos_fecha_idx on gastos (fecha);
create index gastos_cargado_por_idx on gastos (cargado_por);
create index gastos_anulado_por_idx on gastos (anulado_por);
create index pagos_empleados_fecha_idx on pagos_empleados (fecha);
create index pagos_empleados_empleado_fecha_idx on pagos_empleados (empleado_id, fecha);
create index pagos_empleados_cargado_por_idx on pagos_empleados (cargado_por);
create index pagos_empleados_anulado_por_idx on pagos_empleados (anulado_por);

-- Gastos y pagos juntos, para la lista y los cierres. Incluye los anulados: quien suma los descarta.
create view egresos with (security_invoker = true) as
select
  'gasto' as origen, g.id, g.fecha, g.concepto, null::text as tipo,
  null::uuid as empleado_id, null::text as empleado_nombre,
  g.monto, g.medio, g.created_at, g.anulado_at
from gastos g
union all
select
  'pago', p.id, p.fecha, null, p.tipo,
  p.empleado_id, e.nombre,
  p.monto, p.medio, p.created_at, p.anulado_at
from pagos_empleados p
join empleados e on e.id = p.empleado_id;

create function totales_egresos(p_desde date, p_hasta date)
returns table (gastos numeric, pagos numeric, total numeric)
language sql
stable
set search_path = public
as $$
  select
    coalesce(sum(monto) filter (where origen = 'gasto'), 0),
    coalesce(sum(monto) filter (where origen = 'pago'), 0),
    coalesce(sum(monto), 0)
  from egresos
  where anulado_at is null and fecha between p_desde and p_hasta;
$$;

-- Los mensajes CZ3xx se muestran tal cual.
create function registrar_gasto(
  p_clave uuid, p_fecha date, p_concepto text, p_monto numeric, p_medio text, p_cargado_por uuid
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha no puede ser futura.' using errcode = 'CZ301';
  end if;

  insert into gastos (clave, fecha, concepto, monto, medio, cargado_por)
    values (p_clave, p_fecha, btrim(p_concepto), p_monto, p_medio, p_cargado_por)
    on conflict (clave) do nothing
    returning id into v_id;
  if v_id is null then
    select id into v_id from gastos
      where clave = p_clave and fecha = p_fecha and concepto = btrim(p_concepto)
        and monto = p_monto and medio = p_medio;
    if v_id is null then
      raise exception 'Ese gasto ya se registró. Recargá la página para cargar otro.'
        using errcode = 'CZ302';
    end if;
  end if;
  return v_id;
end;
$$;

create function registrar_pago_empleado(
  p_clave uuid, p_empleado_id uuid, p_tipo text, p_fecha date, p_monto numeric, p_medio text,
  p_cargado_por uuid
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha no puede ser futura.' using errcode = 'CZ301';
  end if;
  if not exists (select 1 from empleados where id = p_empleado_id) then
    raise exception 'Ese empleado no existe.' using errcode = 'CZ303';
  end if;

  insert into pagos_empleados (clave, empleado_id, tipo, fecha, monto, medio, cargado_por)
    values (p_clave, p_empleado_id, p_tipo, p_fecha, p_monto, p_medio, p_cargado_por)
    on conflict (clave) do nothing
    returning id into v_id;
  if v_id is null then
    select id into v_id from pagos_empleados
      where clave = p_clave and empleado_id = p_empleado_id and tipo = p_tipo
        and fecha = p_fecha and monto = p_monto and medio = p_medio;
    if v_id is null then
      raise exception 'Ese pago ya se registró. Recargá la página para cargar otro.'
        using errcode = 'CZ302';
    end if;
  end if;
  return v_id;
end;
$$;

alter table gastos enable row level security;
alter table pagos_empleados enable row level security;
revoke all on gastos, pagos_empleados, egresos from public, anon, authenticated;
grant select, insert, update, delete on gastos, pagos_empleados to service_role;
grant select on egresos to service_role;
revoke execute on function totales_egresos(date, date) from public, anon, authenticated;
revoke execute on function registrar_gasto(uuid, date, text, numeric, text, uuid)
  from public, anon, authenticated;
revoke execute on function registrar_pago_empleado(uuid, uuid, text, date, numeric, text, uuid)
  from public, anon, authenticated;
grant execute on function totales_egresos(date, date) to service_role;
grant execute on function registrar_gasto(uuid, date, text, numeric, text, uuid) to service_role;
grant execute on function registrar_pago_empleado(uuid, uuid, text, date, numeric, text, uuid)
  to service_role;
