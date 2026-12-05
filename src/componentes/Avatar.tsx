import { useRef, useState, type CSSProperties } from 'react';
import { MdCameraAlt, MdPerson } from 'react-icons/md';
import { subirFotoPerfil, useFotoUrl } from '../lib/fotos';
import { mensajeError } from '../lib/supabase';
import { useSesion } from '../contexto/Sesion';

/** Foto de perfil circular. Si no hay foto, muestra el ícono de persona. */
export function Avatar({ ruta, tamano = 40, alt = 'Foto de perfil', estilo }: {
  ruta: string | null | undefined; tamano?: number; alt?: string; estilo?: CSSProperties;
}) {
  const url = useFotoUrl(ruta);
  return (
    <span className="avatar" style={{ width: tamano, height: tamano, fontSize: tamano * 0.6, ...estilo }}>
      {url ? <img src={url} alt={alt} /> : <MdPerson aria-label={alt} />}
    </span>
  );
}

/**
 * Botón para tomar o elegir la foto de perfil del usuario actual.
 * En el teléfono abre directamente la cámara frontal.
 */
export function SubirFoto({ texto = 'Tomar foto de perfil', clase = 'boton azul', alSubir }: {
  texto?: string; clase?: string; alSubir?: () => void;
}) {
  const { perfil, recargar } = useSesion();
  const entrada = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState('');

  async function elegir(archivo: File | undefined) {
    if (!archivo || !perfil) return;
    setError('');
    setSubiendo(true);
    try {
      await subirFotoPerfil(perfil.id, archivo, perfil.avatar_url);
      await recargar();
      alSubir?.();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setSubiendo(false);
      if (entrada.current) entrada.current.value = '';
    }
  }

  return (
    <div className="columna centro" style={{ gap: 6 }}>
      <button type="button" className={clase} onClick={() => entrada.current?.click()} disabled={subiendo}>
        <MdCameraAlt /> {subiendo ? 'Subiendo...' : texto}
      </button>
      <input ref={entrada} type="file" accept="image/*" capture="user" hidden
        onChange={(e) => elegir(e.target.files?.[0])} />
      {error && <span className="texto-pequeno texto-rojo centro">{error}</span>}
    </div>
  );
}

export const REQUISITOS_FOTO = 'Foto de su rostro, de frente, con buena luz, sin lentes de sol ni gorro, solo usted en la imagen.';
