import { jsPDF } from 'jspdf';
import { clp, fecha, hora } from './formato';
import { NOMBRE_PROVEEDOR } from './pagos';
import type { Solicitud } from './tipos';

/**
 * Genera un comprobante interno en PDF.
 * No es una boleta electrónica del SII: para eso se debe integrar un
 * proveedor de facturación electrónica autorizado (ver docs/PAGOS.md).
 */
export function descargarComprobante(s: Solicitud, paciente: string, especialista: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a5' });
  const x = 14;
  let y = 18;
  const linea = (etiqueta: string, valor: string) => {
    doc.setFont('helvetica', 'bold'); doc.text(etiqueta, x, y);
    doc.setFont('helvetica', 'normal'); doc.text(valor, x + 42, y);
    y += 7;
  };
  doc.setFontSize(16); doc.setFont('helvetica', 'bold');
  doc.text('Comprobante de atención', x, y); y += 6;
  doc.setFontSize(8); doc.setFont('helvetica', 'normal'); doc.setTextColor(120);
  doc.text('Documento interno — no constituye boleta electrónica', x, y); y += 10;
  doc.setTextColor(0); doc.setFontSize(10);
  linea('N° atención:', s.id.slice(0, 8).toUpperCase());
  linea('Fecha:', s.finalizada_en ? `${fecha(s.finalizada_en)} ${hora(s.finalizada_en)}` : fecha(s.creada_en));
  linea('Servicio:', s.servicio?.nombre ?? '');
  linea('Categoría:', s.servicio?.categoria?.nombre ?? '');
  linea('Paciente:', paciente);
  linea('Especialista:', especialista);
  linea('Dirección:', doc.splitTextToSize(s.direccion, 75)[0]);
  if (s.pago) {
    linea('Medio de pago:', NOMBRE_PROVEEDOR[s.pago.proveedor] + (s.pago.tarjeta_ultimos4 ? ` ···· ${s.pago.tarjeta_ultimos4}` : ''));
    linea('Referencia:', s.pago.referencia_externa ?? '');
  }
  y += 3;
  doc.setDrawColor(200); doc.line(x, y, 134, y); y += 9;
  doc.setFontSize(13); doc.setFont('helvetica', 'bold');
  doc.text('Total pagado:', x, y);
  doc.setTextColor(0, 160, 70); doc.text(clp(s.precio), x + 42, y);
  doc.save(`comprobante-${s.id.slice(0, 8)}.pdf`);
}
