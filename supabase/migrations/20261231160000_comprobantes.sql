-- Un comprobante por servis entregado o por venta. X: interno, numerado y en PDF.
-- ARCA: marca que esa operación necesita factura; la factura se emite por fuera.
create table comprobantes (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('X', 'ARCA')),
  numero integer unique check (numero > 0),
  servis_id uuid unique references servis (id),
  venta_id uuid unique references ventas (id),
  emitido_por uuid references empleados (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(servis_id, venta_id) = 1),
  check ((tipo = 'X') = (numero is not null))
);

create index comprobantes_created_at_idx on comprobantes (created_at desc);
create index comprobantes_emitido_por_idx on comprobantes (emitido_por);

create function definir_comprobante(
  p_tipo text,
  p_servis_id uuid,
  p_venta_id uuid,
  p_emitido_por uuid
) returns uuid
language plpgsql
set search_path = public
as $$
declare
  v_actual comprobantes;
  v_id uuid;
begin
  -- Numeración corrida y sin huecos: de a un comprobante por vez.
  perform pg_advisory_xact_lock(hashtext('comprobantes_numero'));

  if p_servis_id is not null and not exists (
    select 1 from servis where id = p_servis_id and estado = 'entregado'
  ) then
    raise exception 'El comprobante se hace cuando el servis está cobrado y entregado.'
      using errcode = 'CZ130';
  end if;

  select * into v_actual from comprobantes
    where servis_id = p_servis_id or venta_id = p_venta_id;
  if v_actual.tipo = p_tipo then
    return v_actual.id;
  end if;
  if v_actual.tipo = 'X' then
    raise exception 'Ya tiene un comprobante X emitido.' using errcode = 'CZ131';
  end if;

  if v_actual.id is not null then
    delete from comprobantes where id = v_actual.id;
  end if;
  insert into comprobantes (tipo, numero, servis_id, venta_id, emitido_por)
  values (
    p_tipo,
    case when p_tipo = 'X' then (select coalesce(max(numero), 0) + 1 from comprobantes) end,
    p_servis_id, p_venta_id, p_emitido_por
  ) returning id into v_id;
  return v_id;
end;
$$;

alter table comprobantes enable row level security;
revoke all on comprobantes from public, anon, authenticated;
grant select, insert, update, delete on comprobantes to service_role;
revoke execute on function definir_comprobante(text, uuid, uuid, uuid)
  from public, anon, authenticated;
grant execute on function definir_comprobante(text, uuid, uuid, uuid) to service_role;
