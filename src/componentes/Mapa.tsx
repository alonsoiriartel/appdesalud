import { useEffect, useRef } from 'react';
import { MapContainer, Polyline, TileLayer, useMap } from 'react-leaflet';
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

function htmlIcono(p: PuntoMapa): string {
  return p.tipo === 'casa'
    ? `<div class="marcador-casa"><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/></svg></div><div class="marcador-punto"></div>`
    : `<div class="marcador-persona">${p.foto ? `<img src="${encodeURI(p.foto)}" alt="" />` : p.etiqueta ?? ''}</div><div class="marcador-punto"></div>`;
}

/** Marcador que se desliza suavemente a su nueva posición en lugar de saltar. */
function MarcadorSuave({ punto }: { punto: PuntoMapa }) {
  const mapa = useMap();
  const marcador = useRef<L.Marker | null>(null);
  const animacion = useRef<number>(0);
  const html = htmlIcono(punto);

  useEffect(() => {
    const m = L.marker([punto.pos.lat, punto.pos.lng], {
      icon: L.divIcon({ html, className: 'marcador', iconSize: [50, 61], iconAnchor: [25, 61] }),
    }).addTo(mapa);
    marcador.current = m;
    return () => { cancelAnimationFrame(animacion.current); m.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa]);

  useEffect(() => {
    marcador.current?.setIcon(L.divIcon({ html, className: 'marcador', iconSize: [50, 61], iconAnchor: [25, 61] }));
  }, [html]);

  useEffect(() => {
    const m = marcador.current;
    if (!m) return;
    const desde = m.getLatLng();
    const hasta = L.latLng(punto.pos.lat, punto.pos.lng);
    if (desde.equals(hasta)) return;
    // Saltos muy grandes (más de 2 km) no se animan
    if (desde.distanceTo(hasta) > 2000) { m.setLatLng(hasta); return; }
    cancelAnimationFrame(animacion.current);
    const inicio = performance.now();
    const duracion = 900;
    const paso = (t: number) => {
      const k = Math.min(1, (t - inicio) / duracion);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // suavizado
      m.setLatLng([desde.lat + (hasta.lat - desde.lat) * e, desde.lng + (hasta.lng - desde.lng) * e]);
      if (k < 1) animacion.current = requestAnimationFrame(paso);
    };
    animacion.current = requestAnimationFrame(paso);
  }, [punto.pos.lat, punto.pos.lng]);

  return null;
}

function Encuadre({ puntos, centro, ruta, margenInferior }: { puntos: PuntoMapa[]; centro?: Coordenadas | null; ruta?: [number, number][] | null; margenInferior: number }) {
  const mapa = useMap();
  // La cámara solo se reencuadra cuando aparece o desaparece un punto o la ruta, o hay un
  // desplazamiento grande; así el mapa no "salta" con cada actualización de ubicación.
  const clave = puntos.map((p) => `${p.id}:${p.pos.lat.toFixed(2)},${p.pos.lng.toFixed(2)}`).join('|') + `|${ruta && ruta.length > 1 ? 'r' : ''}`;
  const primera = useRef(true);
  useEffect(() => {
    const animar = !primera.current;
    primera.current = false;
    if (centro) { mapa.flyTo([centro.lat, centro.lng], 16, { duration: 0.8 }); return; }
    if (puntos.length === 1) mapa.flyTo([puntos[0].pos.lat, puntos[0].pos.lng], 15, { animate: animar, duration: 0.8 });
    else if (puntos.length > 1) {
      const todos = [...puntos.map((p) => [p.pos.lat, p.pos.lng] as [number, number]), ...(ruta ?? [])];
      // Margen inferior mayor porque el panel de información tapa la parte baja del mapa
      const opciones = { paddingTopLeft: [50, 110] as [number, number], paddingBottomRight: [50, margenInferior] as [number, number], maxZoom: 17 };
      if (animar) mapa.flyToBounds(L.latLngBounds(todos), { ...opciones, duration: 0.8 });
      else mapa.fitBounds(L.latLngBounds(todos), opciones);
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
      <MapContainer center={[inicial.lat, inicial.lng]} zoom={14} zoomControl={false} attributionControl
        zoomSnap={0.25} wheelPxPerZoomLevel={90} inertia>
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
        {puntos.map((p) => <MarcadorSuave key={p.id} punto={p} />)}
        <Encuadre puntos={puntos} centro={centro} ruta={ruta} margenInferior={margenInferior} />
      </MapContainer>
    </div>
  );
}
