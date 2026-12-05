export type Rol = 'paciente' | 'especialista' | 'admin';
export type EstadoVerificacion = 'sin_documentos' | 'en_revision' | 'aprobado' | 'rechazado';
export type EstadoSolicitud =
  | 'pendiente_pago' | 'buscando' | 'aceptada' | 'en_camino' | 'en_atencion' | 'finalizada' | 'cancelada';
export type EstadoPago = 'retenido' | 'liberado' | 'reembolsado' | 'fallido';
export type ProveedorPago = 'simulado' | 'mercadopago' | 'flow' | 'webpay';
export type TipoDocumento = 'cedula_frontal' | 'cedula_reverso' | 'selfie' | 'titulo';

export interface Perfil {
  id: string;
  rol: Rol;
  nombres: string;
  apellidos: string;
  email: string | null;
  celular: string | null;
  rut: string | null;
  avatar_url: string | null;
}

export interface Categoria { id: number; nombre: string; orden: number; activo: boolean }

export interface Servicio {
  id: number;
  categoria_id: number;
  nombre: string;
  descripcion: string | null;
  precio: number;
  icono: string;
  activo: boolean;
  orden: number;
}

export interface Especialista {
  perfil_id: string;
  categoria_id: number | null;
  registro_sis: string | null;
  estado_verificacion: EstadoVerificacion;
  motivo_rechazo: string | null;
  disponible: boolean;
  lat: number | null;
  lng: number | null;
  ubicacion_actualizada: string | null;
  calificacion_promedio: number;
  total_calificaciones: number;
}

export interface Pago {
  id: string;
  solicitud_id: string;
  proveedor: ProveedorPago;
  monto: number;
  estado: EstadoPago;
  referencia_externa: string | null;
  tarjeta_ultimos4: string | null;
  creado_en: string;
  liberado_en: string | null;
}

export interface Solicitud {
  id: string;
  paciente_id: string;
  especialista_id: string | null;
  servicio_id: number;
  precio: number;
  direccion: string;
  lat: number | null;
  lng: number | null;
  notas: string | null;
  estado: EstadoSolicitud;
  creada_en: string;
  aceptada_en: string | null;
  finalizada_en: string | null;
  cancelada_en: string | null;
  servicio?: Pick<Servicio, 'id' | 'nombre' | 'icono' | 'categoria_id'> & { categoria?: { nombre: string } | null };
  pago?: Pago | null;
}

export interface Mensaje { id: string; solicitud_id: string; autor_id: string; texto: string; creado_en: string }

export const ESTADOS_ACTIVOS: EstadoSolicitud[] = ['buscando', 'aceptada', 'en_camino', 'en_atencion'];

export const TEXTO_ESTADO: Record<EstadoSolicitud, string> = {
  pendiente_pago: 'Pendiente de pago',
  buscando: 'Buscando...',
  aceptada: '¡Especialista asignado!',
  en_camino: '¡En camino!',
  en_atencion: 'En atención',
  finalizada: 'Finalizado y pagado',
  cancelada: 'Cancelado',
};

export const TEXTO_PAGO: Record<EstadoPago, string> = {
  retenido: 'Pago retenido',
  liberado: 'Pago liberado',
  reembolsado: 'Pago reembolsado',
  fallido: 'Pago fallido',
};

/** Selección estándar de una solicitud con su servicio, categoría y pago. */
export const SELECT_SOLICITUD =
  '*, servicio:servicios(id, nombre, icono, categoria_id, categoria:categorias(nombre)), pago:pagos(*)';
