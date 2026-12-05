/** $15.000 */
export function clp(monto: number): string {
  return '$' + Math.round(monto).toLocaleString('es-CL');
}

/** 18-09-2026 */
export function fecha(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}-${mm}-${d.getFullYear()}`;
}

export function hora(iso: string): string {
  return new Date(iso).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
}

export function nombreCompleto(p?: { nombres?: string | null; apellidos?: string | null } | null): string {
  if (!p) return '';
  return [p.nombres, p.apellidos].filter(Boolean).join(' ').trim();
}

/** Limpia y da formato 12.345.678-9 */
export function formatearRut(valor: string): string {
  const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return limpio;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  return cuerpo.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + dv;
}

/** Valida RUT/RUN chileno con dígito verificador (módulo 11). */
export function rutValido(valor: string): boolean {
  const limpio = valor.replace(/[^0-9kK]/g, '').toUpperCase();
  if (limpio.length < 2) return false;
  const cuerpo = limpio.slice(0, -1);
  const dv = limpio.slice(-1);
  if (!/^\d+$/.test(cuerpo)) return false;
  let suma = 0;
  let mult = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const res = 11 - (suma % 11);
  const esperado = res === 11 ? '0' : res === 10 ? 'K' : String(res);
  return dv === esperado;
}

/** Celular chileno: +56 9 XXXX XXXX */
export function celularValido(valor: string): boolean {
  const d = valor.replace(/\D/g, '');
  return /^(56)?9\d{8}$/.test(d);
}

export function normalizarCelular(valor: string): string {
  const d = valor.replace(/\D/g, '');
  const local = d.startsWith('56') ? d.slice(2) : d;
  return '+56' + local;
}

/** Distancia en km entre dos coordenadas (Haversine). */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Tiempo estimado en minutos, asumiendo ~25 km/h en ciudad y un factor de ruta de 1,3. */
export function minutosEstimados(km: number): number {
  return Math.max(1, Math.round(((km * 1.3) / 25) * 60));
}
