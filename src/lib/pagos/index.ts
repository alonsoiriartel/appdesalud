/**
 * Capa de pagos.
 *
 * La app nunca procesa ni guarda datos completos de tarjetas. Cada pasarela
 * implementa la misma interfaz; hoy todas funcionan en MODO SIMULADO, que
 * retiene el pago en la base de datos sin cobrar dinero real.
 *
 * Para pasar a producción con una pasarela real ver docs/PAGOS.md:
 *  1. Una Edge Function crea el cobro en la pasarela (con las credenciales
 *     secretas guardadas en Supabase, nunca en la app).
 *  2. La app redirige al usuario al checkout de la pasarela.
 *  3. La pasarela confirma por webhook a otra Edge Function, que registra el
 *     pago como "retenido" y pasa la solicitud a "buscando".
 *  4. Se desactiva configuracion.pagos_simulados.
 */
import { supabase } from '../supabase';
import type { ProveedorPago } from '../tipos';

export interface DatosTarjeta {
  numero: string;
  vencimiento: string; // MM/AA
  cvv: string;
}

export interface Pasarela {
  id: ProveedorPago;
  nombre: string;
  descripcion: string;
  /** true si el usuario ingresa la tarjeta en la app (solo en modo simulado). */
  pideTarjeta: boolean;
  pagar(solicitudId: string, tarjeta?: DatosTarjeta): Promise<void>;
}

async function pagoSimulado(solicitudId: string, proveedor: ProveedorPago, tarjeta?: DatosTarjeta) {
  // Simula la demora de la pasarela
  await new Promise((r) => setTimeout(r, 1200));
  const ultimos4 = tarjeta ? tarjeta.numero.replace(/\D/g, '').slice(-4) : null;
  const { error } = await supabase.rpc('pagar_solicitud_simulado', {
    p_solicitud_id: solicitudId,
    p_proveedor: proveedor,
    p_ultimos4: ultimos4,
  });
  if (error) throw error;
}

export const PASARELAS: Pasarela[] = [
  {
    id: 'simulado',
    nombre: 'Tarjeta de crédito o débito',
    descripcion: 'Pago con tarjeta (modo de prueba)',
    pideTarjeta: true,
    pagar: (id, t) => pagoSimulado(id, 'simulado', t),
  },
  {
    id: 'mercadopago',
    nombre: 'Mercado Pago',
    descripcion: 'Tarjetas, saldo Mercado Pago y más',
    pideTarjeta: false,
    pagar: (id) => pagoSimulado(id, 'mercadopago'),
  },
  {
    id: 'webpay',
    nombre: 'Webpay',
    descripcion: 'Transbank: crédito, débito y prepago',
    pideTarjeta: false,
    pagar: (id) => pagoSimulado(id, 'webpay'),
  },
  {
    id: 'flow',
    nombre: 'Flow',
    descripcion: 'Webpay, Servipag, Mach, Khipu y otros',
    pideTarjeta: false,
    pagar: (id) => pagoSimulado(id, 'flow'),
  },
];

export const NOMBRE_PROVEEDOR: Record<ProveedorPago, string> = {
  simulado: 'Tarjeta (prueba)',
  mercadopago: 'Mercado Pago',
  webpay: 'Webpay',
  flow: 'Flow',
};

/** Algoritmo de Luhn para validar el número de tarjeta. */
export function tarjetaValida(numero: string): boolean {
  const d = numero.replace(/\D/g, '');
  if (d.length < 13 || d.length > 19) return false;
  let suma = 0;
  let doble = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (doble) { n *= 2; if (n > 9) n -= 9; }
    suma += n;
    doble = !doble;
  }
  return suma % 10 === 0;
}

export function vencimientoValido(v: string): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return false;
  const mes = Number(m[1]);
  const anio = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return false;
  const fin = new Date(anio, mes, 1);
  return fin > new Date();
}

export function formatearNumeroTarjeta(v: string): string {
  return v.replace(/\D/g, '').slice(0, 16).replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatearVencimiento(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? d.slice(0, 2) + '/' + d.slice(2) : d;
}
