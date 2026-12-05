import { Link, useParams } from 'react-router-dom';
import { MdCancel, MdCheck } from 'react-icons/md';
import { clp, nombreCompleto } from '../../lib/formato';
import { descargarComprobante } from '../../lib/comprobante';
import { usePerfil, useSolicitud } from '../../lib/hooks';
import { useSesion } from '../../contexto/Sesion';
import { IconoServicio } from '../../componentes/Iconos';
import { Cargando } from '../../componentes/Comunes';

/** Recibo final (Figma: "Recibo"). Sirve para paciente y especialista. */
export default function Recibo() {
  const { id } = useParams();
  const { perfil } = useSesion();
  const { solicitud } = useSolicitud(id);
  const esp = usePerfil(solicitud?.especialista_id);
  const pac = usePerfil(solicitud?.paciente_id);

  if (!solicitud) return <Cargando />;
  const finalizada = solicitud.estado === 'finalizada';
  const soyEspecialista = perfil?.id === solicitud.especialista_id;

  return (
    <div className="pantalla sin-nav" style={{ paddingTop: 131 }}>
      <div className="tarjeta-panel centro" style={{ borderRadius: 30, padding: '56px 24px 32px', boxShadow: '0 10px 20px rgba(0,0,0,.5)' }}>
        <div className={`estado-icono ${finalizada ? 'verde' : 'gris'}`} style={{ width: 100, height: 100, fontSize: 70 }}>
          {finalizada ? <MdCheck /> : <MdCancel />}
        </div>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: finalizada ? 'var(--verde)' : 'var(--texto-suave)', margin: '6px 0 0' }}>
          {finalizada ? '¡Atención finalizada!' : 'Atención cancelada'}
        </h1>
        <p className="fila centro" style={{ fontSize: 20, fontWeight: 700, margin: '4px 0 10px', gap: 6 }}>
          Servicio: <IconoServicio icono={solicitud.servicio?.icono ?? 'salud'} tamano={30} className="texto-azul" /> {solicitud.servicio?.nombre}
        </p>
        <p className="negrita" style={{ fontSize: 14, margin: 0 }}>Categoría: {solicitud.servicio?.categoria?.nombre}</p>
        {esp && <p className="negrita" style={{ fontSize: 14, margin: 0 }}>Especialista: {nombreCompleto(esp)}</p>}
        {soyEspecialista && pac && <p className="negrita" style={{ fontSize: 14, margin: 0 }}>Paciente: {nombreCompleto(pac)}</p>}
        <p style={{ fontSize: 20, fontWeight: 500, margin: '14px 0 0' }}>
          {solicitud.pago?.estado === 'reembolsado' ? 'Pago reembolsado: ' : finalizada ? 'Pago liberado: ' : 'Monto: '}
          <span className="texto-verde">{clp(solicitud.precio)}</span>
        </p>
        <p style={{ color: '#bdbdbd', fontSize: 16, fontWeight: 500, margin: '0 0 12px' }}>Servicio cerrado</p>
        <Link className="boton azul" style={{ width: 220, height: 28, fontSize: 16, fontWeight: 500 }} to="/">Volver al inicio</Link>
        {finalizada && (
          <button className="boton-texto azul" style={{ display: 'block', margin: '12px auto 0' }}
            onClick={() => descargarComprobante(solicitud, nombreCompleto(pac), nombreCompleto(esp))}>
            Descargar comprobante
          </button>
        )}
      </div>
    </div>
  );
}
