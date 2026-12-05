import { useEffect, useState, type ReactNode } from 'react';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

/**
 * Diálogos de confirmación y avisos breves (toasts) propios de la app,
 * en reemplazo de las ventanas nativas del navegador.
 * Uso:  if (await confirmar({ titulo: '¿Cancelar?' })) ...
 *       notificar('Guardado', 'ok')
 */

export interface OpcionesConfirmar {
  titulo: string;
  mensaje?: ReactNode;
  aceptar?: string;
  cancelar?: string;
  peligro?: boolean; // botón principal en rojo
}

type Tipo = 'ok' | 'error' | 'info';
interface Aviso { id: number; texto: string; tipo: Tipo }
interface Pendiente extends OpcionesConfirmar { resolver: (v: boolean) => void }

let pendiente: Pendiente | null = null;
let avisos: Aviso[] = [];
const oyentes = new Set<() => void>();
const emitir = () => oyentes.forEach((f) => f());

export function confirmar(opciones: OpcionesConfirmar): Promise<boolean> {
  vibrar('suave');
  return new Promise((resolver) => {
    pendiente?.resolver(false);
    pendiente = { ...opciones, resolver };
    emitir();
  });
}

export function notificar(texto: string, tipo: Tipo = 'ok') {
  const id = Date.now() + Math.random();
  avisos = [...avisos, { id, texto, tipo }];
  emitir();
  if (tipo === 'ok') vibrar('exito');
  if (tipo === 'error') vibrar('error');
  setTimeout(() => { avisos = avisos.filter((a) => a.id !== id); emitir(); }, 3200);
}

/** Vibración breve (solo en teléfonos; en la web no hace nada). */
export function vibrar(tipo: 'suave' | 'medio' | 'exito' | 'error' = 'suave') {
  const p = tipo === 'exito' ? Haptics.notification({ type: NotificationType.Success })
    : tipo === 'error' ? Haptics.notification({ type: NotificationType.Error })
    : Haptics.impact({ style: tipo === 'medio' ? ImpactStyle.Medium : ImpactStyle.Light });
  p.catch(() => { /* sin soporte de vibración */ });
}

/** Se monta una sola vez en App.tsx. */
export function CapaDialogos() {
  const [, refrescar] = useState(0);
  useEffect(() => {
    const f = () => refrescar((n) => n + 1);
    oyentes.add(f);
    return () => { oyentes.delete(f); };
  }, []);

  const cerrar = (valor: boolean) => {
    pendiente?.resolver(valor);
    pendiente = null;
    emitir();
  };

  useEffect(() => {
    if (!pendiente) return;
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(false); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  return (
    <>
      {pendiente && (
        <div className="fondo-modal" onClick={() => cerrar(false)}>
          <div className="modal dialogo" role="alertdialog" aria-modal aria-labelledby="dialogo-titulo" onClick={(e) => e.stopPropagation()}>
            <h2 id="dialogo-titulo" className="titulo-l centro" style={{ fontSize: 18 }}>{pendiente.titulo}</h2>
            {pendiente.mensaje && <p className="centro texto-suave" style={{ fontSize: 14, margin: '8px 0 0' }}>{pendiente.mensaje}</p>}
            <div className="columna centro" style={{ gap: 8, marginTop: 20 }}>
              <button className="boton grande ancho" autoFocus
                style={pendiente.peligro ? { background: 'var(--rojo)' } : undefined} onClick={() => cerrar(true)}>
                {pendiente.aceptar ?? 'Aceptar'}
              </button>
              <button className="boton-texto" style={{ color: 'var(--texto-suave)' }} onClick={() => cerrar(false)}>
                {pendiente.cancelar ?? 'Volver'}
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="avisos" aria-live="polite">
        {avisos.map((a) => <div key={a.id} className={`aviso-flotante ${a.tipo}`}>{a.texto}</div>)}
      </div>
    </>
  );
}
