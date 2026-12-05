import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase, mensajeError } from '../../lib/supabase';
import { Aviso } from '../../componentes/Comunes';

/** Solicitar enlace de recuperación de contraseña. */
export function Recuperar() {
  const [email, setEmail] = useState('');
  const [estado, setEstado] = useState<'' | 'enviado' | 'enviando'>('');
  const [error, setError] = useState('');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setEstado('enviando');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nueva-clave`,
    });
    if (error) { setError(mensajeError(error)); setEstado(''); }
    else setEstado('enviado');
  }

  return (
    <div className="pantalla centrada sin-nav">
      <h1 className="titulo-xl" style={{ marginBottom: 12 }}>Recuperar contraseña</h1>
      {estado === 'enviado' ? (
        <div className="formulario">
          <Aviso tipo="ok">Si el correo está registrado, recibirá un enlace para crear una nueva contraseña.</Aviso>
          <div className="fila centro"><Link className="boton" to="/">Volver</Link></div>
        </div>
      ) : (
        <form className="formulario" onSubmit={enviar}>
          <input className="campo" type="email" placeholder="Correo electrónico" value={email}
            onChange={(e) => setEmail(e.target.value)} required aria-label="Correo electrónico" />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="fila centro" style={{ marginTop: 8 }}>
            <button className="boton" disabled={estado === 'enviando'}>Enviar enlace</button>
          </div>
          <Link to="/" className="centro" style={{ fontSize: 11, fontWeight: 600, textDecoration: 'none' }}>Volver</Link>
        </form>
      )}
    </div>
  );
}

/** Definir nueva contraseña (al volver desde el enlace del correo). */
export function NuevaClave() {
  const navegar = useNavigate();
  const [clave, setClave] = useState('');
  const [clave2, setClave2] = useState('');
  const [error, setError] = useState('');

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (clave.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (clave !== clave2) return setError('Las contraseñas no coinciden.');
    const { error } = await supabase.auth.updateUser({ password: clave });
    if (error) return setError(mensajeError(error));
    navegar('/');
  }

  return (
    <div className="pantalla centrada sin-nav">
      <h1 className="titulo-xl" style={{ marginBottom: 12 }}>Nueva contraseña</h1>
      <form className="formulario" onSubmit={guardar}>
        <input className="campo" type="password" placeholder="Nueva contraseña" value={clave} onChange={(e) => setClave(e.target.value)} required autoComplete="new-password" />
        <input className="campo" type="password" placeholder="Repetir contraseña" value={clave2} onChange={(e) => setClave2(e.target.value)} required autoComplete="new-password" />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="fila centro" style={{ marginTop: 8 }}><button className="boton">Guardar</button></div>
      </form>
    </div>
  );
}
