import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MdArrowBackIosNew, MdKeyboardArrowDown } from 'react-icons/md';
import { supabase } from '../../lib/supabase';
import { clp } from '../../lib/formato';
import { ESTADOS_ACTIVOS, TEXTO_ESTADO, type Categoria, type Servicio, type Solicitud } from '../../lib/tipos';
import { useSesion } from '../../contexto/Sesion';
import { IconoServicio } from '../../componentes/Iconos';
import { Esqueleto, NavInferior } from '../../componentes/Comunes';
import { Avatar, REQUISITOS_FOTO, SubirFoto } from '../../componentes/Avatar';

/** Menú del paciente: elegir tipo de servicio y prestación (Figma: "Menú paciente 1/2/3"). */
export default function InicioPaciente() {
  const { perfil } = useSesion();
  const navegar = useNavigate();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [enCurso, setEnCurso] = useState<Solicitud | null>(null);
  const [cargando, setCargando] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      const [c, s, a] = await Promise.all([
        supabase.from('categorias').select('*').order('orden'),
        supabase.from('servicios').select('*').order('orden'),
        supabase.from('solicitudes').select('*').in('estado', ESTADOS_ACTIVOS).limit(1).maybeSingle(),
      ]);
      setCategorias((c.data as Categoria[]) ?? []);
      setServicios((s.data as Servicio[]) ?? []);
      setEnCurso((a.data as Solicitud) ?? null);
      setCargando(false);
    })();
  }, []);

  useEffect(() => {
    const cerrar = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', cerrar);
    return () => document.removeEventListener('mousedown', cerrar);
  }, []);

  const lista = useMemo(() => servicios.filter((s) => s.categoria_id === categoriaId), [servicios, categoriaId]);
  const categoria = categorias.find((c) => c.id === categoriaId);

  return (
    <>
      <div className="pantalla" style={{ paddingTop: 113 }}>
        <div className="saludo">
          <div>
            <h1 className="titulo-xl">¡Hola, {perfil?.nombres.split(' ')[0] || 'bienvenido'}!</h1>
            <p className="subtitulo">¿Qué necesitas hoy?</p>
          </div>
          <Link to="/perfil" aria-label="Mi perfil" style={{ marginTop: -14 }}><Avatar ruta={perfil?.avatar_url} /></Link>
        </div>

        {perfil && !perfil.avatar_url && (
          <div className="tarjeta columna centro" style={{ marginTop: 20, gap: 8 }}>
            <p className="semi centro" style={{ margin: 0 }}>Agrega tu foto de perfil</p>
            <p className="texto-pequeno texto-suave centro" style={{ margin: 0 }}>
              Es obligatoria para solicitar atenciones: así el especialista puede reconocerte. {REQUISITOS_FOTO}
            </p>
            <SubirFoto />
          </div>
        )}

        {enCurso && (
          <Link to={`/atencion/${enCurso.id}`} className="aviso info" style={{ display: 'block', marginTop: 20, textDecoration: 'none' }}>
            Tienes una atención en curso: <b>{TEXTO_ESTADO[enCurso.estado]}</b> — toca para ver.
          </Link>
        )}

        <div className="selector" ref={ref}>
          <button className="selector-boton" onClick={() => setAbierto(!abierto)} aria-expanded={abierto} aria-haspopup="listbox">
            <span>{categoria?.nombre ?? 'Tipos de servicios'}</span>
            <MdKeyboardArrowDown size={22} />
          </button>
          {abierto && (
            <ul className="selector-lista" role="listbox">
              {categorias.map((c) => (
                <li key={c.id}>
                  <button className={c.id === categoriaId ? 'activo' : ''} role="option" aria-selected={c.id === categoriaId}
                    onClick={() => { setCategoriaId(c.id); setAbierto(false); }}>
                    {c.nombre}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cargando ? <Esqueleto /> : (
          <div className="lista-tarjetas">
            {categoriaId && lista.length === 0 && (
              <p className="subtitulo centro">No hay servicios disponibles en esta categoría por ahora.</p>
            )}
            {lista.map((s) => (
              <button key={s.id} className="tarjeta-servicio" onClick={() => navegar(`/solicitar/${s.id}`)}
                disabled={!!enCurso || !perfil?.avatar_url}
                title={enCurso ? 'Ya tienes una atención en curso' : !perfil?.avatar_url ? 'Agrega tu foto de perfil' : undefined}>
                <IconoServicio icono={s.icono} className="icono" />
                <span className="nombre">{s.nombre}</span>
                <MdArrowBackIosNew className="flecha" />
                <span className="precio">{clp(s.precio)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <NavInferior />
    </>
  );
}
