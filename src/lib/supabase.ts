import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string;
const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

if (!url || !clave) {
  throw new Error('Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env');
}

export const supabase = createClient(url, clave, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
});

/** Convierte errores de Supabase/Postgres en un mensaje legible en español. */
export function mensajeError(e: unknown): string {
  const m = (e as { message?: string })?.message ?? String(e);
  if (m.includes('Invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (m.includes('Email not confirmed')) return 'Debe confirmar su correo antes de ingresar. Revise su bandeja de entrada.';
  if (m.includes('User already registered')) return 'Ya existe una cuenta con ese correo.';
  if (m.includes('Password should be at least')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (m.includes('rate limit')) return 'Demasiados intentos. Espere unos minutos e intente nuevamente.';
  if (m.includes('Failed to fetch')) return 'Sin conexión. Revise su internet e intente nuevamente.';
  return m;
}
