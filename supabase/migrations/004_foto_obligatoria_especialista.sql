-- 004 — El especialista debe tener foto de perfil para aceptar atenciones
create or replace function public.aceptar_solicitud(p_solicitud_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_cat int; v_filas int;
begin
  v_cat := especialista_aprobado_categoria();
  if v_cat is null then raise exception 'Debe ser especialista verificado'; end if;
  if (select avatar_url from perfiles where id = auth.uid()) is null then
    raise exception 'Debe agregar su foto de perfil para aceptar atenciones';
  end if;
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
