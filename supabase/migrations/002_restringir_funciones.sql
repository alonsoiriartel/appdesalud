-- Las funciones auxiliares de RLS solo las ejecutan usuarios autenticados;
-- las funciones de trigger no deben poder invocarse por la API.
revoke execute on function public.es_admin() from public, anon;
revoke execute on function public.especialista_aprobado_categoria() from public, anon;
revoke execute on function public.comparte_solicitud(uuid) from public, anon;
revoke execute on function public.atencion_activa_con(uuid) from public, anon;
revoke execute on function public.puede_editar_documentos() from public, anon;
revoke execute on function public.participa_en(uuid) from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.especialista_aprobado_categoria() to authenticated;
grant execute on function public.comparte_solicitud(uuid) to authenticated;
grant execute on function public.atencion_activa_con(uuid) to authenticated;
grant execute on function public.puede_editar_documentos() to authenticated;
grant execute on function public.participa_en(uuid) to authenticated;
revoke execute on function public.crear_perfil_nuevo_usuario() from public, anon, authenticated;
revoke execute on function public.proteger_rol() from public, anon, authenticated;
revoke execute on function public.proteger_especialista() from public, anon, authenticated;
