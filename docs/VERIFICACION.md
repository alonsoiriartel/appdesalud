# Verificación de especialistas

## Hoy: revisión manual

1. El especialista sube cédula (frente y reverso), una **selfie** y su **título**. Indica además su especialidad y su N° en el Registro Nacional de Prestadores Individuales de Salud.
2. Los archivos quedan en el bucket privado `verificaciones/<id>/`.
3. El administrador, en **Panel → Verificaciones**:
   - compara la selfie con la foto de la cédula;
   - confirma que el nombre y el RUN coinciden en cédula, título y registro;
   - consulta el registro en <https://rnpi.superdesalud.gob.cl/> y verifica que esté habilitado para la especialidad;
   - **aprueba** o **rechaza**, indicando el motivo.

Un especialista no aprobado no puede ver ni aceptar solicitudes; la base de datos lo impide aunque se manipule la app.

## Próximo paso: verificación automática

La tabla `especialistas` tiene el campo `verificacion_automatica` (JSON), reservado para guardar el resultado de un servicio externo.

Flujo recomendado:

1. **Servicio de verificación de identidad** con lectura de la cédula chilena, prueba de vida (*liveness*) y comparación facial entre la selfie y la cédula. Hay proveedores con cobertura en Chile, como Didit y Sovos. También pueden evaluarse Truora, MetaMap o Veriff; compare precio por verificación y la posibilidad de contrastar con el Registro Civil.
2. **Edge Function `verificar-identidad`**: envía los documentos al proveedor, recibe el resultado (vía webhook) y lo guarda en `verificacion_automatica`.
3. **Registro de Prestadores**: validar automáticamente el RUN contra el registro de la Superintendencia, si hay un medio oficial disponible; si no, mantener esta revisión de forma manual.
4. **Regla de aprobación**: aprobar automáticamente solo si identidad, prueba de vida y registro son positivos; cualquier duda queda «en revisión» para un humano. Se recomienda mantener siempre la revisión humana del título.

> La biometría facial es un dato sensible. Antes de activarla, informe y pida consentimiento explícito en los términos y en la pantalla de verificación, y defina por cuánto tiempo se guardarán las imágenes.
