import { Volver } from '../../componentes/Comunes';

/**
 * BORRADOR de Términos y condiciones y Política de privacidad.
 * Debe ser revisado y completado antes de publicar la aplicación.
 */
export default function Terminos() {
  return (
    <div className="pantalla sin-nav" style={{ fontSize: 14, lineHeight: 1.55 }}>
      <Volver a={-1} texto="Volver" estilo={{ marginTop: 24 }} />
      <h1 className="titulo-xl">Términos y condiciones</h1>
      <p className="aviso alerta" style={{ marginTop: 12 }}>
        Borrador preliminar. Este texto debe ser revisado y aprobado antes de la publicación de la aplicación.
      </p>
      <h2 className="titulo-l" style={{ fontSize: 16, marginTop: 20 }}>1. Objeto</h2>
      <p>La aplicación es una plataforma que conecta a pacientes con profesionales de la salud que prestan atenciones a domicilio. Los profesionales son responsables de las prestaciones que realizan.</p>
      <h2 className="titulo-l" style={{ fontSize: 16 }}>2. Verificación de profesionales</h2>
      <p>Todo especialista debe acreditar su identidad y su título o habilitación profesional, incluida su inscripción en el Registro Nacional de Prestadores Individuales de Salud de la Superintendencia de Salud, antes de recibir solicitudes.</p>
      <h2 className="titulo-l" style={{ fontSize: 16 }}>3. Pagos</h2>
      <p>El pago se realiza al solicitar la atención y queda retenido hasta que el paciente confirma que fue atendido. Si el paciente cancela antes de iniciar la atención, el pago se reembolsa. La aplicación no almacena los datos completos de tarjetas; los pagos se procesan a través de pasarelas autorizadas.</p>
      <h2 className="titulo-l" style={{ fontSize: 16 }}>4. Datos personales y de salud</h2>
      <p>Los datos personales y de salud se tratan conforme a la legislación chilena vigente sobre protección de datos personales y derechos de los pacientes. Solo se comparten con el profesional asignado y únicamente para prestar la atención solicitada. El usuario puede solicitar acceso, rectificación o eliminación de sus datos a través de Soporte.</p>
      <h2 className="titulo-l" style={{ fontSize: 16 }}>5. Ubicación</h2>
      <p>La ubicación del especialista se comparte con el paciente solo mientras la atención está en curso. La ubicación del paciente se comparte con el especialista solo para llegar a su domicilio.</p>
      <h2 className="titulo-l" style={{ fontSize: 16 }}>6. Emergencias</h2>
      <p>Esta aplicación no reemplaza los servicios de urgencia. Ante una emergencia, llame al SAMU (131).</p>
    </div>
  );
}
