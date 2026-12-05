import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MdBadge, MdCall, MdChat, MdDirectionsCar, MdMyLocation, MdNavigation } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { clp, nombreCompleto } from '../../lib/formato';
import { CENTRO_DEFECTO, enlaceGoogleMaps, enlaceWaze, obtenerUbicacion, observarUbicacion, type Coordenadas } from '../../lib/ubicacion';
import { TEXTO_ESTADO, TEXTO_PAGO } from '../../lib/tipos';
import { usePerfil, useRuta, useSolicitud } from '../../lib/hooks';
import { Mapa, type PuntoMapa } from '../../componentes/Mapa';
import { Aviso, Cargando, Modal, NavInferior, llamarSOS } from '../../componentes/Comunes';
import { Carnet } from './Carnet';
import { Avatar } from '../../componentes/Avatar';
import { useFotoUrl } from '../../lib/fotos';
import { useSesion } from '../../contexto/Sesion';
import { confirmar, notificar } from '../../lib/dialogos';

const SIGUIENTE: Record<string, string> = {
  aceptada: 'Voy en camino',
  en_camino: 'Llegué: iniciar atención',
};

/** Atención en curso para el especialista (Figma: "Mapa especialista 2"). */
export default function AtencionEspecialista() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { solicitud, recargar } = useSolicitud(id);
  const paciente = usePerfil(solicitud?.paciente_id);
  const { perfil } = useSesion();
  const miFoto = useFotoUrl(perfil?.avatar_url);
  const [yo, setYo] = useState<Coordenadas | null>(null);
  const [centro, setCentro] = useState<Coordenadas | null>(null);
  const [verCarnet, setVerCarnet] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const ultimoEnvio = useRef(0);

  // Comparte su ubicación mientras la atención está activa
  useEffect(() => {
    let detener: (() => void) | undefined;
    observarUbicacion((c) => {
      setYo(c);
      if (Date.now() - ultimoEnvio.current > 8000) {
        ultimoEnvio.current = Date.now();
        supabase.rpc('actualizar_ubicacion', { p_lat: c.lat, p_lng: c.lng });
      }
    }).then((f) => { detener = f; }).catch(() => setError('Active el GPS para compartir su ubicación con el paciente.'));
    return () => detener?.();
  }, []);

  // Ruta dibujada en la app mientras el especialista se dirige al domicilio
  const destino = solicitud?.lat != null && solicitud?.lng != null ? { lat: solicitud.lat, lng: solicitud.lng } : null;
  const enTrayecto = solicitud?.estado === 'aceptada' || solicitud?.estado === 'en_camino';
  const ruta = useRuta(enTrayecto ? yo : null, enTrayecto ? destino : null);

  useEffect(() => {
    if (solicitud?.estado === 'finalizada') navegar(`/recibo/${solicitud.id}`, { replace: true });
  }, [solicitud, navegar]);

  if (!solicitud) return <Cargando />;

  const casa = solicitud.lat != null && solicitud.lng != null ? { lat: solicitud.lat, lng: solicitud.lng } : null;
  const puntos: PuntoMapa[] = [];
  if (casa) puntos.push({ id: 'casa', pos: casa, tipo: 'casa' });
  if (yo) puntos.push({ id: 'yo', pos: yo, tipo: 'persona', etiqueta: 'Tú', foto: miFoto });
  const activa = ['aceptada', 'en_camino', 'en_atencion'].includes(solicitud.estado);
  const liberada = solicitud.estado === 'buscando' || solicitud.especialista_id === null;

  async function avanzar() {
    setOcupado(true); setError('');
    const { error } = await supabase.rpc('avanzar_estado', { p_solicitud_id: solicitud!.id });
    setOcupado(false);
    if (error) setError(mensajeError(error));
    else { notificar(solicitud!.estado === 'aceptada' ? 'El paciente sabe que vas en camino' : 'Atención iniciada'); recargar(); }
  }

  async function liberar() {
    if (!(await confirmar({ titulo: '¿Liberar esta solicitud?', mensaje: 'Volverá a quedar disponible para otro especialista.', aceptar: 'Liberar', peligro: true }))) return;
    const { error } = await supabase.rpc('cancelar_solicitud', { p_solicitud_id: solicitud!.id });
    if (error) setError(mensajeError(error)); else navegar('/', { replace: true });
  }

  return (
    <>
      <Mapa puntos={puntos} centro={centro} inicial={casa ?? CENTRO_DEFECTO} ruta={ruta?.puntos} rutaAproximada={ruta?.aproximada} margenInferior={580} />
      <div className="mapa-capa">
        <button className="boton-mapa der" onClick={llamarSOS} aria-label="Emergencia SOS">SOS</button>
        <div className="panel-mapa con-nav" style={{ background: 'transparent', boxShadow: 'none', padding: 0 }}>
          <button className="centrar-ubicacion" onClick={async () => { try { setCentro(await obtenerUbicacion()); } catch { /* sin gps */ } }}>
            <MdMyLocation /> Centrar mi ubicación
          </button>
          <div className="tarjeta-panel" style={{ padding: '18px 22px' }}>
            {liberada || solicitud.estado === 'cancelada' ? (
              <div className="columna centro">
                <Aviso tipo="alerta">{solicitud.estado === 'cancelada' ? 'El paciente canceló la atención.' : 'Esta solicitud ya no está asignada a usted.'}</Aviso>
                <Link className="boton" to="/">Volver al inicio</Link>
              </div>
            ) : (
              <>
                <div className="fila entre" style={{ alignItems: 'flex-start' }}>
                  <p className="semi" style={{ margin: 0, fontSize: 14 }}>Paciente:</p>
                  <span className="insignia azul">{TEXTO_ESTADO[solicitud.estado]}</span>
                </div>
                <div className="fila" style={{ margin: '6px 0' }}>
                  <Avatar ruta={paciente?.avatar_url} tamano={40} alt={`Foto de ${nombreCompleto(paciente)}`} />
                  <span className="semi" style={{ fontSize: 12 }}>{nombreCompleto(paciente) || '...'}</span>
                </div>
                <p style={{ fontSize: 11, margin: '2px 0' }}>Dirección: {solicitud.direccion}</p>
                <p style={{ fontSize: 11, margin: '2px 0 8px' }}>
                  Servicio solicitado: {solicitud.servicio?.nombre} · <span className="texto-verde semi">{clp(solicitud.precio)}</span>
                  {solicitud.pago && <> · {TEXTO_PAGO[solicitud.pago.estado]}</>}
                </p>
                <div className="fila" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                  <Link className="boton-mini azul" to={`/chat/${solicitud.id}`}><MdChat /> Chat</Link>
                  {paciente?.celular && <a className="boton-mini verde" href={`tel:${paciente.celular}`}><MdCall /> Llamar</a>}
                  <button className="boton-mini" onClick={() => setVerCarnet(true)}><MdBadge /> Carnet</button>
                </div>
                {enTrayecto && (
                  <div style={{ background: '#e3ebff', borderRadius: 14, padding: '8px 12px', marginBottom: 10 }}>
                    <p className="fila" style={{ gap: 6, fontSize: 13, color: '#1a3fb0', margin: '0 0 8px' }}>
                      <MdDirectionsCar size={20} />
                      {!yo ? 'Active su ubicación (GPS) para ver el recorrido en el mapa.'
                        : !ruta ? 'Calculando recorrido...'
                        : ruta.distanciaKm < 0.05 ? 'Está en el domicilio del paciente.'
                        : <span><b>{ruta.minutos} min</b> · {ruta.distanciaKm.toFixed(1)} km{ruta.aproximada && ' (aprox.)'}</span>}
                    </p>
                    {casa && (
                      <div className="fila" style={{ gap: 8 }}>
                        <a className="boton-mini azul" style={{ flex: 1, justifyContent: 'center' }} href={enlaceGoogleMaps(casa)} target="_blank" rel="noreferrer">
                          <MdNavigation /> Google Maps
                        </a>
                        <a className="boton-mini azul" style={{ flex: 1, justifyContent: 'center' }} href={enlaceWaze(casa)} target="_blank" rel="noreferrer">
                          <MdNavigation /> Waze
                        </a>
                      </div>
                    )}
                  </div>
                )}
                {error && <div style={{ marginBottom: 8 }}><Aviso tipo="error">{error}</Aviso></div>}
                {activa && SIGUIENTE[solicitud.estado] && (
                  <button className="boton verde ancho grande" onClick={avanzar} disabled={ocupado}>{SIGUIENTE[solicitud.estado]}</button>
                )}
                {solicitud.estado === 'en_atencion' && (
                  <p className="texto-pequeno centro" style={{ margin: '4px 0' }}>
                    Al terminar, el paciente confirma la atención en su app y se libera el pago.
                  </p>
                )}
                {['aceptada', 'en_camino'].includes(solicitud.estado) && (
                  <button className="boton-texto rojo" style={{ display: 'block', margin: '6px auto 0', fontSize: 12 }} onClick={liberar}>
                    Liberar solicitud
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <Modal abierto={verCarnet} alCerrar={() => setVerCarnet(false)}>
        <Carnet solicitud={solicitud} paciente={paciente} cerrar={() => setVerCarnet(false)} />
      </Modal>
      <NavInferior />
    </>
  );
}
