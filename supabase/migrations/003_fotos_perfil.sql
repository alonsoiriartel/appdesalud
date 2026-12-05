-- =====================================================================
-- 003 — Fotos de perfil
-- Bucket privado "avatares": cada usuario sube su foto en avatares/<uid>/...
-- La foto la ven: el propio usuario, la administración y la contraparte
-- de una solicitud (paciente <-> especialista).
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatares', 'avatares', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- ¿Puede el usuario actual cambiar su foto?
-- Pacientes y administración: siempre. Especialistas: solo antes de enviar a revisión,
-- tras un rechazo o si aún no tienen foto (la foto se valida contra la cédula y la selfie).
create or replace function public.puede_cambiar_foto() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p left join especialistas e on e.perfil_id = p.id
    where p.id = auth.uid()
      and (p.rol in ('paciente','admin') or p.avatar_url is null
           or e.estado_verificacion in ('sin_documentos','rechazado'))
  );
$$;

-- ¿Puede el usuario actual ver la foto guardada en la carpeta indicada?
create or replace function public.puede_ver_foto(carpeta text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if carpeta = auth.uid()::text or es_admin() then return true; end if;
  return comparte_solicitud(carpeta::uuid);
exception when others then
  return false;
end;
$$;

revoke execute on function public.puede_cambiar_foto() from public, anon;
revoke execute on function public.puede_ver_foto(text) from public, anon;
grant execute on function public.puede_cambiar_foto() to authenticated;
grant execute on function public.puede_ver_foto(text) to authenticated;

create policy "avatar subir propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text and public.puede_cambiar_foto());
create policy "avatar actualizar propio" on storage.objects for update to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text and public.puede_cambiar_foto());
create policy "avatar borrar propio" on storage.objects for delete to authenticated
  using (bucket_id = 'avatares' and (storage.foldername(name))[1] = auth.uid()::text and public.puede_cambiar_foto());
create policy "avatar ver" on storage.objects for select to authenticated
  using (bucket_id = 'avatares' and public.puede_ver_foto((storage.foldername(name))[1]));

-- Un especialista en revisión o aprobado no puede cambiar su foto por la API
create or replace function public.proteger_foto() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_url is distinct from old.avatar_url
     and auth.uid() is not null and not es_admin() and not puede_cambiar_foto() then
    raise exception 'Su foto ya fue verificada. Para cambiarla, contacte a soporte.';
  end if;
  return new;
end;
$$;
revoke execute on function public.proteger_foto() from public, anon, authenticated;
create trigger proteger_foto before update on public.perfiles
  for each row execute function public.proteger_foto();

-- La foto pasa a ser obligatoria para pedir una atención…
create or replace function public.crear_solicitud(
  p_servicio_id int, p_direccion text, p_lat double precision, p_lng double precision, p_notas text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_precio int;
begin
  if auth.uid() is null then raise exception 'Debe iniciar sesión'; end if;
  if (select avatar_url from perfiles where id = auth.uid()) is null then
    raise exception 'Debe agregar su foto de perfil antes de solicitar una atención';
  end if;
  if exists (select 1 from solicitudes where paciente_id = auth.uid()
             and estado in ('buscando','aceptada','en_camino','en_atencion')) then
    raise exception 'Ya tiene una atención en curso';
  end if;
  select precio into v_precio from servicios where id = p_servicio_id and activo;
  if v_precio is null then raise exception 'Servicio no disponible'; end if;
  if coalesce(trim(p_direccion), '') = '' then raise exception 'Debe indicar una dirección'; end if;
  insert into solicitudes (paciente_id, servicio_id, precio, direccion, lat, lng, notas)
  values (auth.uid(), p_servicio_id, v_precio, trim(p_direccion), p_lat, p_lng, nullif(trim(p_notas), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- …y para enviar la verificación del especialista
create or replace function public.enviar_a_revision(p_categoria_id int, p_registro_sis text)
returns void language plpgsql security definer set search_path = public as $$
declare v_faltan int;
begin
  select 4 - count(distinct tipo) into v_faltan from documentos_verificacion where especialista_id = auth.uid();
  if v_faltan > 0 then raise exception 'Faltan % documento(s)', v_faltan; end if;
  if (select avatar_url from perfiles where id = auth.uid()) is null then
    raise exception 'Debe agregar su foto de perfil';
  end if;
  if coalesce(trim(p_registro_sis), '') = '' then raise exception 'Indique su N° de registro de prestador'; end if;
  perform set_config('app.rpc', 'on', true);
  update especialistas set categoria_id = p_categoria_id, registro_sis = trim(p_registro_sis),
         estado_verificacion = 'en_revision', motivo_rechazo = null
  where perfil_id = auth.uid() and estado_verificacion in ('sin_documentos','rechazado');
  if not found then raise exception 'Su cuenta ya está en revisión o aprobada'; end if;
end;
$$;
