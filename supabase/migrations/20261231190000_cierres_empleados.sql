-- Por empleado: lo que se le pagó y lo que facturaron los servis que hizo, por fecha de cobro.
-- Están todos los activos, y los desactivados solo si tienen movimientos en el período.
create function totales_por_empleado(p_desde date, p_hasta date)
returns table (
  empleado_id uuid, nombre text, activo boolean,
  pagado numeric, facturado numeric, servis bigint, diferencia numeric
)
language sql
stable
set search_path = public
as $$
  with pagado as (
    select p.empleado_id, sum(p.monto) as total
    from pagos_empleados p
    where p.anulado_at is null and p.fecha between p_desde and p_hasta
    group by p.empleado_id
  ),
  facturado as (
    select s.mecanico_id, sum(c.monto) as total, count(*) as cantidad
    from pagos c
    join servis s on s.id = c.servis_id
    where (c.created_at at time zone 'America/Argentina/Buenos_Aires')::date
      between p_desde and p_hasta
    group by s.mecanico_id
  )
  select
    e.id, e.nombre, e.activo,
    coalesce(p.total, 0), coalesce(f.total, 0), coalesce(f.cantidad, 0),
    coalesce(f.total, 0) - coalesce(p.total, 0)
  from empleados e
  left join pagado p on p.empleado_id = e.id
  left join facturado f on f.mecanico_id = e.id
  where e.activo or p.empleado_id is not null or f.mecanico_id is not null
  order by lower(e.nombre), e.id;
$$;

revoke execute on function totales_por_empleado(date, date) from public, anon, authenticated;
grant execute on function totales_por_empleado(date, date) to service_role;
