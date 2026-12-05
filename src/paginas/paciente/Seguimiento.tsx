import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { MdCall, MdCheck, MdChat, MdInfoOutline, MdPerson, MdSearch, MdWarning } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { nombreCompleto } from '../../lib/formato';
import { TEXTO_ESTADO, TEXTO_PAGO } from '../../lib/tipos';
import { usePerfil, useSolicitud } from '../../lib/hooks';
import { IconoServicio } from '../../componentes/Iconos';
import { Aviso, Cargando, Estrellas, Modal, Volver, llamarSOS } from '../../componentes/Comunes';
import { Avatar } from '../../componentes/Avatar';
import { confirmar, notificar, vibrar } from '../../lib/dialogos';
import type { EstadoSolicitud } from '../../lib/tipos';

/** Estado de la atención para el paciente (Figma: "Buscando especialista", "En camino", "Calificar"). */
export default function Seguimiento() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { solicitud, recargar } = useSolicitud(id);
  const especialista = usePerfil(solicitud?.especialista_id);
  const [calificar, setCalificar] = useState(false);
  const [verPerfil, setVerPerfil] = useState(false);
  const [estrellas, setEstrellas] = useState(0);
  const [comentario, setComentario] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (solicitud?.estado === 'finalizada') navegar(`/recibo/${solicitud.id}`, { replace: true });
    if (solicitud?.estado === 'pendiente_pago') navegar(`/pago/${solicitud.id}`, { replace: true });
  }, [solicitud, navegar]);

  if (!solicitud) return <Cargando />;

  const asignado = ['aceptada', 'en_camino', 'en_atencion'].includes(solicitud.estado);
  const puedeConfirmar = ['en_camino', 'en_atencion'].includes(solicitud.estado);
  const cancelada = solicitud.estado === 'cancelada';

  async function cancelar() {
    if (!(await confirmar({ titulo: '¿Cancelar la atención?', mensaje: 'El pago retenido será reembolsado.', aceptar: 'Sí, cancelar', cancelar: 'No, continuar', peligro: true }))) return;
    setOcupado(true);
    const { error } = await supabase.rpc('cancelar_solicitud', { p_solicitud_id: solicitud!.id });
    setOcupado(false);
    if (error) setError(mensajeError(error)); else { notificar('Atención cancelada. El pago será reembolsado.', 'info'); recargar(); }
  }

  async function enviarCalificacion() {
    if (estrellas < 1) return setError('Seleccione de 1 a 5 estrellas.');
    setOcupado(true);
    const { error } = await supabase.rpc('confirmar_y_calificar', {
      p_solicitud_id: solicitud!.id, p_estrellas: estrellas, p_comentario: comentario,
    });
    setOcupado(false);
    if (error) { setError(mensajeError(error)); return; }
    setCalificar(false);
    vibrar('exito');
    navegar(`/recibo/${solicitud!.id}`, { replace: true });
  }

  const IconoEstado = cancelada ? MdInfoOutline : solicitud.estado === 'buscando' ? MdSearch : asignado ? MdInfoOutline : MdCheck;

  return (
    <div className="pantalla sin-nav">
      <Volver />
      <div className="tarjeta-servicio" style={{ justifyContent: 'center', alignItems: 'center', padding: '24px', marginBottom: 44 }}>
        <IconoServicio icono={solicitud.servicio?.icono ?? 'salud'} className="icono" tamano={45} />
        <span className="nombre" style={{ fontSize: 28, padding: 0 }}>{solicitud.servicio?.nombre}</span>
      </div>

      <div className="tarjeta-panel" style={{ position: 'relative' }}>
        {!cancelada && (
          <button className="boton-icono" onClick={llamarSOS} aria-label="Emergencia: llamar al SAMU"
            style={{ position: 'absolute', left: 26, top: 26, color: '#e53935', fontSize: 30 }}>
            <MdWarning />
          </button>
        )}
        <div className={`estado-icono ${cancelada ? 'gris' : ''} ${solicitud.estado === 'buscando' ? 'pulso' : ''}`}>
          <IconoEstado />
        </div>
        <p className="centro semi" style={{ fontSize: 18, margin: '8px 0 0' }}>{TEXTO_ESTADO[solicitud.estado]}</p>
        {solicitud.pago && <p className="centro semi texto-pequeno" style={{ margin: 0 }}>{TEXTO_PAGO[solicitud.pago.estado]}</p>}
        {!cancelada && <LineaEstados estado={solicitud.estado} />}
        <hr className="separador" style={{ marginTop: 6 }} />

        {solicitud.estado === 'buscando' && (
          <p className="centro texto-pequeno texto-suave">Estamos contactando a especialistas verificados cerca de tu domicilio.</p>
        )}

        {asignado && especialista && (
          <div className="fila centro" style={{ marginBottom: 10, gap: 10 }}>
            <Avatar ruta={especialista.avatar_url} tamano={44} alt={`Foto de ${nombreCompleto(especialista)}`} />
            <span className="semi" style={{ fontSize: 15 }}>{nombreCompleto(especialista)}</span>
          </div>
        )}
        {asignado && especialista && (
          <div className="fila centro" style={{ marginBottom: 12, gap: 14 }}>
            <Link to={`/chat/${solicitud.id}`} aria-label="Chat con el especialista" style={{ color: 'var(--azul)', fontSize: 28, display: 'flex' }}><MdChat /></Link>
            {especialista.celular && (
              <a href={`tel:${especialista.celular}`} aria-label="Llamar al especialista" style={{ color: 'var(--verde)', fontSize: 28, display: 'flex' }}><MdCall /></a>
            )}
            <button className="boton-mini" onClick={() => setVerPerfil(true)}><MdPerson color="var(--azul)" size={18} /> Ver perfil</button>
          </div>
        )}

        {error && <div style={{ marginBottom: 10 }}><Aviso tipo="error">{error}</Aviso></div>}

        <div className="columna centro" style={{ gap: 9 }}>
          {!cancelada && <button className="boton" onClick={recargar}>Actualizar estado</button>}
          {asignado && <Link className="boton azul" to={`/atencion/${solicitud.id}/mapa`}>Seguir al especialista</Link>}
          {puedeConfirmar && <button className="boton verde" onClick={() => { setError(''); setCalificar(true); }}>Confirmar y calificar</button>}
          {['buscando', 'aceptada', 'en_camino'].includes(solicitud.estado) && (
            <button className="boton-texto rojo" onClick={cancelar} disabled={ocupado}>Cancelar</button>
          )}
          {cancelada && <Link className="boton azul" to="/">Volver al inicio</Link>}
        </div>
      </div>

      {/* Modal Confirmar y Calificar (Figma: "Calificar") */}
      <Modal abierto={calificar} alCerrar={() => setCalificar(false)} oscuro>
        <h2 className="centro" style={{ fontSize: 20, fontWeight: 700, margin: '0 0 6px' }}>Confirmar y Calificar</h2>
        <Estrellas valor={estrellas} cambiar={setEstrellas} />
        <p className="centro" style={{ fontSize: 12, fontWeight: 300, margin: '8px 0' }}>¿Qué te pareció el servicio?</p>
        <input className="campo-linea" placeholder="Deja aquí tu comentario (Opcional)" value={comentario}
          onChange={(e) => setComentario(e.target.value)} maxLength={500} />
        {error && <p className="texto-pequeno centro" style={{ color: '#ff8a80' }}>{error}</p>}
        <p className="texto-pequeno centro" style={{ fontWeight: 300, margin: '12px 0', opacity: .8 }}>
          Al enviar confirmas que recibiste la atención y se libera el pago al especialista.
        </p>
        <div className="fila centro">
          <button className="boton blanco" style={{ minWidth: 145, height: 22, fontSize: 11 }} onClick={enviarCalificacion} disabled={ocupado}>
            {ocupado ? 'Enviando...' : 'Enviar'}
          </button>
        </div>
      </Modal>

      <Modal abierto={verPerfil} alCerrar={() => setVerPerfil(false)}>
        <div className="columna centro">
          <Avatar ruta={especialista?.avatar_url} tamano={120} alt={`Foto de ${nombreCompleto(especialista)}`} />
          <h2 className="titulo-l">{nombreCompleto(especialista)}</h2>
          <span className="insignia verde">Especialista verificado</span>
          <p className="texto-pequeno texto-suave centro">{solicitud.servicio?.categoria?.nombre}</p>
          <button className="boton" onClick={() => setVerPerfil(false)}>Cerrar</button>
        </div>
      </Modal>
    </div>
  );
}

const PASOS: { estados: EstadoSolicitud[]; texto: string }[] = [
  { estados: ['buscando'], texto: 'Buscando' },
  { estados: ['aceptada'], texto: 'Asignado' },
  { estados: ['en_camino'], texto: 'En camino' },
  { estados: ['en_atencion'], texto: 'En atención' },
  { estados: ['finalizada'], texto: 'Finalizado' },
];

/** Línea de progreso de la atención. */
function LineaEstados({ estado }: { estado: EstadoSolicitud }) {
  const actual = Math.max(0, PASOS.findIndex((p) => p.estados.includes(estado)));
  const avance = (actual / (PASOS.length - 1)) * 100;
  return (
    <div className="linea-estados" aria-label={`Paso ${actual + 1} de ${PASOS.length}`}>
      <div className="avance" style={{ width: `calc((100% - 24px) * ${avance / 100})` }} />
      {PASOS.map((p, i) => (
        <div key={p.texto} className={`paso ${i < actual ? 'hecho' : i === actual ? 'actual' : ''}`}>
          <span className="punto" />
          {p.texto}
        </div>
      ))}
    </div>
  );
}
