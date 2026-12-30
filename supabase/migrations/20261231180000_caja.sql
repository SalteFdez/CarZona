-- Todo lo que entró y salió, por día de Argentina. Lo anulado y los montos en cero no cuentan.
create view movimientos with (security_invoker = true) as
select (created_at at time zone 'America/Argentina/Buenos_Aires')::date as fecha,
  'servis' as origen, medio, monto
from pagos
where monto > 0
union all
select (created_at at time zone 'America/Argentina/Buenos_Aires')::date, 'venta', medio, total
from ventas_resumen
where total > 0
union all
select fecha, origen, medio, monto
from egresos
where anulado_at is null;

create view caja_diaria with (security_invoker = true) as
select
  fecha,
  coalesce(sum(monto) filter (where origen in ('servis', 'venta') and medio = 'efectivo'), 0) as entradas_efectivo,
  coalesce(sum(monto) filter (where origen in ('servis', 'venta') and medio = 'transferencia'), 0) as entradas_transferencia,
  coalesce(sum(monto) filter (where origen in ('servis', 'venta') and medio = 'tarjeta'), 0) as entradas_tarjeta,
  coalesce(sum(monto) filter (where origen in ('gasto', 'pago') and medio = 'efectivo'), 0) as salidas_efectivo,
  coalesce(sum(monto) filter (where origen in ('gasto', 'pago') and medio = 'transferencia'), 0) as salidas_transferencia,
  coalesce(sum(monto) filter (where origen in ('gasto', 'pago') and medio = 'tarjeta'), 0) as salidas_tarjeta,
  coalesce(sum(monto) filter (where origen = 'servis'), 0) as servis,
  coalesce(sum(monto) filter (where origen = 'venta'), 0) as ventas,
  coalesce(sum(monto) filter (where origen = 'gasto'), 0) as gastos,
  coalesce(sum(monto) filter (where origen = 'pago'), 0) as pagos
from movimientos
group by fecha;

-- Los mismos totales para un día o para cualquier período. Siempre devuelve una fila.
create function totales_caja(p_desde date, p_hasta date)
returns table (
  entradas_efectivo numeric, entradas_transferencia numeric, entradas_tarjeta numeric,
  salidas_efectivo numeric, salidas_transferencia numeric, salidas_tarjeta numeric,
  servis numeric, ventas numeric, gastos numeric, pagos numeric,
  entradas numeric, salidas numeric, resultado numeric
)
language sql
stable
set search_path = public
as $$
  select
    coalesce(sum(d.entradas_efectivo), 0),
    coalesce(sum(d.entradas_transferencia), 0),
    coalesce(sum(d.entradas_tarjeta), 0),
    coalesce(sum(d.salidas_efectivo), 0),
    coalesce(sum(d.salidas_transferencia), 0),
    coalesce(sum(d.salidas_tarjeta), 0),
    coalesce(sum(d.servis), 0),
    coalesce(sum(d.ventas), 0),
    coalesce(sum(d.gastos), 0),
    coalesce(sum(d.pagos), 0),
    coalesce(sum(d.servis + d.ventas), 0),
    coalesce(sum(d.gastos + d.pagos), 0),
    coalesce(sum(d.servis + d.ventas - d.gastos - d.pagos), 0)
  from caja_diaria d
  where d.fecha between p_desde and p_hasta;
$$;

-- Un cierre por día. Guarda los totales de ese momento: volver a cerrar lo reemplaza.
create table cierres_caja (
  dia date primary key check (dia >= '2020-01-01'),
  saldo_inicial numeric(12, 2) not null check (saldo_inicial >= 0),
  entradas_efectivo numeric(14, 2) not null check (entradas_efectivo >= 0),
  entradas_transferencia numeric(14, 2) not null check (entradas_transferencia >= 0),
  entradas_tarjeta numeric(14, 2) not null check (entradas_tarjeta >= 0),
  salidas_efectivo numeric(14, 2) not null check (salidas_efectivo >= 0),
  salidas_transferencia numeric(14, 2) not null check (salidas_transferencia >= 0),
  salidas_tarjeta numeric(14, 2) not null check (salidas_tarjeta >= 0),
  contado numeric(12, 2) not null check (contado >= 0),
  -- Puede dar negativo: salió más efectivo del que se registró.
  efectivo_esperado numeric generated always as
    (saldo_inicial + entradas_efectivo - salidas_efectivo) stored,
  diferencia numeric generated always as
    (contado - (saldo_inicial + entradas_efectivo - salidas_efectivo)) stored,
  cerrado_por uuid references empleados (id) on delete set null,
  cerrado_at timestamptz not null default now()
);

create index cierres_caja_cerrado_por_idx on cierres_caja (cerrado_por);

-- Días con movimientos sin cerrar, y días cerrados cuyos totales cambiaron después.
create view cierres_pendientes with (security_invoker = true) as
select
  coalesce(c.dia, d.fecha) as dia,
  case when c.dia is null then 'sin_cerrar' else 'cambio' end as motivo
from caja_diaria d
full join cierres_caja c on c.dia = d.fecha
where c.dia is null
  or (c.entradas_efectivo, c.entradas_transferencia, c.entradas_tarjeta,
      c.salidas_efectivo, c.salidas_transferencia, c.salidas_tarjeta)
    is distinct from
     (coalesce(d.entradas_efectivo, 0), coalesce(d.entradas_transferencia, 0),
      coalesce(d.entradas_tarjeta, 0), coalesce(d.salidas_efectivo, 0),
      coalesce(d.salidas_transferencia, 0), coalesce(d.salidas_tarjeta, 0));

-- Los mensajes CZ4xx se muestran tal cual.
create function cerrar_caja(
  p_dia date, p_saldo_inicial numeric, p_contado numeric, p_cerrado_por uuid
) returns void
language plpgsql
set search_path = public
as $$
begin
  if p_dia > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'No se puede cerrar un día futuro.' using errcode = 'CZ401';
  end if;

  insert into cierres_caja (
    dia, saldo_inicial, contado, cerrado_por,
    entradas_efectivo, entradas_transferencia, entradas_tarjeta,
    salidas_efectivo, salidas_transferencia, salidas_tarjeta
  )
  select
    p_dia, p_saldo_inicial, p_contado, p_cerrado_por,
    t.entradas_efectivo, t.entradas_transferencia, t.entradas_tarjeta,
    t.salidas_efectivo, t.salidas_transferencia, t.salidas_tarjeta
  from totales_caja(p_dia, p_dia) t
  on conflict (dia) do update set
    saldo_inicial = excluded.saldo_inicial,
    contado = excluded.contado,
    cerrado_por = excluded.cerrado_por,
    cerrado_at = now(),
    entradas_efectivo = excluded.entradas_efectivo,
    entradas_transferencia = excluded.entradas_transferencia,
    entradas_tarjeta = excluded.entradas_tarjeta,
    salidas_efectivo = excluded.salidas_efectivo,
    salidas_transferencia = excluded.salidas_transferencia,
    salidas_tarjeta = excluded.salidas_tarjeta;
end;
$$;

alter table cierres_caja enable row level security;
revoke all on cierres_caja, movimientos, caja_diaria, cierres_pendientes
  from public, anon, authenticated;
grant select, insert, update, delete on cierres_caja to service_role;
grant select on movimientos, caja_diaria, cierres_pendientes to service_role;
revoke execute on function totales_caja(date, date) from public, anon, authenticated;
revoke execute on function cerrar_caja(date, numeric, numeric, uuid) from public, anon, authenticated;
grant execute on function totales_caja(date, date) to service_role;
grant execute on function cerrar_caja(date, numeric, numeric, uuid) to service_role;
