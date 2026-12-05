import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MdStar } from 'react-icons/md';
import { supabase } from '../../lib/supabase';
import { clp, fecha } from '../../lib/formato';
import { SELECT_SOLICITUD, type Solicitud } from '../../lib/tipos';
import { useSesion } from '../../contexto/Sesion';
import { Cargando, NavInferior } from '../../componentes/Comunes';

/** Resumen de ingresos del especialista (pantalla nueva). */
export default function Ganancias() {
  const { perfil, especialista } = useSesion();
  const [lista, setLista] = useState<Solicitud[] | null>(null);
  const [comision, setComision] = useState(10);

  useEffect(() => {
    if (!perfil) return;
    supabase.from('configuracion').select('comision_plataforma_pct').maybeSingle()
      .then(({ data }) => setComision(Number(data?.comision_plataforma_pct ?? 10)));
    supabase.from('solicitudes').select(SELECT_SOLICITUD).eq('especialista_id', perfil.id)
      .in('estado', ['finalizada', 'aceptada', 'en_camino', 'en_atencion'])
      .order('creada_en', { ascending: false }).limit(200)
      .then(({ data }) => setLista((data as Solicitud[]) ?? []));
  }, [perfil]);

  if (!lista) return <><Cargando /><NavInferior /></>;

  const neto = (monto: number) => Math.round(monto * (1 - comision / 100));
  const liberadas = lista.filter((s) => s.pago?.estado === 'liberado');
  const ahora = new Date();
  const delMes = liberadas.filter((s) => {
    const d = new Date(s.finalizada_en ?? s.creada_en);
    return d.getMonth() === ahora.getMonth() && d.getFullYear() === ahora.getFullYear();
  });
  const enCurso = lista.filter((s) => s.pago?.estado === 'retenido');
  const suma = (l: Solicitud[]) => l.reduce((a, s) => a + neto(s.precio), 0);

  return (
    <>
      <div className="pantalla" style={{ paddingTop: 60 }}>
        <h1 className="titulo-xl" style={{ marginBottom: 20 }}>Mis ganancias</h1>
        <div className="tarjeta-panel" style={{ padding: '22px 24px' }}>
          <p className="subtitulo" style={{ color: 'var(--texto)' }}>Este mes</p>
          <p style={{ fontSize: 32, fontWeight: 700, margin: '2px 0', color: 'var(--verde)' }}>{clp(suma(delMes))}</p>
          <p className="texto-pequeno texto-suave" style={{ margin: 0 }}>{delMes.length} atención(es) finalizada(s)</p>
        </div>
        <div className="fila" style={{ gap: 12, marginTop: 14 }}>
          <div className="tarjeta" style={{ flex: 1 }}>
            <p className="texto-pequeno texto-suave" style={{ margin: 0 }}>Total liberado</p>
            <p className="semi" style={{ margin: 0 }}>{clp(suma(liberadas))}</p>
          </div>
          <div className="tarjeta" style={{ flex: 1 }}>
            <p className="texto-pequeno texto-suave" style={{ margin: 0 }}>En curso (retenido)</p>
            <p className="semi" style={{ margin: 0 }}>{clp(suma(enCurso))}</p>
          </div>
        </div>
        {especialista && especialista.total_calificaciones > 0 && (
          <div className="tarjeta fila" style={{ marginTop: 12 }}>
            <MdStar color="#fbc02d" size={26} />
            <span className="semi">{Number(especialista.calificacion_promedio).toFixed(1)}</span>
            <span className="texto-pequeno texto-suave">promedio de {especialista.total_calificaciones} calificaciones</span>
          </div>
        )}
        <p className="texto-pequeno texto-suave" style={{ margin: '12px 4px' }}>
          Montos netos estimados, descontada la comisión de la plataforma ({comision}%).
        </p>

        <h2 className="titulo-l" style={{ fontSize: 16, margin: '18px 0 10px' }}>Detalle</h2>
        {liberadas.length === 0 ? <p className="subtitulo">Aún no tienes atenciones pagadas.</p> : (
          <div className="tarjeta" style={{ padding: '6px 16px' }}>
            <table className="tabla-simple">
              <tbody>
                {liberadas.map((s) => (
                  <tr key={s.id}>
                    <td>{fecha(s.finalizada_en ?? s.creada_en)}</td>
                    <td><Link to={`/recibo/${s.id}`} className="texto-azul" style={{ textDecoration: 'none' }}>{s.servicio?.nombre}</Link></td>
                    <td className="semi texto-verde" style={{ textAlign: 'right' }}>{clp(neto(s.precio))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <NavInferior />
    </>
  );
}
