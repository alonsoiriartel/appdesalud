import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase, mensajeError } from '../../lib/supabase';
import { Aviso } from '../../componentes/Comunes';

export default function InicioSesion() {
  const [email, setEmail] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setError('');
    setEnviando(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: clave });
    setEnviando(false);
    if (error) setError(mensajeError(error));
    // Al iniciar sesión, el enrutador redirige automáticamente al inicio
  }

  return (
    <div className="pantalla centrada sin-nav">
      <h1 className="titulo-xl" style={{ marginBottom: 12 }}>Iniciar sesión</h1>
      <form className="formulario" onSubmit={entrar}>
        <input className="campo" type="email" placeholder="Correo electrónico" autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} required aria-label="Correo electrónico" />
        <input className="campo" type="password" placeholder="Contraseña" autoComplete="current-password"
          value={clave} onChange={(e) => setClave(e.target.value)} required aria-label="Contraseña" />
        <Link to="/recuperar" style={{ fontSize: 9, fontWeight: 600, marginLeft: 24, textDecoration: 'none' }}>
          ¿Olvidaste tu contraseña?
        </Link>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="fila centro" style={{ marginTop: 10 }}>
          <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Entrando...' : 'Entrar'}</button>
        </div>
      </form>
      <p className="centro" style={{ fontSize: 11, fontWeight: 200, marginTop: 16, lineHeight: 1.5 }}>
        ¿No tienes una cuenta?<br />
        <Link to="/registro" style={{ fontWeight: 600, textDecoration: 'none' }}>Regístrate aquí</Link>
      </p>
    </div>
  );
}
