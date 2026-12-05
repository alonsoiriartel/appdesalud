import { useEffect } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { Coordenadas } from '../lib/ubicacion';

export interface PuntoMapa {
  id: string;
  pos: Coordenadas;
  tipo: 'casa' | 'persona';
  etiqueta?: string;
  foto?: string | null; // URL de la foto de perfil (marcadores de persona)
}

function icono(p: PuntoMapa) {
  const html = p.tipo === 'casa'
    ? `<div class="marcador-casa"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg></div><div class="marcador-punto"></div>`
    : `<div class="marcador-persona">${p.foto ? `<img src="${encodeURI(p.foto)}" alt="" />` : p.etiqueta ?? ''}</div><div class="marcador-punto"></div>`;
  return L.divIcon({ html, className: '', iconSize: [50, 61], iconAnchor: [25, 61] });
}

function Encuadre({ puntos, centro, ruta, margenInferior }: { puntos: PuntoMapa[]; centro?: Coordenadas | null; ruta?: [number, number][] | null; margenInferior: number }) {
  const mapa = useMap();
  const clave = puntos.map((p) => `${p.pos.lat.toFixed(3)},${p.pos.lng.toFixed(3)}`).join('|') + `|${ruta?.length ?? 0}`;
  useEffect(() => {
    if (centro) { mapa.setView([centro.lat, centro.lng], 16); return; }
    if (puntos.length === 1) mapa.setView([puntos[0].pos.lat, puntos[0].pos.lng], 15);
    else if (puntos.length > 1) {
      const todos = [...puntos.map((p) => [p.pos.lat, p.pos.lng] as [number, number]), ...(ruta ?? [])];
      // Margen inferior mayor porque el panel de información tapa la parte baja del mapa
      mapa.fitBounds(L.latLngBounds(todos), { paddingTopLeft: [50, 110], paddingBottomRight: [50, margenInferior], maxZoom: 17 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, centro?.lat, centro?.lng]);
  return null;
}

export function Mapa({ puntos, centro, inicial, ruta, rutaAproximada, margenInferior = 300 }: {
  puntos: PuntoMapa[]; centro?: Coordenadas | null; inicial: Coordenadas;
  ruta?: [number, number][] | null; rutaAproximada?: boolean;
  /** Alto en px que tapa el panel inferior, para que la ruta quede visible sobre él. */
  margenInferior?: number;
}) {
  return (
    <div className="mapa-completo">
      <MapContainer center={[inicial.lat, inicial.lng]} zoom={14} zoomControl={false} attributionControl>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />
        {ruta && ruta.length > 1 && (
          <>
            <Polyline positions={ruta} pathOptions={{ color: '#ffffff', weight: 10, opacity: 0.9 }} />
            <Polyline positions={ruta} pathOptions={{ color: '#2962ff', weight: 6, opacity: 0.95, dashArray: rutaAproximada ? '8 10' : undefined }} />
          </>
        )}
        {puntos.map((p) => (
          <Marker key={p.id} position={[p.pos.lat, p.pos.lng]} icon={icono(p)} />
        ))}
        <Encuadre puntos={puntos} centro={centro} ruta={ruta} margenInferior={margenInferior} />
      </MapContainer>
    </div>
  );
}
