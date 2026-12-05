# Pagos: del modo simulado a una pasarela real

## Cómo funciona hoy (simulado)

1. El paciente crea la solicitud (`crear_solicitud`), que queda en `pendiente_pago`.
2. Elige un medio: **tarjeta, Mercado Pago, Webpay o Flow**. Todos usan `pagar_solicitud_simulado`, que:
   - crea un registro en `pagos` con estado `retenido`, el proveedor elegido y una referencia `SIM-…`;
   - cambia la solicitud a `buscando`.
3. Cuando el paciente confirma y califica (`confirmar_y_calificar`), el pago pasa a `liberado`.
4. Si el paciente cancela antes de iniciar la atención (`cancelar_solicitud`), pasa a `reembolsado`.

El interruptor general es `configuracion.pagos_simulados` (hoy `true`).

## Pasos para pasar a producción

Las credenciales de la pasarela **nunca** van en la app: se guardan como *secrets* de Supabase y solo las usan las Edge Functions.

1. **Cuenta comercial** en la pasarela elegida (Mercado Pago, Transbank Webpay o Flow) y credenciales de prueba (sandbox).
2. **Edge Function `crear-pago`**:
   - recibe `solicitud_id` del usuario autenticado;
   - lee el monto desde la base de datos (nunca desde la app);
   - crea la transacción en la pasarela con una URL de retorno a la app y una URL de notificación (webhook);
   - devuelve la URL de pago, a la que la app redirige.
3. **Edge Function `webhook-pago`**:
   - valida la firma o consulta la transacción en la pasarela;
   - si el pago fue aprobado, inserta en `pagos` (`estado = 'retenido'`, `referencia_externa` = id de la pasarela) y cambia la solicitud a `buscando`.
4. **Retención y liberación**: hay dos modelos posibles. Su elección debe definirse con la pasarela:
   - **Cobro inmediato y pago diferido al especialista**: la plataforma recibe el dinero y lo transfiere al especialista cuando la atención se confirma. «Liberado» significa *habilitado para transferir al especialista*. Es el modelo más simple de integrar.
   - **Preautorización y captura**: se reserva el monto en la tarjeta y se captura al confirmar. No todas las pasarelas ni todos los medios lo permiten.
5. **Reembolsos**: al cancelar, una Edge Function llama a la API de devolución de la pasarela.
6. **En la app**: en `src/lib/pagos/index.ts`, reemplazar `pagoSimulado` por una llamada a `crear-pago` y abrir la URL devuelta (en móvil, con `@capacitor/browser`).
7. Ejecutar `update configuracion set pagos_simulados = false;`.

## Boletas

El comprobante PDF actual es **interno**. Para emitir boletas electrónicas válidas ante el SII se debe integrar un proveedor de facturación electrónica autorizado y definir quién emite la boleta (la plataforma por su comisión, el especialista por su servicio o ambos). Conviene definirlo con su contador.
