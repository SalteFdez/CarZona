-- Ventas de mostrador: sin cliente ni control de stock.
create table ventas (
  id uuid primary key default gen_random_uuid(),
  -- La genera el formulario: reenviarlo devuelve la misma venta en vez de cobrar dos veces.
  clave uuid not null unique,
  vendido_por uuid references empleados (id) on delete set null,
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta')),
  created_at timestamptz not null default now()
);

create index ventas_created_at_idx on ventas (created_at desc);
create index ventas_vendido_por_idx on ventas (vendido_por);

create table venta_items (
  id uuid primary key default gen_random_uuid(),
  venta_id uuid not null references ventas (id) on delete cascade,
  descripcion text not null check (btrim(descripcion) <> ''),
  cantidad numeric(10, 2) not null check (cantidad > 0),
  precio_unitario numeric(12, 2) not null check (precio_unitario >= 0),
  orden integer not null,
  subtotal numeric generated always as (round(cantidad * precio_unitario, 2)) stored,
  unique (venta_id, orden)
);

create view ventas_resumen with (security_invoker = true) as
select
  v.id,
  v.created_at,
  v.medio,
  v.vendido_por,
  e.nombre as vendedor_nombre,
  coalesce(t.total, 0) as total,
  coalesce(t.productos, '') as productos
from ventas v
left join empleados e on e.id = v.vendido_por
left join (
  select
    venta_id,
    sum(subtotal) as total,
    string_agg(descripcion, ', ' order by orden) as productos
  from venta_items
  group by venta_id
) t on t.venta_id = v.id;

-- Guarda la venta con todos sus ítems, o nada. Los mensajes CZ2xx se muestran tal cual.
create function registrar_venta(
  p_clave uuid,
  p_vendido_por uuid,
  p_medio text,
  p_items jsonb
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_id uuid;
  v_nuevos jsonb;
  v_guardados jsonb;
begin
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Agregá al menos un ítem.' using errcode = 'CZ201';
  end if;

  -- Si otro envío con la misma clave está en curso, espera a que termine.
  insert into ventas (clave, vendido_por, medio)
    values (p_clave, p_vendido_por, p_medio)
    on conflict (clave) do nothing
    returning id into v_id;

  if v_id is null then
    select id into v_id from ventas where clave = p_clave and medio = p_medio;
    select jsonb_agg(jsonb_build_array(descripcion, cantidad, precio_unitario) order by orden)
      into v_guardados from venta_items where venta_id = v_id;
    select jsonb_agg(jsonb_build_array(
        btrim(item ->> 'descripcion'),
        (item ->> 'cantidad')::numeric(10, 2),
        (item ->> 'precio_unitario')::numeric(12, 2)
      ) order by posicion)
      into v_nuevos from jsonb_array_elements(p_items) with ordinality as i (item, posicion);
    -- Volver atrás y cambiar algo no es un reenvío: avisar en vez de perder el cambio en silencio.
    if v_id is null or v_guardados is distinct from v_nuevos then
      raise exception 'Esta venta ya se registró. Para cobrar otra, abrí una venta nueva.'
        using errcode = 'CZ202';
    end if;
    return v_id;
  end if;

  insert into venta_items (venta_id, descripcion, cantidad, precio_unitario, orden)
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

alter table ventas enable row level security;
alter table venta_items enable row level security;
revoke all on ventas, venta_items, ventas_resumen from public, anon, authenticated;
grant select, insert, update, delete on ventas, venta_items to service_role;
grant select on ventas_resumen to service_role;
revoke execute on function registrar_venta(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function registrar_venta(uuid, uuid, text, jsonb) to service_role;
