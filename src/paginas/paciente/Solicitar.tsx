import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MdMyLocation } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { clp } from '../../lib/formato';
import { obtenerUbicacion, type Coordenadas } from '../../lib/ubicacion';
import type { Servicio } from '../../lib/tipos';
import { IconoServicio } from '../../componentes/Iconos';
import { Aviso, Cargando, Volver } from '../../componentes/Comunes';

/** Datos del domicilio antes del pago (pantalla nueva, no estaba en el diseño). */
export default function Solicitar() {
  const { servicioId } = useParams();
  const navegar = useNavigate();
  const [servicio, setServicio] = useState<Servicio | null>(null);
  const [direccion, setDireccion] = useState(() => localStorage.getItem('ultima_direccion') ?? '');
  const [notas, setNotas] = useState('');
  const [ubicacion, setUbicacion] = useState<Coordenadas | null>(null);
  const [buscandoGps, setBuscandoGps] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    supabase.from('servicios').select('*').eq('id', Number(servicioId)).maybeSingle()
      .then(({ data }) => setServicio(data as Servicio));
    ubicar();
  }, [servicioId]);

  async function ubicar() {
    setBuscandoGps(true);
    try { setUbicacion(await obtenerUbicacion()); }
    catch { setError('No pudimos obtener su ubicación. Active el GPS y otorgue el permiso de ubicación.'); }
    setBuscandoGps(false);
  }

  async function continuar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!ubicacion) return setError('Necesitamos su ubicación para que el especialista llegue a su domicilio.');
    setEnviando(true);
    const { data, error } = await supabase.rpc('crear_solicitud', {
      p_servicio_id: Number(servicioId), p_direccion: direccion, p_lat: ubicacion.lat, p_lng: ubicacion.lng, p_notas: notas,
    });
    setEnviando(false);
    if (error) return setError(mensajeError(error));
    try { localStorage.setItem('ultima_direccion', direccion); } catch { /* sin almacenamiento */ }
    navegar(`/pago/${data}`, { replace: true });
  }

  if (!servicio) return <Cargando />;

  return (
    <div className="pantalla sin-nav">
      <Volver />
      <div className="tarjeta-servicio" style={{ marginBottom: 24 }}>
        <IconoServicio icono={servicio.icono} className="icono" />
        <span className="nombre">{servicio.nombre}</span>
        <span className="precio">{clp(servicio.precio)}</span>
      </div>
      <form className="tarjeta-panel formulario-ancho" onSubmit={continuar}>
        <h2 className="titulo-l">¿Dónde te atendemos?</h2>
        <label className="etiqueta" htmlFor="dir">Dirección (calle, número, depto., comuna)</label>
        <input id="dir" className="campo" value={direccion} onChange={(e) => setDireccion(e.target.value)} required
          placeholder="Ej: O'Higgins 123, depto. 4, Quillota" autoComplete="street-address" />
        <div className="fila entre" style={{ marginTop: 4 }}>
          <span className="texto-pequeno">
            {ubicacion ? <span className="texto-verde semi">✓ Ubicación GPS obtenida</span>
              : buscandoGps ? 'Obteniendo ubicación...' : <span className="texto-rojo">Sin ubicación GPS</span>}
          </span>
          <button type="button" className="boton-mini azul" onClick={ubicar} disabled={buscandoGps}>
            <MdMyLocation /> Usar mi ubicación
          </button>
        </div>
        <label className="etiqueta" htmlFor="notas">Indicaciones para el especialista (opcional)</label>
        <textarea id="notas" className="campo" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={500}
          placeholder="Ej: tocar timbre 2; tengo la receta del medicamento; alergias relevantes" />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="fila centro" style={{ marginTop: 8 }}>
          <button className="boton" disabled={enviando}>{enviando ? 'Procesando...' : 'Continuar al pago'}</button>
        </div>
      </form>
    </div>
  );
}
