import { MdBadge } from 'react-icons/md';
import { nombreCompleto } from '../../lib/formato';
import type { Perfil, Solicitud } from '../../lib/tipos';
import { Avatar } from '../../componentes/Avatar';

/** "Carnet del paciente": datos de identificación e indicaciones que el paciente dejó para la atención. */
export function Carnet({ solicitud, paciente, cerrar }: { solicitud: Solicitud; paciente: Perfil | null; cerrar: () => void }) {
  return (
    <div className="columna" style={{ gap: 6 }}>
      <div className="fila" style={{ gap: 8 }}>
        <MdBadge size={30} color="var(--azul)" />
        <h2 className="titulo-l">Carnet del paciente</h2>
      </div>
      <div className="fila centro" style={{ margin: '6px 0 8px' }}>
        <Avatar ruta={paciente?.avatar_url} tamano={130} alt={`Foto de ${nombreCompleto(paciente)}`} />
      </div>
      <p style={{ margin: 0, fontSize: 14 }}><b>Nombre:</b> {nombreCompleto(paciente)}</p>
      <p style={{ margin: 0, fontSize: 14 }}><b>RUT:</b> {paciente?.rut ?? '—'}</p>
      <p style={{ margin: 0, fontSize: 14 }}><b>Servicio:</b> {solicitud.servicio?.nombre}</p>
      <p style={{ margin: 0, fontSize: 14 }}><b>Dirección:</b> {solicitud.direccion}</p>
      <p style={{ margin: '6px 0 0', fontSize: 14 }}><b>Indicaciones del paciente:</b></p>
      <p style={{ margin: 0, fontSize: 14, whiteSpace: 'pre-wrap' }}>{solicitud.notas || 'Sin indicaciones.'}</p>
      <p className="texto-pequeno texto-suave" style={{ marginTop: 8 }}>
        Información confidencial. Úsela solo para prestar esta atención.
      </p>
      <div className="fila centro"><button className="boton" onClick={cerrar}>Cerrar</button></div>
    </div>
  );
}
