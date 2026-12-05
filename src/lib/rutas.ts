/**
 * Cálculo de rutas para dibujar el recorrido dentro de la app.
 *
 * Proveedores:
 *  - "osrm" (por defecto): servidor público de demostración de OSRM. No requiere clave,
 *    pero es solo para pruebas (límite aprox. 1 consulta por segundo, sin garantía de servicio).
 *  - "ors": OpenRouteService. Requiere clave gratuita (VITE_ORS_API_KEY). Recomendado para producción
 *    con bajo volumen; para alto volumen, evaluar Mapbox o Google Directions.
 *
 * Si el servicio falla, se devuelve una línea recta con un tiempo estimado, para que la app siga funcionando.
 */
import { distanciaKm, minutosEstimados } from './formato';
import type { Coordenadas } from './ubicacion';

export interface Ruta {
  puntos: [number, number][]; // [lat, lng]
  distanciaKm: number;
  minutos: number;
  aproximada: boolean; // true si es línea recta por falla del servicio
}

const PROVEEDOR = (import.meta.env.VITE_RUTAS_PROVEEDOR as string) || 'osrm';
const CLAVE_ORS = import.meta.env.VITE_ORS_API_KEY as string | undefined;

async function rutaOsrm(o: Coordenadas, d: Coordenadas): Promise<Ruta> {
  const url = `https://router.project-osrm.org/route/v1/driving/${o.lng},${o.lat};${d.lng},${d.lat}?overview=full&geometries=geojson`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`OSRM ${r.status}`);
  const j = await r.json();
  const ruta = j.routes?.[0];
  if (!ruta) throw new Error('Sin ruta');
  return {
    puntos: (ruta.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]),
    distanciaKm: ruta.distance / 1000,
    minutos: Math.max(1, Math.round(ruta.duration / 60)),
    aproximada: false,
  };
}

async function rutaOrs(o: Coordenadas, d: Coordenadas): Promise<Ruta> {
  if (!CLAVE_ORS) throw new Error('Falta VITE_ORS_API_KEY');
  const url = `https://api.openrouteservice.org/v2/directions/driving-car?api_key=${CLAVE_ORS}&start=${o.lng},${o.lat}&end=${d.lng},${d.lat}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`ORS ${r.status}`);
  const j = await r.json();
  const f = j.features?.[0];
  if (!f) throw new Error('Sin ruta');
  return {
    puntos: (f.geometry.coordinates as [number, number][]).map(([lng, lat]) => [lat, lng]),
    distanciaKm: f.properties.summary.distance / 1000,
    minutos: Math.max(1, Math.round(f.properties.summary.duration / 60)),
    aproximada: false,
  };
}

function lineaRecta(o: Coordenadas, d: Coordenadas): Ruta {
  const km = distanciaKm(o, d);
  return { puntos: [[o.lat, o.lng], [d.lat, d.lng]], distanciaKm: km, minutos: minutosEstimados(km), aproximada: true };
}

export async function calcularRuta(origen: Coordenadas, destino: Coordenadas): Promise<Ruta> {
  try {
    return PROVEEDOR === 'ors' ? await rutaOrs(origen, destino) : await rutaOsrm(origen, destino);
  } catch {
    return lineaRecta(origen, destino);
  }
}
