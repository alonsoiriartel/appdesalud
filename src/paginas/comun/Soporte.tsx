import { Link } from 'react-router-dom';
import { NavInferior, Volver, TELEFONO_SAMU } from '../../componentes/Comunes';

/** Datos de contacto de soporte: reemplazar por los definitivos antes de publicar. */
export const CORREO_SOPORTE = 'soporte@appdesalud.cl';

const PREGUNTAS = [
  ['¿Cuándo se cobra el servicio?', 'El pago se realiza al solicitar la atención y queda retenido. Solo se libera al especialista cuando usted confirma que fue atendido.'],
  ['¿Puedo cancelar?', 'Sí, mientras la atención no haya comenzado. El pago retenido se reembolsa.'],
  ['¿Cómo sé que el especialista es real?', 'Cada especialista acredita su identidad, su título y su inscripción en el Registro de Prestadores de la Superintendencia de Salud antes de poder atender.'],
  ['¿Qué hago en una emergencia?', `Llame de inmediato al SAMU (${TELEFONO_SAMU}). Esta aplicación no reemplaza los servicios de urgencia.`],
];

export default function Soporte() {
  return (
    <>
    <div className="pantalla">
      <Volver a={-1} texto="Volver" />
      <h1 className="titulo-xl">Soporte del servicio</h1>
      <div className="tarjeta" style={{ marginTop: 20 }}>
        <p style={{ margin: 0, fontSize: 14 }}>Escríbanos a <a href={`mailto:${CORREO_SOPORTE}`} className="texto-azul semi">{CORREO_SOPORTE}</a> indicando su RUT y el número de atención.</p>
      </div>
      <h2 className="titulo-l" style={{ fontSize: 16, margin: '24px 0 8px' }}>Preguntas frecuentes</h2>
      <div className="columna">
        {PREGUNTAS.map(([p, r]) => (
          <details key={p} className="tarjeta" style={{ padding: '12px 18px' }}>
            <summary className="semi" style={{ cursor: 'pointer', fontSize: 14 }}>{p}</summary>
            <p style={{ fontSize: 13, marginBottom: 0 }}>{r}</p>
          </details>
        ))}
      </div>
      <p className="centro" style={{ marginTop: 24 }}><Link to="/terminos" className="texto-azul texto-pequeno">Términos y condiciones</Link></p>
    </div>
    <NavInferior />
    </>
  );
}
