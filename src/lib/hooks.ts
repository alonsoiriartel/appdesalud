import { useCallback, useEffect, useRef, useState } from 'react';
import { calcularRuta, type Ruta } from './rutas';
import { distanciaKm } from './formato';
import { supabase } from './supabase';
import { SELECT_SOLICITUD, type Especialista, type Mensaje, type Perfil, type Solicitud } from './tipos';

/** Solicitud en tiempo real (se actualiza sola cuando cambia en la base de datos). */
export function useSolicitud(id: string | undefined) {
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase.from('solicitudes').select(SELECT_SOLICITUD).eq('id', id).maybeSingle();
    setSolicitud((data as Solicitud) ?? null);
    setCargando(false);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    recargar();
    const canal = supabase
      .channel(`solicitud-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'solicitudes', filter: `id=eq.${id}` }, () => recargar())
      .subscribe();
    const intervalo = setInterval(recargar, 15000); // respaldo si se pierde la conexión en tiempo real
    return () => { supabase.removeChannel(canal); clearInterval(intervalo); };
  }, [id, recargar]);

  return { solicitud, cargando, recargar };
}

/** Perfil de la contraparte (paciente o especialista). */
export function usePerfil(id: string | null | undefined) {
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  useEffect(() => {
    if (!id) { setPerfil(null); return; }
    supabase.from('perfiles').select('*').eq('id', id).maybeSingle().then(({ data }) => setPerfil((data as Perfil) ?? null));
  }, [id]);
  return perfil;
}

/** Ubicación en vivo del especialista asignado (solo visible durante la atención). */
export function useEspecialistaEnVivo(id: string | null | undefined) {
  const [esp, setEsp] = useState<Especialista | null>(null);
  useEffect(() => {
    if (!id) { setEsp(null); return; }
    const cargar = () =>
      supabase.from('especialistas').select('*').eq('perfil_id', id).maybeSingle()
        .then(({ data }) => setEsp((data as Especialista) ?? null));
    cargar();
    const canal = supabase
      .channel(`esp-${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'especialistas', filter: `perfil_id=eq.${id}` },
        (p) => setEsp(p.new as Especialista))
      .subscribe();
    const intervalo = setInterval(cargar, 10000);
    return () => { supabase.removeChannel(canal); clearInterval(intervalo); };
  }, [id]);
  return esp;
}

export function useMensajes(solicitudId: string | undefined) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  useEffect(() => {
    if (!solicitudId) return;
    const cargar = () =>
      supabase.from('mensajes').select('*').eq('solicitud_id', solicitudId).order('creado_en')
        .then(({ data }) => setMensajes((data as Mensaje[]) ?? []));
    cargar();
    const canal = supabase
      .channel(`chat-${solicitudId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'mensajes', filter: `solicitud_id=eq.${solicitudId}` },
        (p) => setMensajes((m) => (m.some((x) => x.id === (p.new as Mensaje).id) ? m : [...m, p.new as Mensaje])))
      .subscribe();
    const intervalo = setInterval(cargar, 10000);
    return () => { supabase.removeChannel(canal); clearInterval(intervalo); };
  }, [solicitudId]);
  return { mensajes, setMensajes };
}

/**
 * Ruta en vivo entre dos puntos. Se recalcula solo cuando el origen se mueve
 * más de 120 m o cada 60 s, para no saturar el servicio de rutas.
 */
export function useRuta(origen: { lat: number; lng: number } | null, destino: { lat: number; lng: number } | null) {
  const [ruta, setRuta] = useState<Ruta | null>(null);
  const ultimo = useRef<{ o: { lat: number; lng: number }; d: { lat: number; lng: number }; t: number } | null>(null);
  const peticion = useRef(0);
  const oLat = origen?.lat, oLng = origen?.lng, dLat = destino?.lat, dLng = destino?.lng;

  useEffect(() => {
    if (oLat == null || oLng == null || dLat == null || dLng == null) { setRuta(null); ultimo.current = null; return; }
    const o = { lat: oLat, lng: oLng };
    const d = { lat: dLat, lng: dLng };
    const u = ultimo.current;
    const cambioDestino = !u || u.d.lat !== d.lat || u.d.lng !== d.lng;
    const movido = !u || distanciaKm(u.o, o) > 0.12;
    const vencido = !u || Date.now() - u.t > 60000;
    if (!cambioDestino && !movido && !vencido) return;
    ultimo.current = { o, d, t: Date.now() };
    const n = ++peticion.current; // solo se acepta la respuesta más reciente
    calcularRuta(o, d).then((r) => { if (n === peticion.current) setRuta(r); });
  }, [oLat, oLng, dLat, dLng]);

  return ruta;
}
