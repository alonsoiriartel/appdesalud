-- =====================================================================
-- APP DE SALUD — Esquema inicial
-- Servicios de salud a domicilio: pacientes, especialistas y administración
-- =====================================================================

-- ---------- Tipos ----------
create type public.rol_usuario as enum ('paciente', 'especialista', 'admin');
create type public.estado_verificacion as enum ('sin_documentos', 'en_revision', 'aprobado', 'rechazado');
create type public.estado_solicitud as enum ('pendiente_pago', 'buscando', 'aceptada', 'en_camino', 'en_atencion', 'finalizada', 'cancelada');
create type public.estado_pago as enum ('retenido', 'liberado', 'reembolsado', 'fallido');
create type public.proveedor_pago as enum ('simulado', 'mercadopago', 'flow', 'webpay');
create type public.tipo_documento as enum ('cedula_frontal', 'cedula_reverso', 'selfie', 'titulo');

-- ---------- Configuración global (una sola fila) ----------
create table public.configuracion (
  id boolean primary key default true check (id),
  pagos_simulados boolean not null default true,
  comision_plataforma_pct numeric(5,2) not null default 10.00,
  actualizado_en timestamptz not null default now()
);
insert into public.configuracion default values;

-- ---------- Perfiles ----------
create table public.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  rol public.rol_usuario not null default 'paciente',
  nombres text not null default '',
  apellidos text not null default '',
  email text,
  celular text,
  rut text,
  avatar_url text,
  creado_en timestamptz not null default now()
);

-- ---------- Catálogo ----------
create table public.categorias (
  id serial primary key,
  nombre text not null unique,
  orden int not null default 0,
  activo boolean not null default true
);

create table public.servicios (
  id serial primary key,
  categoria_id int not null references public.categorias(id) on delete cascade,
  nombre text not null,
  descripcion text,
  precio int not null check (precio >= 0),          -- CLP
  icono text not null default 'salud',
  activo boolean not null default true,
  orden int not null default 0,
  unique (categoria_id, nombre)
);

-- ---------- Especialistas ----------
create table public.especialistas (
  perfil_id uuid primary key references public.perfiles(id) on delete cascade,
  categoria_id int references public.categorias(id),
  registro_sis text,                                  -- N° Registro Nacional de Prestadores (Superintendencia de Salud)
  estado_verificacion public.estado_verificacion not null default 'sin_documentos',
  motivo_rechazo text,
  verificado_por uuid references public.perfiles(id),
  verificado_en timestamptz,
  verificacion_automatica jsonb,                      -- reservado para resultado de IA / API de identidad
  disponible boolean not null default false,
  lat double precision,
  lng double precision,
  ubicacion_actualizada timestamptz,
  calificacion_promedio numeric(3,2) not null default 0,
  total_calificaciones int not null default 0
);

create table public.documentos_verificacion (
  id uuid primary key default gen_random_uuid(),
  especialista_id uuid not null references public.especialistas(perfil_id) on delete cascade,
  tipo public.tipo_documento not null,
  ruta text not null,                                 -- ruta en el bucket privado "verificaciones"
  subido_en timestamptz not null default now(),
  unique (especialista_id, tipo)
);

-- ---------- Solicitudes de atención ----------
create table public.solicitudes (
  id uuid primary key default gen_random_uuid(),
  paciente_id uuid not null references public.perfiles(id) on delete cascade,
  especialista_id uuid references public.especialistas(perfil_id),
  servicio_id int not null references public.servicios(id),
  precio int not null,
  direccion text not null,
  lat double precision,
  lng double precision,
  notas text,
  estado public.estado_solicitud not null default 'pendiente_pago',
  creada_en timestamptz not null default now(),
  aceptada_en timestamptz,
  finalizada_en timestamptz,
  cancelada_en timestamptz,
  cancelada_por uuid references public.perfiles(id)
);
create index solicitudes_paciente_idx on public.solicitudes(paciente_id, creada_en desc);
create index solicitudes_especialista_idx on public.solicitudes(especialista_id, creada_en desc);
create index solicitudes_estado_idx on public.solicitudes(estado);

create table public.pagos (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null unique references public.solicitudes(id) on delete cascade,
  proveedor public.proveedor_pago not null,
  monto int not null,
  estado public.estado_pago not null default 'retenido',
  referencia_externa text,
  tarjeta_ultimos4 text check (tarjeta_ultimos4 ~ '^[0-9]{4}$'),
  creado_en timestamptz not null default now(),
  liberado_en timestamptz,
  reembolsado_en timestamptz
);

create table public.mensajes (
  id uuid primary key default gen_random_uuid(),
  solicitud_id uuid not null references public.solicitudes(id) on delete cascade,
  autor_id uuid not null references public.perfiles(id) on delete cascade,
  texto text not null check (length(texto) between 1 and 2000),
  creado_en timestamptz not null default now()
);
create index mensajes_solicitud_idx on public.mensajes(solicitud_id, creado_en);

create table public.calificaciones (
  solicitud_id uuid primary key references public.solicitudes(id) on delete cascade,
  paciente_id uuid not null references public.perfiles(id),
  especialista_id uuid not null references public.especialistas(perfil_id),
  estrellas int not null check (estrellas between 1 and 5),
  comentario text,
  creada_en timestamptz not null default now()
);

-- =====================================================================
-- Funciones auxiliares (SECURITY DEFINER, evitan recursión en RLS)
-- =====================================================================
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin');
$$;

create or replace function public.especialista_aprobado_categoria() returns int
language sql stable security definer set search_path = public as $$
  select categoria_id from especialistas
  where perfil_id = auth.uid() and estado_verificacion = 'aprobado';
$$;

-- ¿Comparte el usuario actual una solicitud con el perfil indicado?
create or replace function public.comparte_solicitud(otro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from solicitudes s
    where (s.paciente_id = auth.uid() and s.especialista_id = otro)
       or (s.especialista_id = auth.uid() and s.paciente_id = otro)
  )
  or exists (  -- especialista aprobado viendo a un paciente que busca atención en su categoría
    select 1 from solicitudes s join servicios sv on sv.id = s.servicio_id
    where s.paciente_id = otro and s.estado = 'buscando'
      and sv.categoria_id = especialista_aprobado_categoria()
  );
$$;

create or replace function public.atencion_activa_con(otro uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from solicitudes s
                 where s.paciente_id = auth.uid() and s.especialista_id = otro
                   and s.estado in ('aceptada','en_camino','en_atencion'));
$$;

create or replace function public.puede_editar_documentos() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from especialistas where perfil_id = auth.uid()
                 and estado_verificacion in ('sin_documentos','rechazado'));
$$;

create or replace function public.participa_en(sol uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from solicitudes s where s.id = sol
                 and (s.paciente_id = auth.uid() or s.especialista_id = auth.uid()));
$$;

-- =====================================================================
-- Alta automática de perfil al registrarse
-- =====================================================================
create or replace function public.crear_perfil_nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rol public.rol_usuario;
begin
  -- Solo se permite elegir paciente o especialista; "admin" se asigna manualmente
  v_rol := case when new.raw_user_meta_data->>'rol' = 'especialista' then 'especialista'::public.rol_usuario
                else 'paciente'::public.rol_usuario end;
  insert into perfiles (id, rol, nombres, apellidos, email, celular, rut)
  values (new.id, v_rol,
          coalesce(new.raw_user_meta_data->>'nombres', ''),
          coalesce(new.raw_user_meta_data->>'apellidos', ''),
          new.email,
          new.raw_user_meta_data->>'celular',
          new.raw_user_meta_data->>'rut');
  if v_rol = 'especialista' then
    insert into especialistas (perfil_id) values (new.id);
  end if;
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Impide que un usuario cambie su propio rol por la API
create or replace function public.proteger_rol() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.rol <> old.rol and not es_admin() and auth.uid() is not null then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  return new;
end;
$$;
create trigger proteger_rol before update on public.perfiles
  for each row execute function public.proteger_rol();

-- Impide que un especialista se auto-apruebe o altere su calificación
create or replace function public.proteger_especialista() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or es_admin() or current_setting('app.rpc', true) = 'on' then return new; end if;
  if (new.categoria_id is distinct from old.categoria_id or new.registro_sis is distinct from old.registro_sis)
     and old.estado_verificacion in ('en_revision', 'aprobado') then
    raise exception 'No puede cambiar su especialidad mientras está en revisión o aprobado';
  end if;
  if new.estado_verificacion is distinct from old.estado_verificacion
     or new.verificado_por is distinct from old.verificado_por
     or new.verificado_en is distinct from old.verificado_en
     or new.verificacion_automatica is distinct from old.verificacion_automatica
     or new.motivo_rechazo is distinct from old.motivo_rechazo
     or new.calificacion_promedio is distinct from old.calificacion_promedio
     or new.total_calificaciones is distinct from old.total_calificaciones then
    raise exception 'Campos protegidos: solo administración puede modificarlos';
  end if;
  if new.disponible and old.estado_verificacion <> 'aprobado' then
    raise exception 'Debe estar verificado para recibir pacientes';
  end if;
  return new;
end;
$$;
create trigger proteger_especialista before update on public.especialistas
  for each row execute function public.proteger_especialista();

-- =====================================================================
-- Flujo de atención (RPC). Toda transición de estado pasa por aquí.
-- =====================================================================

-- 1) Paciente crea la solicitud (queda pendiente de pago)
create or replace function public.crear_solicitud(
  p_servicio_id int, p_direccion text, p_lat double precision, p_lng double precision, p_notas text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_precio int;
begin
  if auth.uid() is null then raise exception 'Debe iniciar sesión'; end if;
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

-- 2) Pago SIMULADO: retiene el monto y pasa a "buscando".
--    En producción, este paso lo hará una Edge Function al recibir la confirmación
--    (webhook) de Mercado Pago, Flow o Webpay, y esta función quedará deshabilitada.
create or replace function public.pagar_solicitud_simulado(
  p_solicitud_id uuid, p_proveedor public.proveedor_pago, p_ultimos4 text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_sol solicitudes;
begin
  if not (select pagos_simulados from configuracion) then
    raise exception 'Los pagos simulados están deshabilitados';
  end if;
  select * into v_sol from solicitudes where id = p_solicitud_id for update;
  if v_sol.id is null or v_sol.paciente_id <> auth.uid() then raise exception 'Solicitud no encontrada'; end if;
  if v_sol.estado <> 'pendiente_pago' then raise exception 'La solicitud ya fue pagada o cerrada'; end if;
  insert into pagos (solicitud_id, proveedor, monto, estado, referencia_externa, tarjeta_ultimos4)
  values (v_sol.id, p_proveedor, v_sol.precio, 'retenido',
          'SIM-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
          case when p_ultimos4 ~ '^[0-9]{4}$' then p_ultimos4 end);
  update solicitudes set estado = 'buscando' where id = v_sol.id;
end;
$$;

-- 3) Especialista acepta (atómico: el primero que acepta se la queda)
create or replace function public.aceptar_solicitud(p_solicitud_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cat int; v_filas int;
begin
  v_cat := especialista_aprobado_categoria();
  if v_cat is null then raise exception 'Debe ser especialista verificado'; end if;
  if exists (select 1 from solicitudes where especialista_id = auth.uid()
             and estado in ('aceptada','en_camino','en_atencion')) then
    raise exception 'Ya tiene una atención en curso';
  end if;
  update solicitudes s set especialista_id = auth.uid(), estado = 'aceptada', aceptada_en = now()
  from servicios sv
  where s.id = p_solicitud_id and sv.id = s.servicio_id
    and s.estado = 'buscando' and sv.categoria_id = v_cat;
  get diagnostics v_filas = row_count;
  if v_filas = 0 then raise exception 'La solicitud ya no está disponible'; end if;
end;
$$;

-- 4) Especialista actualiza el estado: aceptada -> en_camino -> en_atencion
create or replace function public.avanzar_estado(p_solicitud_id uuid)
returns public.estado_solicitud language plpgsql security definer set search_path = public as $$
declare v_sol solicitudes; v_nuevo public.estado_solicitud;
begin
  select * into v_sol from solicitudes where id = p_solicitud_id for update;
  if v_sol.id is null or v_sol.especialista_id is distinct from auth.uid() then
    raise exception 'Solicitud no encontrada';
  end if;
  v_nuevo := case v_sol.estado when 'aceptada' then 'en_camino'
                               when 'en_camino' then 'en_atencion' end;
  if v_nuevo is null then raise exception 'No se puede avanzar desde el estado actual'; end if;
  update solicitudes set estado = v_nuevo where id = v_sol.id;
  return v_nuevo;
end;
$$;

-- 5) Paciente confirma, califica y se libera el pago
create or replace function public.confirmar_y_calificar(
  p_solicitud_id uuid, p_estrellas int, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_sol solicitudes;
begin
  select * into v_sol from solicitudes where id = p_solicitud_id for update;
  if v_sol.id is null or v_sol.paciente_id <> auth.uid() then raise exception 'Solicitud no encontrada'; end if;
  if v_sol.estado not in ('en_camino','en_atencion') then
    raise exception 'Solo puede confirmar una atención en curso';
  end if;
  if p_estrellas not between 1 and 5 then raise exception 'Calificación inválida'; end if;
  update solicitudes set estado = 'finalizada', finalizada_en = now() where id = v_sol.id;
  update pagos set estado = 'liberado', liberado_en = now() where solicitud_id = v_sol.id;
  insert into calificaciones (solicitud_id, paciente_id, especialista_id, estrellas, comentario)
  values (v_sol.id, v_sol.paciente_id, v_sol.especialista_id, p_estrellas, nullif(trim(p_comentario), ''));
  perform set_config('app.rpc', 'on', true);
  update especialistas e set
    total_calificaciones = c.total, calificacion_promedio = c.prom
  from (select count(*) total, round(avg(estrellas)::numeric, 2) prom
        from calificaciones where especialista_id = v_sol.especialista_id) c
  where e.perfil_id = v_sol.especialista_id;
end;
$$;

-- 6) Cancelación
--    Paciente: antes de iniciar la atención -> cancelada y pago reembolsado.
--    Especialista: libera la solicitud, que vuelve a "buscando".
create or replace function public.cancelar_solicitud(p_solicitud_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_sol solicitudes;
begin
  select * into v_sol from solicitudes where id = p_solicitud_id for update;
  if v_sol.id is null then raise exception 'Solicitud no encontrada'; end if;
  if v_sol.paciente_id = auth.uid() then
    if v_sol.estado not in ('pendiente_pago','buscando','aceptada','en_camino') then
      raise exception 'La atención ya comenzó o está cerrada; contacte a soporte';
    end if;
    update solicitudes set estado = 'cancelada', cancelada_en = now(), cancelada_por = auth.uid()
    where id = v_sol.id;
    update pagos set estado = 'reembolsado', reembolsado_en = now()
    where solicitud_id = v_sol.id and estado = 'retenido';
  elsif v_sol.especialista_id = auth.uid() then
    if v_sol.estado not in ('aceptada','en_camino') then
      raise exception 'No se puede liberar la solicitud en este estado';
    end if;
    update solicitudes set estado = 'buscando', especialista_id = null, aceptada_en = null
    where id = v_sol.id;
  else
    raise exception 'Solicitud no encontrada';
  end if;
end;
$$;

-- Ubicación en vivo del especialista
create or replace function public.actualizar_ubicacion(p_lat double precision, p_lng double precision)
returns void language sql security definer set search_path = public as $$
  update especialistas set lat = p_lat, lng = p_lng, ubicacion_actualizada = now()
  where perfil_id = auth.uid();
$$;

-- Especialista envía sus datos y documentos a revisión
create or replace function public.enviar_a_revision(p_categoria_id int, p_registro_sis text)
returns void language plpgsql security definer set search_path = public as $$
declare v_faltan int;
begin
  select 4 - count(distinct tipo) into v_faltan from documentos_verificacion where especialista_id = auth.uid();
  if v_faltan > 0 then raise exception 'Faltan % documento(s)', v_faltan; end if;
  if coalesce(trim(p_registro_sis), '') = '' then raise exception 'Indique su N° de registro de prestador'; end if;
  perform set_config('app.rpc', 'on', true);
  update especialistas set categoria_id = p_categoria_id, registro_sis = trim(p_registro_sis),
         estado_verificacion = 'en_revision', motivo_rechazo = null
  where perfil_id = auth.uid() and estado_verificacion in ('sin_documentos','rechazado');
  if not found then raise exception 'Su cuenta ya está en revisión o aprobada'; end if;
end;
$$;

-- Administración: aprobar o rechazar especialista
create or replace function public.revisar_especialista(p_especialista_id uuid, p_aprobar boolean, p_motivo text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'No autorizado'; end if;
  update especialistas set
    estado_verificacion = case when p_aprobar then 'aprobado' else 'rechazado' end::public.estado_verificacion,
    motivo_rechazo = case when p_aprobar then null else coalesce(nullif(trim(p_motivo), ''), 'Documentación insuficiente') end,
    verificado_por = auth.uid(), verificado_en = now(),
    disponible = case when p_aprobar then disponible else false end
  where perfil_id = p_especialista_id;
end;
$$;

-- =====================================================================
-- Seguridad a nivel de fila (RLS)
-- =====================================================================
alter table public.configuracion enable row level security;
alter table public.perfiles enable row level security;
alter table public.categorias enable row level security;
alter table public.servicios enable row level security;
alter table public.especialistas enable row level security;
alter table public.documentos_verificacion enable row level security;
alter table public.solicitudes enable row level security;
alter table public.pagos enable row level security;
alter table public.mensajes enable row level security;
alter table public.calificaciones enable row level security;

-- configuracion
create policy "config lectura" on public.configuracion for select to authenticated using (true);
create policy "config admin" on public.configuracion for update to authenticated using (es_admin());

-- perfiles
create policy "perfil propio o relacionado" on public.perfiles for select to authenticated
  using (id = auth.uid() or es_admin() or comparte_solicitud(id));
create policy "perfil editar propio" on public.perfiles for update to authenticated
  using (id = auth.uid() or es_admin()) with check (id = auth.uid() or es_admin());

-- catálogo
create policy "categorias lectura" on public.categorias for select to authenticated using (activo or es_admin());
create policy "categorias admin" on public.categorias for all to authenticated using (es_admin()) with check (es_admin());
create policy "servicios lectura" on public.servicios for select to authenticated using (activo or es_admin());
create policy "servicios admin" on public.servicios for all to authenticated using (es_admin()) with check (es_admin());

-- especialistas
create policy "especialista lectura" on public.especialistas for select to authenticated
  using (perfil_id = auth.uid() or es_admin() or atencion_activa_con(perfil_id));
create policy "especialista editar propio" on public.especialistas for update to authenticated
  using (perfil_id = auth.uid() or es_admin()) with check (perfil_id = auth.uid() or es_admin());

-- documentos de verificación
create policy "documentos propios lectura" on public.documentos_verificacion for select to authenticated
  using (especialista_id = auth.uid() or es_admin());
create policy "documentos propios alta" on public.documentos_verificacion for insert to authenticated
  with check (especialista_id = auth.uid() and public.puede_editar_documentos());
create policy "documentos propios reemplazo" on public.documentos_verificacion for update to authenticated
  using (especialista_id = auth.uid() and public.puede_editar_documentos())
  with check (especialista_id = auth.uid());
create policy "documentos propios borrar" on public.documentos_verificacion for delete to authenticated
  using (especialista_id = auth.uid() and public.puede_editar_documentos());

-- solicitudes (solo lectura directa; las escrituras van por RPC)
create policy "solicitudes visibles" on public.solicitudes for select to authenticated
  using (
    paciente_id = auth.uid() or especialista_id = auth.uid() or es_admin()
    or (estado = 'buscando' and exists (
          select 1 from servicios sv where sv.id = servicio_id
          and sv.categoria_id = especialista_aprobado_categoria()))
  );

-- pagos
create policy "pagos visibles" on public.pagos for select to authenticated
  using (participa_en(solicitud_id) or es_admin());

-- mensajes
create policy "mensajes lectura" on public.mensajes for select to authenticated
  using (participa_en(solicitud_id) or es_admin());
create policy "mensajes envio" on public.mensajes for insert to authenticated
  with check (autor_id = auth.uid() and participa_en(solicitud_id));

-- calificaciones
create policy "calificaciones lectura" on public.calificaciones for select to authenticated
  using (paciente_id = auth.uid() or especialista_id = auth.uid() or es_admin());

-- Permisos de ejecución de RPC: solo usuarios autenticados
revoke execute on function public.crear_solicitud(int, text, double precision, double precision, text) from public, anon;
revoke execute on function public.pagar_solicitud_simulado(uuid, public.proveedor_pago, text) from public, anon;
revoke execute on function public.aceptar_solicitud(uuid) from public, anon;
revoke execute on function public.avanzar_estado(uuid) from public, anon;
revoke execute on function public.confirmar_y_calificar(uuid, int, text) from public, anon;
revoke execute on function public.cancelar_solicitud(uuid) from public, anon;
revoke execute on function public.actualizar_ubicacion(double precision, double precision) from public, anon;
revoke execute on function public.enviar_a_revision(int, text) from public, anon;
revoke execute on function public.revisar_especialista(uuid, boolean, text) from public, anon;
grant execute on function public.crear_solicitud(int, text, double precision, double precision, text) to authenticated;
grant execute on function public.pagar_solicitud_simulado(uuid, public.proveedor_pago, text) to authenticated;
grant execute on function public.aceptar_solicitud(uuid) to authenticated;
grant execute on function public.avanzar_estado(uuid) to authenticated;
grant execute on function public.confirmar_y_calificar(uuid, int, text) to authenticated;
grant execute on function public.cancelar_solicitud(uuid) to authenticated;
grant execute on function public.actualizar_ubicacion(double precision, double precision) to authenticated;
grant execute on function public.enviar_a_revision(int, text) to authenticated;
grant execute on function public.revisar_especialista(uuid, boolean, text) to authenticated;

-- =====================================================================
-- Almacenamiento de documentos (bucket privado)
-- Estructura: verificaciones/<uid_especialista>/<tipo>.<ext>
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('verificaciones', 'verificaciones', false, 10485760,
        array['image/jpeg','image/png','image/webp','image/heic','application/pdf'])
on conflict (id) do nothing;

create policy "verif subir propio" on storage.objects for insert to authenticated
  with check (bucket_id = 'verificaciones' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "verif actualizar propio" on storage.objects for update to authenticated
  using (bucket_id = 'verificaciones' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "verif leer propio o admin" on storage.objects for select to authenticated
  using (bucket_id = 'verificaciones' and ((storage.foldername(name))[1] = auth.uid()::text or public.es_admin()));
create policy "verif borrar propio" on storage.objects for delete to authenticated
  using (bucket_id = 'verificaciones' and (storage.foldername(name))[1] = auth.uid()::text);

-- =====================================================================
-- Tiempo real
-- =====================================================================
alter publication supabase_realtime add table public.solicitudes, public.mensajes, public.especialistas;

-- =====================================================================
-- Catálogo inicial (precios referenciales, editables desde el panel admin)
-- =====================================================================
insert into public.categorias (nombre, orden) values
  ('Enfermería', 1), ('Matronería', 2), ('Kinesiología', 3), ('Oftalmología', 4),
  ('Psicología', 5), ('Psiquiatría', 6), ('Nutrición', 7), ('Podología', 8);

insert into public.servicios (categoria_id, nombre, precio, icono, orden)
select c.id, s.nombre, s.precio, s.icono, s.orden from (values
  ('Enfermería',   'Inyección',                    15000, 'inyeccion', 1),
  ('Enfermería',   'Curación',                     20000, 'curacion',  2),
  ('Enfermería',   'Evaluación y chequeo',         15000, 'chequeo',   3),
  ('Matronería',   'Control prenatal',             25000, 'chequeo',   1),
  ('Matronería',   'Control de puerperio',         25000, 'chequeo',   2),
  ('Kinesiología', 'Kinesiología respiratoria',    25000, 'kine',      1),
  ('Kinesiología', 'Kinesiología motora',          25000, 'kine',      2),
  ('Oftalmología', 'Evaluación visual',            30000, 'ojo',       1),
  ('Psicología',   'Sesión de psicología',         35000, 'mente',     1),
  ('Psiquiatría',  'Consulta psiquiátrica',        50000, 'mente',     1),
  ('Nutrición',    'Evaluación nutricional',       25000, 'nutricion', 1),
  ('Podología',    'Atención podológica',          20000, 'pie',       1)
) as s(cat, nombre, precio, icono, orden)
join public.categorias c on c.nombre = s.cat;
