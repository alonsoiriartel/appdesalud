import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MdBadge, MdMyLocation } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { clp, distanciaKm, nombreCompleto } from '../../lib/formato';
import { CENTRO_DEFECTO, obtenerUbicacion, observarUbicacion, type Coordenadas } from '../../lib/ubicacion';
import { SELECT_SOLICITUD, type Solicitud } from '../../lib/tipos';
import { usePerfil, useRuta } from '../../lib/hooks';
import { useSesion } from '../../contexto/Sesion';
import { Mapa, type PuntoMapa } from '../../componentes/Mapa';
import { IconoServicio } from '../../componentes/Iconos';
import { Aviso, Modal, NavInferior, llamarSOS } from '../../componentes/Comunes';
import { Carnet } from './Carnet';
import { Avatar, REQUISITOS_FOTO, SubirFoto } from '../../componentes/Avatar';
import { useFotoUrl } from '../../lib/fotos';
import { notificar, vibrar } from '../../lib/dialogos';

/** Inicio del especialista (Figma: "Mapa especialista 1" y aviso "Nuevo paciente"). */
export default function InicioEspecialista() {
  const navegar = useNavigate();
  const { perfil, especialista, recargar } = useSesion();
  const [yo, setYo] = useState<Coordenadas | null>(null);
  const [centro, setCentro] = useState<Coordenadas | null>(null);
  const [pendientes, setPendientes] = useState<Solicitud[]>([]);
  const [descartadas, setDescartadas] = useState<Set<string>>(new Set());
  const [verCarnet, setVerCarnet] = useState(false);
  const [error, setError] = useState('');
  const [aceptando, setAceptando] = useState(false);
  const ultimoEnvio = useRef(0);
  const disponible = !!especialista?.disponible;

  // Si tiene una atención en curso, ir directo a ella
  useEffect(() => {
    supabase.from('solicitudes').select('id').eq('especialista_id', perfil!.id)
      .in('estado', ['aceptada', 'en_camino', 'en_atencion']).limit(1).maybeSingle()
      .then(({ data }) => { if (data) navegar(`/atencion-especialista/${data.id}`, { replace: true }); });
  }, [perfil, navegar]);

  // Ubicación en vivo (se comparte cada 15 s como máximo)
  useEffect(() => {
    let detener: (() => void) | undefined;
    observarUbicacion((c) => {
      setYo(c);
      if (disponible && Date.now() - ultimoEnvio.current > 15000) {
        ultimoEnvio.current = Date.now();
        supabase.rpc('actualizar_ubicacion', { p_lat: c.lat, p_lng: c.lng });
      }
    }).then((f) => { detener = f; }).catch(() => setError('Active el GPS y otorgue el permiso de ubicación.'));
    return () => detener?.();
  }, [disponible]);

  const cargarPendientes = useCallback(async () => {
    if (!disponible) { setPendientes([]); return; }
    const { data } = await supabase.from('solicitudes').select(SELECT_SOLICITUD)
      .eq('estado', 'buscando').order('creada_en').limit(20);
    setPendientes((data as Solicitud[]) ?? []);
  }, [disponible]);

  useEffect(() => {
    cargarPendientes();
    if (!disponible) return;
    const canal = supabase.channel('pendientes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes' }, () => cargarPendientes())
      .subscribe();
    const intervalo = setInterval(cargarPendientes, 10000);
    return () => { supabase.removeChannel(canal); clearInterval(intervalo); };
  }, [disponible, cargarPendientes]);

  // La más cercana que no haya sido descartada
  const candidatas = pendientes.filter((s) => !descartadas.has(s.id));
  if (yo) candidatas.sort((a, b) => distancia(a, yo) - distancia(b, yo));
  const actual = candidatas[0] ?? null;
  const paciente = usePerfil(actual?.paciente_id);
  // Vista previa del recorrido hasta el domicilio del paciente propuesto
  const destinoActual = actual?.lat != null && actual?.lng != null ? { lat: actual.lat, lng: actual.lng } : null;
  const ruta = useRuta(destinoActual ? yo : null, destinoActual);
  const miFoto = useFotoUrl(perfil?.avatar_url);
  // Vibración al llegar una nueva solicitud
  useEffect(() => { if (actual?.id) vibrar('medio'); }, [actual?.id]);
  const sinFoto = !perfil?.avatar_url;

  async function cambiarDisponible() {
    setError('');
    if (!disponible && yo) await supabase.rpc('actualizar_ubicacion', { p_lat: yo.lat, p_lng: yo.lng });
    const { error } = await supabase.from('especialistas').update({ disponible: !disponible }).eq('perfil_id', perfil!.id);
    if (error) setError(mensajeError(error));
    await recargar();
  }

  async function aceptar() {
    if (!actual) return;
    setAceptando(true);
    setError('');
    const { error } = await supabase.rpc('aceptar_solicitud', { p_solicitud_id: actual.id });
    setAceptando(false);
    if (error) { setError(mensajeError(error)); cargarPendientes(); return; }
    notificar('Servicio aceptado');
    navegar(`/atencion-especialista/${actual.id}`);
  }

  const puntos: PuntoMapa[] = [];
  if (yo) puntos.push({ id: 'yo', pos: yo, tipo: 'persona', etiqueta: 'Tú', foto: miFoto });
  if (actual?.lat != null && actual?.lng != null) puntos.push({ id: 'pac', pos: { lat: actual.lat, lng: actual.lng }, tipo: 'casa' });

  return (
    <>
      <Mapa puntos={puntos} centro={centro} inicial={yo ?? CENTRO_DEFECTO} margenInferior={actual ? 420 : 300}
        ruta={ruta?.puntos} rutaAproximada={ruta?.aproximada} />
      <div className="mapa-capa">
        <button className="boton-mapa der" onClick={llamarSOS} aria-label="Emergencia SOS">SOS</button>

        {actual ? (
          <div className="panel-mapa con-nav" style={{ padding: '24px 30px' }}>
            <p className="negrita" style={{ fontSize: 16, margin: 0 }}>Nuevo paciente:</p>
            <div className="fila" style={{ margin: '6px 0' }}>
              <Avatar ruta={paciente?.avatar_url} tamano={40} alt={`Foto de ${nombreCompleto(paciente)}`} />
              <span className="negrita" style={{ fontSize: 16 }}>{nombreCompleto(paciente) || '...'}</span>
            </div>
            <p className="negrita fila" style={{ fontSize: 16, margin: '4px 0', gap: 4 }}>
              Servicio: <IconoServicio icono={actual.servicio?.icono ?? 'salud'} className="texto-azul" tamano={25} /> {actual.servicio?.nombre}
            </p>
            <p style={{ fontSize: 12, margin: '2px 0' }}>Dirección: {actual.direccion}</p>
            <p style={{ fontSize: 12, margin: '2px 0 10px' }}>
              Pago: <span className="texto-verde semi">{clp(actual.precio)}</span>
              {ruta ? <> · a {ruta.distanciaKm.toFixed(1)} km ({ruta.minutos} min)</>
                : yo && actual.lat != null && <> · a {distancia(actual, yo).toFixed(1)} km</>}
            </p>
            {error && <div style={{ marginBottom: 8 }}><Aviso tipo="error">{error}</Aviso></div>}
            <div className="columna" style={{ gap: 9 }}>
              <button className="boton azul ancho" style={{ height: 27, fontSize: 12, fontWeight: 400 }} onClick={() => setVerCarnet(true)}>
                <MdBadge size={22} /> Ver carnet del paciente
              </button>
              <button className="boton verde ancho" style={{ height: 27, fontSize: 12 }} onClick={aceptar} disabled={aceptando}>
                {aceptando ? 'Aceptando...' : 'Aceptar servicio'}
              </button>
              <button className="boton-texto" style={{ fontSize: 12, color: 'var(--texto-suave)' }}
                onClick={() => setDescartadas((d) => new Set(d).add(actual.id))}>Omitir</button>
            </div>
          </div>
        ) : (
          <div className="panel-mapa con-nav" style={{ background: 'transparent', boxShadow: 'none', padding: 0 }}>
            <button className="centrar-ubicacion" onClick={async () => { try { setCentro(await obtenerUbicacion()); } catch { /* sin gps */ } }}>
              <MdMyLocation /> Centrar mi ubicación
            </button>
            <div className="tarjeta-panel" style={{ padding: '24px 26px' }}>
              <p className="negrita" style={{ fontSize: 12, margin: 0 }}>¡Hola {perfil?.nombres}!</p>
              <p className="negrita" style={{ fontSize: 12, margin: '0 0 12px' }}>
                {disponible ? (pendientes.length ? 'Hay solicitudes omitidas.' : 'Buscando pacientes...') : 'No estás recibiendo solicitudes.'}
              </p>
              {error && <div style={{ marginBottom: 8 }}><Aviso tipo="error">{error}</Aviso></div>}
              {sinFoto && (
                <div className="columna centro" style={{ gap: 6, marginBottom: 12 }}>
                  <Aviso tipo="alerta">Agregue su foto de perfil para recibir pacientes. {REQUISITOS_FOTO}</Aviso>
                  <SubirFoto />
                </div>
              )}
              <button className={`boton ${disponible ? '' : 'verde'} ancho`} onClick={cambiarDisponible} disabled={sinFoto && !disponible}>
                {disponible ? 'Dejar de recibir pacientes' : 'Comenzar a recibir pacientes'}
              </button>
              {descartadas.size > 0 && (
                <button className="boton-texto azul" style={{ fontSize: 12, display: 'block', margin: '6px auto 0' }}
                  onClick={() => setDescartadas(new Set())}>Ver solicitudes omitidas</button>
              )}
            </div>
          </div>
        )}
      </div>
      <NavInferior />
      <Modal abierto={verCarnet && !!actual} alCerrar={() => setVerCarnet(false)}>
        {actual && <Carnet solicitud={actual} paciente={paciente} cerrar={() => setVerCarnet(false)} />}
      </Modal>
    </>
  );
}

function distancia(s: Solicitud, yo: Coordenadas): number {
  if (s.lat == null || s.lng == null) return 9999;
  return distanciaKm(yo, { lat: s.lat, lng: s.lng });
}
