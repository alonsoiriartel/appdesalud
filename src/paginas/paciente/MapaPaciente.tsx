import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MdBackspace, MdCall, MdChat, MdMyLocation } from 'react-icons/md';
import { nombreCompleto } from '../../lib/formato';
import { CENTRO_DEFECTO, obtenerUbicacion, type Coordenadas } from '../../lib/ubicacion';
import { TEXTO_ESTADO } from '../../lib/tipos';
import { useEspecialistaEnVivo, usePerfil, useRuta, useSolicitud } from '../../lib/hooks';
import { Mapa, type PuntoMapa } from '../../componentes/Mapa';
import { Cargando, llamarSOS } from '../../componentes/Comunes';
import { Avatar } from '../../componentes/Avatar';
import { useFotoUrl } from '../../lib/fotos';

/** Seguimiento en mapa del especialista (Figma: "Mapa paciente"). */
export default function MapaPaciente() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { solicitud } = useSolicitud(id);
  const perfilEsp = usePerfil(solicitud?.especialista_id);
  const esp = useEspecialistaEnVivo(solicitud?.especialista_id);
  const [centro, setCentro] = useState<Coordenadas | null>(null);

  // Recorrido del especialista hasta el domicilio, dibujado en la app
  const enTrayecto = solicitud?.estado === 'aceptada' || solicitud?.estado === 'en_camino';
  const origenRuta = enTrayecto && esp?.lat != null && esp?.lng != null ? { lat: esp.lat, lng: esp.lng } : null;
  const destinoRuta = enTrayecto && solicitud?.lat != null && solicitud?.lng != null ? { lat: solicitud.lat, lng: solicitud.lng } : null;
  const ruta = useRuta(origenRuta, destinoRuta);
  const fotoEsp = useFotoUrl(perfilEsp?.avatar_url);

  useEffect(() => {
    if (solicitud && !['aceptada', 'en_camino', 'en_atencion'].includes(solicitud.estado)) {
      navegar(`/atencion/${solicitud.id}`, { replace: true });
    }
  }, [solicitud, navegar]);

  if (!solicitud) return <Cargando />;

  const casa = solicitud.lat != null && solicitud.lng != null ? { lat: solicitud.lat, lng: solicitud.lng } : null;
  const posEsp = esp?.lat != null && esp?.lng != null ? { lat: esp.lat, lng: esp.lng } : null;
  const puntos: PuntoMapa[] = [];
  if (casa) puntos.push({ id: 'casa', pos: casa, tipo: 'casa' });
  if (posEsp) puntos.push({ id: 'esp', pos: posEsp, tipo: 'persona', etiqueta: (perfilEsp?.nombres?.[0] ?? 'E').toUpperCase(), foto: fotoEsp });
  const minutos = ruta?.minutos ?? null;

  async function centrar() {
    try { setCentro(await obtenerUbicacion()); } catch { if (casa) setCentro({ ...casa }); }
  }

  return (
    <>
      <Mapa puntos={puntos} centro={centro} inicial={casa ?? CENTRO_DEFECTO} ruta={ruta?.puntos} rutaAproximada={ruta?.aproximada} margenInferior={330} />
      <div className="mapa-capa">
        <button className="boton-mapa izq" onClick={() => navegar(`/atencion/${solicitud.id}`)} aria-label="Volver"><MdBackspace /></button>
        <button className="boton-mapa der" onClick={llamarSOS} aria-label="Emergencia SOS">SOS</button>
        <div className="panel-mapa" style={{ background: 'transparent', boxShadow: 'none', padding: 0 }}>
          <button className="centrar-ubicacion" onClick={centrar}><MdMyLocation /> Centrar mi ubicación</button>
          <div className="tarjeta-panel" style={{ padding: '18px 22px' }}>
            <p className="semi" style={{ margin: 0, fontSize: 14 }}>Especialista:</p>
            <div className="fila" style={{ margin: '6px 0' }}>
              <Avatar ruta={perfilEsp?.avatar_url} tamano={36} />
              <span className="semi" style={{ fontSize: 12 }}>{nombreCompleto(perfilEsp) || '...'}</span>
            </div>
            <p style={{ fontSize: 11, margin: '4px 0 8px' }}>
              {solicitud.estado === 'en_atencion' ? 'El especialista llegó a tu domicilio'
                : minutos != null ? <>Tiempo estimado de llegada: <span className="texto-verde">{minutos} min</span>{ruta && <span className="texto-suave"> · {ruta.distanciaKm.toFixed(1)} km</span>}</>
                : TEXTO_ESTADO[solicitud.estado]}
            </p>
            <div className="columna" style={{ gap: 8 }}>
              <div className="fila">
                <MdChat color="var(--azul)" size={22} />
                <Link className="boton-mini azul" style={{ height: 19, fontSize: 10 }} to={`/chat/${solicitud.id}`}>Chat con el especialista</Link>
              </div>
              {perfilEsp?.celular && (
                <div className="fila">
                  <MdCall color="var(--verde)" size={22} />
                  <a className="boton-mini azul" style={{ height: 19, fontSize: 10 }} href={`tel:${perfilEsp.celular}`}>Llamar a especialista</a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
