import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MdBackspace, MdCall, MdSend } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import { hora, nombreCompleto } from '../../lib/formato';
import { useMensajes, usePerfil, useSolicitud } from '../../lib/hooks';
import { useSesion } from '../../contexto/Sesion';
import { Cargando } from '../../componentes/Comunes';
import { Avatar } from '../../componentes/Avatar';

/** Chat entre paciente y especialista (pantalla nueva). */
export default function Chat() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { perfil } = useSesion();
  const { solicitud } = useSolicitud(id);
  const { mensajes, setMensajes } = useMensajes(id);
  const otroId = solicitud ? (solicitud.paciente_id === perfil?.id ? solicitud.especialista_id : solicitud.paciente_id) : null;
  const otro = usePerfil(otroId);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [mensajes.length]);

  if (!solicitud || !perfil) return <Cargando />;
  const activa = ['aceptada', 'en_camino', 'en_atencion'].includes(solicitud.estado);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    setTexto('');
    const { data, error } = await supabase.from('mensajes')
      .insert({ solicitud_id: id, autor_id: perfil!.id, texto: t }).select().single();
    if (error) { setError(mensajeError(error)); setTexto(t); return; }
    setMensajes((m) => (m.some((x) => x.id === data.id) ? m : [...m, data]));
  }

  return (
    <div className="chat">
      <div className="chat-cabecera">
        <button className="boton-icono" onClick={() => navegar(-1)} aria-label="Volver" style={{ color: 'var(--azul)', fontSize: 30 }}><MdBackspace /></button>
        <Avatar ruta={otro?.avatar_url} tamano={42} />
        <div style={{ flex: 1 }}>
          <p className="semi" style={{ margin: 0 }}>{nombreCompleto(otro) || 'Chat'}</p>
          <p className="texto-pequeno texto-suave" style={{ margin: 0 }}>{solicitud.servicio?.nombre}</p>
        </div>
        {otro?.celular && <a href={`tel:${otro.celular}`} aria-label="Llamar" style={{ color: 'var(--verde)', fontSize: 28, display: 'flex' }}><MdCall /></a>}
      </div>
      <div className="chat-mensajes">
        {mensajes.length === 0 && <p className="centro texto-suave texto-pequeno">Aún no hay mensajes.</p>}
        {mensajes.map((m) => (
          <div key={m.id} className={`burbuja ${m.autor_id === perfil.id ? 'mia' : ''}`}>
            {m.texto}
            <div className="hora">{hora(m.creado_en)}</div>
          </div>
        ))}
        <div ref={fin} />
      </div>
      {error && <p className="texto-rojo texto-pequeno centro">{error}</p>}
      {activa ? (
        <form className="chat-entrada" onSubmit={enviar}>
          <input className="campo" style={{ background: '#eceff1' }} value={texto} onChange={(e) => setTexto(e.target.value)}
            placeholder="Escribe un mensaje" maxLength={2000} aria-label="Mensaje" />
          <button className="boton-icono" style={{ color: 'var(--azul)', fontSize: 28 }} aria-label="Enviar"><MdSend /></button>
        </form>
      ) : (
        <p className="centro texto-suave texto-pequeno" style={{ padding: 16 }}>La atención terminó; el chat está cerrado.</p>
      )}
    </div>
  );
}
