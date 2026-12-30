alter table servis add column entregado_at timestamptz;

create table pagos (
  id uuid primary key default gen_random_uuid(),
  servis_id uuid not null unique references servis (id),
  monto numeric(12, 2) not null check (monto >= 0),
  medio text not null check (medio in ('efectivo', 'transferencia', 'tarjeta')),
  cobrado_por uuid references empleados (id) on delete set null,
  created_at timestamptz not null default now()
);

create index pagos_created_at_idx on pagos (created_at desc);
create index pagos_cobrado_por_idx on pagos (cobrado_por);

-- Cobra el total y entrega el vehículo en un solo paso. El monto lo calcula la base;
-- p_total es lo que vio el empleado, para no cobrar otra cosa si cambió mientras tanto.
create function cobrar_y_entregar(
  p_servis_id uuid,
  p_total numeric,
  p_medio text,
  p_cobrado_por uuid
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_estado text;
  v_total numeric;
begin
  select estado into v_estado from servis where id = p_servis_id for update;
  if not found then
    raise exception 'Ese servis no existe.' using errcode = 'CZ110';
  end if;
  if v_estado = 'entregado' then
    raise exception 'Ese servis ya se cobró y se entregó.' using errcode = 'CZ120';
  end if;
  if v_estado <> 'terminado' then
    raise exception 'Terminá el servis antes de cobrarlo.' using errcode = 'CZ121';
  end if;

  select coalesce(sum(subtotal), 0) into v_total from servis_items where servis_id = p_servis_id;
  if v_total is distinct from p_total then
    raise exception 'El total cambió. Revisalo antes de cobrar.' using errcode = 'CZ122';
  end if;

  insert into pagos (servis_id, monto, medio, cobrado_por)
    values (p_servis_id, v_total, p_medio, p_cobrado_por);
  update servis set estado = 'entregado', entregado_at = now() where id = p_servis_id;
end;
$$;

alter table pagos enable row level security;
revoke all on pagos from public, anon, authenticated;
grant select, insert, update, delete on pagos to service_role;
revoke execute on function cobrar_y_entregar(uuid, numeric, text, uuid)
  from public, anon, authenticated;
grant execute on function cobrar_y_entregar(uuid, numeric, text, uuid) to service_role;
