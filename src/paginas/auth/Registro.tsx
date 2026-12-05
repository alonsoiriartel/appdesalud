import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MdKeyboardArrowDown } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { celularValido, formatearRut, normalizarCelular, rutValido } from '../../lib/formato';
import { Aviso } from '../../componentes/Comunes';

export default function Registro() {
  const navegar = useNavigate();
  const [f, setF] = useState({
    nombres: '', apellidos: '', email: '', celular: '', rut: '', rol: '', clave: '', clave2: '',
  });
  const [acepta, setAcepta] = useState(false);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const cambiar = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: k === 'rut' ? formatearRut(e.target.value) : e.target.value });

  async function registrar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!f.rol) return setError('Indique si se registra como Especialista o Paciente.');
    if (!rutValido(f.rut)) return setError('El RUT o RUN no es válido.');
    if (!celularValido(f.celular)) return setError('Ingrese un celular chileno válido (ej: 9 1234 5678).');
    if (f.clave.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (f.clave !== f.clave2) return setError('Las contraseñas no coinciden.');
    if (!acepta) return setError('Debe aceptar los Términos y condiciones.');
    setEnviando(true);
    const { data, error } = await supabase.auth.signUp({
      email: f.email.trim(),
      password: f.clave,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          nombres: f.nombres.trim(), apellidos: f.apellidos.trim(),
          celular: normalizarCelular(f.celular), rut: f.rut, rol: f.rol,
        },
      },
    });
    setEnviando(false);
    if (error) return setError(mensajeError(error));
    if (data.session) navegar('/');
    else setConfirmar(true);
  }

  if (confirmar) {
    return (
      <div className="pantalla centrada sin-nav">
        <div className="tarjeta-panel centro" style={{ maxWidth: 330 }}>
          <h1 className="titulo-l">Revise su correo</h1>
          <p style={{ fontSize: 14 }}>
            Enviamos un enlace de confirmación a <b>{f.email}</b>. Ábralo para activar su cuenta y luego inicie sesión.
          </p>
          <Link className="boton" to="/">Ir a iniciar sesión</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pantalla centrada sin-nav">
      <h1 className="titulo-xl" style={{ marginBottom: 16 }}>Nuevo Usuario</h1>
      <form className="formulario" onSubmit={registrar} style={{ gap: 12 }}>
        <input className="campo" placeholder="Nombres" value={f.nombres} onChange={cambiar('nombres')} required autoComplete="given-name" aria-label="Nombres" />
        <input className="campo" placeholder="Apellidos" value={f.apellidos} onChange={cambiar('apellidos')} required autoComplete="family-name" aria-label="Apellidos" />
        <input className="campo" type="email" placeholder="Correo electrónico" value={f.email} onChange={cambiar('email')} required autoComplete="email" aria-label="Correo electrónico" />
        <input className="campo" type="tel" placeholder="Número de celular" value={f.celular} onChange={cambiar('celular')} required autoComplete="tel" aria-label="Número de celular" />
        <input className="campo" placeholder="RUT o RUN" value={f.rut} onChange={cambiar('rut')} required aria-label="RUT o RUN" />
        <div style={{ position: 'relative' }}>
          <select className="campo" value={f.rol} onChange={cambiar('rol')} required aria-label="Especialista o Paciente"
            style={{ color: '#000', fontWeight: f.rol ? 400 : 200 }}>
            <option value="" disabled>Especialista o Paciente</option>
            <option value="especialista">Especialista</option>
            <option value="paciente">Paciente</option>
          </select>
          <MdKeyboardArrowDown style={{ position: 'absolute', right: 16, top: 9, pointerEvents: 'none' }} size={18} />
        </div>
        <input className="campo" type="password" placeholder="Contraseña (mínimo 8 caracteres)" value={f.clave} onChange={cambiar('clave')} required autoComplete="new-password" aria-label="Contraseña" />
        <input className="campo" type="password" placeholder="Repetir contraseña" value={f.clave2} onChange={cambiar('clave2')} required autoComplete="new-password" aria-label="Repetir contraseña" />
        <label className="casilla" style={{ marginLeft: 9 }}>
          <input type="checkbox" checked={acepta} onChange={(e) => setAcepta(e.target.checked)} />
          <span>He leído y acepto los <Link to="/terminos" target="_blank">Términos y condiciones</Link></span>
        </label>
        {error && <Aviso tipo="error">{error}</Aviso>}
        <div className="fila centro" style={{ marginTop: 8 }}>
          <button className="boton" type="submit" disabled={enviando}>{enviando ? 'Registrando...' : 'Registrarse'}</button>
        </div>
        <p className="centro" style={{ fontSize: 11, fontWeight: 200 }}>
          ¿Ya tienes cuenta? <Link to="/" style={{ fontWeight: 600, textDecoration: 'none' }}>Inicia sesión</Link>
        </p>
      </form>
    </div>
  );
}
