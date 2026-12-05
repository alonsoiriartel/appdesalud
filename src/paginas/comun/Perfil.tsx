import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { MdAdminPanelSettings, MdEdit, MdHelp, MdStar, MdVerifiedUser } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { celularValido, formatearRut, nombreCompleto, normalizarCelular, rutValido } from '../../lib/formato';
import { useSesion } from '../../contexto/Sesion';
import { Aviso, BotonCerrarSesion, Modal, NavInferior } from '../../componentes/Comunes';
import { Avatar, SubirFoto } from '../../componentes/Avatar';

const TEXTO_VERIFICACION = {
  sin_documentos: ['Documentación pendiente', 'amarilla'],
  en_revision: ['En revisión', 'azul'],
  aprobado: ['Verificado', 'verde'],
  rechazado: ['Rechazado', 'rojo'],
} as const;

/** Perfil de usuario (Figma: "Perfil Usuario"). */
export default function Perfil() {
  const { perfil, especialista, recargar } = useSesion();
  const [editar, setEditar] = useState(false);
  const [f, setF] = useState({ nombres: '', apellidos: '', celular: '', rut: '' });
  const [error, setError] = useState('');

  if (!perfil) return null;

  function abrirEdicion() {
    setF({ nombres: perfil!.nombres, apellidos: perfil!.apellidos, celular: perfil!.celular ?? '', rut: perfil!.rut ?? '' });
    setError('');
    setEditar(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (f.rut && !rutValido(f.rut)) return setError('RUT no válido.');
    if (f.celular && !celularValido(f.celular)) return setError('Celular no válido.');
    const { error } = await supabase.from('perfiles').update({
      nombres: f.nombres.trim(), apellidos: f.apellidos.trim(),
      celular: f.celular ? normalizarCelular(f.celular) : null, rut: f.rut || null,
    }).eq('id', perfil!.id);
    if (error) return setError(mensajeError(error));
    await recargar();
    setEditar(false);
  }

  // Un especialista en revisión o verificado no puede cambiar su foto (se validó con su cédula)
  const puedeCambiarFoto = perfil.rol !== 'especialista' || !perfil.avatar_url
    || especialista?.estado_verificacion === 'sin_documentos' || especialista?.estado_verificacion === 'rechazado';

  const verif = especialista ? TEXTO_VERIFICACION[especialista.estado_verificacion] : null;

  return (
    <>
      <div style={{ background: 'var(--fondo)', boxShadow: '0 20px 30px rgba(0,0,0,.06)', height: 80, position: 'relative' }}
        className="fila centro">
        <h1 className="titulo-xl">Perfil Usuario</h1>
        <button className="boton-icono" onClick={abrirEdicion} aria-label="Editar perfil" style={{ position: 'absolute', right: 15, fontSize: 30 }}>
          <MdEdit />
        </button>
      </div>
      <div className="pantalla columna centro" style={{ paddingTop: 43 }}>
        <Avatar ruta={perfil.avatar_url} tamano={150} />
        {puedeCambiarFoto ? (
          <div style={{ marginTop: 8 }}>
            <SubirFoto texto={perfil.avatar_url ? 'Cambiar foto' : 'Agregar foto de perfil'} clase="boton-mini azul" />
          </div>
        ) : (
          <p className="texto-pequeno texto-suave centro" style={{ margin: '6px 0 0' }}>Foto verificada. Para cambiarla, contacte a soporte.</p>
        )}
        <h2 className="titulo-xl" style={{ marginTop: 6 }}>{nombreCompleto(perfil)}</h2>
        <p style={{ margin: 0, fontSize: 14 }}>{perfil.email}</p>
        {perfil.celular && <p className="texto-suave" style={{ margin: 0, fontSize: 13 }}>{perfil.celular}</p>}

        {especialista && verif && (
          <div className="columna centro" style={{ marginTop: 14, gap: 6 }}>
            <span className={`insignia ${verif[1]}`}><MdVerifiedUser style={{ verticalAlign: -2 }} /> {verif[0]}</span>
            {especialista.total_calificaciones > 0 && (
              <span className="semi" style={{ fontSize: 14 }}>
                <MdStar color="#fbc02d" style={{ verticalAlign: -3 }} /> {Number(especialista.calificacion_promedio).toFixed(1)} ({especialista.total_calificaciones} calificaciones)
              </span>
            )}
            {especialista.estado_verificacion !== 'aprobado' && <Link className="boton-mini azul" to="/">Ver verificación</Link>}
          </div>
        )}

        <div className="columna centro" style={{ marginTop: 60, gap: 14, width: '100%' }}>
          {perfil.rol === 'admin' && (
            <Link to="/admin" className="tarjeta fila entre" style={{ width: 307, height: 56, textDecoration: 'none', padding: '0 24px', borderRadius: 30 }}>
              <span className="semi texto-azul" style={{ fontSize: 18 }}>Panel de administración</span>
              <MdAdminPanelSettings size={30} color="var(--azul)" />
            </Link>
          )}
          <Link to="/soporte" className="tarjeta fila entre" style={{ width: 307, height: 56, textDecoration: 'none', padding: '0 24px', borderRadius: 30 }}>
            <span className="semi texto-azul" style={{ fontSize: 18 }}>Soporte del servicio</span>
            <MdHelp size={30} color="var(--azul)" />
          </Link>
          <div style={{ marginTop: 10 }}><BotonCerrarSesion /></div>
        </div>
      </div>
      <NavInferior />

      <Modal abierto={editar} alCerrar={() => setEditar(false)}>
        <form className="formulario-ancho" onSubmit={guardar}>
          <h2 className="titulo-l centro">Editar perfil</h2>
          <input className="campo" placeholder="Nombres" value={f.nombres} onChange={(e) => setF({ ...f, nombres: e.target.value })} required />
          <input className="campo" placeholder="Apellidos" value={f.apellidos} onChange={(e) => setF({ ...f, apellidos: e.target.value })} required />
          <input className="campo" placeholder="Celular" value={f.celular} onChange={(e) => setF({ ...f, celular: e.target.value })} />
          <input className="campo" placeholder="RUT o RUN" value={f.rut} onChange={(e) => setF({ ...f, rut: formatearRut(e.target.value) })} />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="fila centro"><button className="boton">Guardar</button></div>
        </form>
      </Modal>
    </>
  );
}
