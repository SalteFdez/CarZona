create table empleados (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  nombre text not null check (btrim(nombre) <> ''),
  rol text not null check (rol in ('admin', 'empleado')),
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

alter table empleados enable row level security;
revoke all on empleados from public, anon, authenticated;
grant select, insert, update, delete on empleados to service_role;

-- El candado evita que dos admins se desactiven entre sí a la vez y el taller quede sin ninguno:
-- quien ejecuta siempre tiene que seguir siendo un admin activo, y nunca puede desactivarse solo.
create or replace function cambiar_acceso_empleado(
  p_actor uuid,
  p_empleado uuid,
  p_activo boolean
) returns void
language plpgsql
set search_path = public
as $$
begin
  perform pg_advisory_xact_lock(hashtext('empleados_acceso'));

  if not exists (
    select 1 from empleados where id = p_actor and rol = 'admin' and activo
  ) then
    raise exception 'Solo un admin activo puede cambiar accesos.' using errcode = 'CZ001';
  end if;
  if p_actor = p_empleado and not p_activo then
    raise exception 'No podés desactivar tu propio acceso.' using errcode = 'CZ002';
  end if;

  update empleados set activo = p_activo where id = p_empleado;
  if not found then
    raise exception 'Ese empleado no existe.' using errcode = 'CZ003';
  end if;
end;
$$;

revoke execute on function cambiar_acceso_empleado(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function cambiar_acceso_empleado(uuid, uuid, boolean) to service_role;
