import { Geolocation } from '@capacitor/geolocation';

export interface Coordenadas { lat: number; lng: number }

/** Centro por defecto: Santiago de Chile */
export const CENTRO_DEFECTO: Coordenadas = { lat: -33.4489, lng: -70.6693 };

export async function obtenerUbicacion(): Promise<Coordenadas> {
  const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

/** Observa la posición; devuelve una función para detener la observación. */
export async function observarUbicacion(cb: (c: Coordenadas) => void): Promise<() => void> {
  const id = await Geolocation.watchPosition({ enableHighAccuracy: true, timeout: 20000 }, (pos) => {
    if (pos) cb({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  });
  return () => { Geolocation.clearWatch({ id }); };
}

/** Enlaces de navegación externa (Google Maps / Waze). */
export function enlaceGoogleMaps(c: Coordenadas): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}&travelmode=driving`;
}
export function enlaceWaze(c: Coordenadas): string {
  return `https://waze.com/ul?ll=${c.lat},${c.lng}&navigate=yes`;
}
