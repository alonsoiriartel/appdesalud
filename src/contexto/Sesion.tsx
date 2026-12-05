import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { Especialista, Perfil } from '../lib/tipos';

interface EstadoSesion {
  cargando: boolean;
  sesion: Session | null;
  perfil: Perfil | null;
  especialista: Especialista | null;
  recargar: () => Promise<void>;
  cerrarSesion: () => Promise<void>;
}

const Contexto = createContext<EstadoSesion | null>(null);

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [cargando, setCargando] = useState(true);
  const [sesion, setSesion] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [especialista, setEspecialista] = useState<Especialista | null>(null);

  const cargarPerfil = useCallback(async (s: Session | null) => {
    if (!s) { setPerfil(null); setEspecialista(null); return; }
    const { data: p } = await supabase.from('perfiles').select('*').eq('id', s.user.id).maybeSingle();
    setPerfil((p as Perfil) ?? null);
    if (p?.rol === 'especialista') {
      const { data: e } = await supabase.from('especialistas').select('*').eq('perfil_id', s.user.id).maybeSingle();
      setEspecialista((e as Especialista) ?? null);
    } else {
      setEspecialista(null);
    }
  }, []);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSesion(data.session);
      await cargarPerfil(data.session);
      setCargando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSesion(s);
      // Se difiere para no bloquear el callback de autenticación
      setTimeout(() => { cargarPerfil(s); }, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [cargarPerfil]);

  const valor: EstadoSesion = {
    cargando,
    sesion,
    perfil,
    especialista,
    recargar: () => cargarPerfil(sesion),
    cerrarSesion: async () => { await supabase.auth.signOut(); },
  };

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion(): EstadoSesion {
  const c = useContext(Contexto);
  if (!c) throw new Error('useSesion debe usarse dentro de ProveedorSesion');
  return c;
}
