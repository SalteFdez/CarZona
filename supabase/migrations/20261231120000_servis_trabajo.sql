alter table servis add column terminado_at timestamptz;

-- Todas las funciones bloquean la fila del servis: nadie agrega un trabajo mientras otro lo termina.
create function bloquear_servis_en_curso(p_servis_id uuid) returns void
language plpgsql
set search_path = public
as $$
declare
  v_estado text;
begin
  select estado into v_estado from servis where id = p_servis_id for update;
  if not found then
    raise exception 'Ese servis no existe.' using errcode = 'CZ110';
  end if;
  if v_estado <> 'en_curso' then
    raise exception 'Ese servis ya no está en curso.' using errcode = 'CZ111';
  end if;
end;
$$;

create function agregar_item_servis(
  p_servis_id uuid,
  p_tipo text,
  p_descripcion text,
  p_cantidad numeric,
  p_precio_unitario numeric
) returns void
language plpgsql
set search_path = public
as $$
begin
  perform bloquear_servis_en_curso(p_servis_id);
  insert into servis_items (servis_id, tipo, descripcion, cantidad, precio_unitario, orden)
  select p_servis_id, p_tipo, btrim(p_descripcion), p_cantidad, p_precio_unitario,
    coalesce(max(orden), 0) + 1
  from servis_items where servis_id = p_servis_id;
end;
$$;

create function marcar_item_servis(p_servis_id uuid, p_item_id uuid, p_hecho boolean)
returns void
language plpgsql
set search_path = public
as $$
begin
  perform bloquear_servis_en_curso(p_servis_id);
  update servis_items set hecho = p_hecho where id = p_item_id and servis_id = p_servis_id;
  if not found then
    raise exception 'Ese trabajo ya no está en el servis.' using errcode = 'CZ112';
  end if;
end;
$$;

create function quitar_item_servis(p_servis_id uuid, p_item_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  perform bloquear_servis_en_curso(p_servis_id);
  delete from servis_items where id = p_item_id and servis_id = p_servis_id;
end;
$$;

create function terminar_servis(p_servis_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  perform bloquear_servis_en_curso(p_servis_id);
  if not exists (select 1 from servis_items where servis_id = p_servis_id) then
    raise exception 'Cargá al menos un trabajo antes de terminar.' using errcode = 'CZ113';
  end if;
  if exists (select 1 from servis_items where servis_id = p_servis_id and not hecho) then
    raise exception 'Todavía hay trabajos sin hacer.' using errcode = 'CZ114';
  end if;
  update servis set estado = 'terminado', terminado_at = now() where id = p_servis_id;
end;
$$;

create function reabrir_servis(p_servis_id uuid) returns void
language plpgsql
set search_path = public
as $$
begin
  update servis set estado = 'en_curso', terminado_at = null
    where id = p_servis_id and estado = 'terminado';
  if not found then
    raise exception 'Solo se puede reabrir un servis listo y sin entregar.' using errcode = 'CZ115';
  end if;
end;
$$;

revoke execute on function
  bloquear_servis_en_curso(uuid),
  agregar_item_servis(uuid, text, text, numeric, numeric),
  marcar_item_servis(uuid, uuid, boolean),
  quitar_item_servis(uuid, uuid),
  terminar_servis(uuid),
  reabrir_servis(uuid)
  from public, anon, authenticated;
grant execute on function
  bloquear_servis_en_curso(uuid),
  agregar_item_servis(uuid, text, text, numeric, numeric),
  marcar_item_servis(uuid, uuid, boolean),
  quitar_item_servis(uuid, uuid),
  terminar_servis(uuid),
  reabrir_servis(uuid)
  to service_role;
