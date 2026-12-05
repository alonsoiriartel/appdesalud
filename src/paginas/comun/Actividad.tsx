import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MdCancel, MdCheckCircleOutline, MdOutlinePending } from 'react-icons/md';
import { supabase } from '../../lib/supabase';
import { clp, fecha } from '../../lib/formato';
import { ESTADOS_ACTIVOS, SELECT_SOLICITUD, TEXTO_ESTADO, type Solicitud } from '../../lib/tipos';
import { useSesion } from '../../contexto/Sesion';
import { Esqueleto, NavInferior } from '../../componentes/Comunes';

/** Historial de atenciones (Figma: "Mi actividad"). */
export default function Actividad() {
  const { perfil } = useSesion();
  const [lista, setLista] = useState<Solicitud[] | null>(null);

  useEffect(() => {
    if (!perfil) return;
    const columna = perfil.rol === 'especialista' ? 'especialista_id' : 'paciente_id';
    supabase.from('solicitudes').select(SELECT_SOLICITUD).eq(columna, perfil.id)
      .neq('estado', 'pendiente_pago').order('creada_en', { ascending: false }).limit(100)
      .then(({ data }) => setLista((data as Solicitud[]) ?? []));
  }, [perfil]);

  const enlace = (s: Solicitud) => {
    if (ESTADOS_ACTIVOS.includes(s.estado)) return perfil?.rol === 'especialista' ? `/atencion-especialista/${s.id}` : `/atencion/${s.id}`;
    return `/recibo/${s.id}`;
  };

  return (
    <>
      <div className="pantalla" style={{ paddingTop: 113 }}>
        <h1 className="titulo-xl" style={{ marginBottom: 40 }}>{perfil?.rol === 'especialista' ? 'Historial' : 'Mi Actividad'}</h1>
        {!lista ? <Esqueleto filas={4} /> : lista.length === 0 ? (
          <p className="subtitulo">Aún no tienes atenciones registradas.</p>
        ) : (
          <div className="lista-tarjetas">
            {lista.map((s) => {
              const ok = s.estado === 'finalizada';
              const cancelada = s.estado === 'cancelada';
              return (
                <Link key={s.id} to={enlace(s)} className="tarjeta-servicio" style={{ textDecoration: 'none', alignItems: 'center', paddingTop: 22 }}>
                  {ok ? <MdCheckCircleOutline className="icono" style={{ color: 'var(--verde)' }} />
                    : cancelada ? <MdCancel className="icono" style={{ color: '#9e9e9e' }} />
                    : <MdOutlinePending className="icono" />}
                  <span>
                    <span className="nombre" style={{ display: 'block' }}>{TEXTO_ESTADO[s.estado]}</span>
                    <span className="texto-pequeno texto-suave">{s.servicio?.nombre}</span>
                  </span>
                  <span className="texto-suave" style={{ position: 'absolute', right: 26, top: 18, fontSize: 14 }}>{fecha(s.creada_en)}</span>
                  {ok && <span className="precio">{clp(s.precio)}</span>}
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <NavInferior />
    </>
  );
}
