import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/**
 * Fotos de perfil en el bucket privado "avatares".
 * Las imágenes se recortan en cuadrado y se reducen a 512 px antes de subirlas,
 * para que carguen rápido y no ocupen espacio innecesario.
 */

const LADO = 512;

/** Recorta al centro en cuadrado, reduce a 512 px y convierte a JPEG. */
export async function procesarFoto(archivo: File): Promise<Blob> {
  if (!archivo.type.startsWith('image/')) throw new Error('El archivo debe ser una imagen.');
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, mal) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => mal(new Error('No se pudo leer la imagen. Pruebe con una foto JPG o PNG.'));
      i.src = url;
    });
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - lado) / 2;
    const sy = (img.naturalHeight - lado) / 2;
    const canvas = document.createElement('canvas');
    canvas.width = LADO;
    canvas.height = LADO;
    canvas.getContext('2d')!.drawImage(img, sx, sy, lado, lado, 0, 0, LADO, LADO);
    return await new Promise<Blob>((ok, mal) =>
      canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo procesar la imagen.'))), 'image/jpeg', 0.85));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Sube la foto, la asigna al perfil y borra la anterior. Devuelve la nueva ruta. */
export async function subirFotoPerfil(usuarioId: string, archivo: File, anterior?: string | null): Promise<string> {
  const blob = await procesarFoto(archivo);
  const ruta = `${usuarioId}/${Date.now()}.jpg`;
  const { error: e1 } = await supabase.storage.from('avatares').upload(ruta, blob, { contentType: 'image/jpeg' });
  if (e1) throw e1;
  const { error: e2 } = await supabase.from('perfiles').update({ avatar_url: ruta }).eq('id', usuarioId);
  if (e2) {
    await supabase.storage.from('avatares').remove([ruta]);
    throw e2;
  }
  if (anterior && anterior !== ruta) await supabase.storage.from('avatares').remove([anterior]);
  cache.delete(ruta);
  return ruta;
}

// Las URL firmadas duran 1 hora; se guardan en memoria para no pedirlas en cada pantalla.
const cache = new Map<string, { url: string; vence: number }>();
const pendientes = new Map<string, Promise<string | null>>();

async function urlFirmada(ruta: string): Promise<string | null> {
  const c = cache.get(ruta);
  if (c && c.vence > Date.now()) return c.url;
  if (!pendientes.has(ruta)) {
    pendientes.set(ruta, supabase.storage.from('avatares').createSignedUrl(ruta, 3600).then(({ data }) => {
      pendientes.delete(ruta);
      if (!data?.signedUrl) return null;
      cache.set(ruta, { url: data.signedUrl, vence: Date.now() + 55 * 60 * 1000 });
      return data.signedUrl;
    }));
  }
  return pendientes.get(ruta)!;
}

/** URL visible de una foto de perfil (o null si no tiene o no hay permiso). */
export function useFotoUrl(ruta: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => (ruta ? cache.get(ruta)?.url ?? null : null));
  useEffect(() => {
    if (!ruta) { setUrl(null); return; }
    let vigente = true;
    urlFirmada(ruta).then((u) => { if (vigente) setUrl(u); });
    return () => { vigente = false; };
  }, [ruta]);
  return url;
}
