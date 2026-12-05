import { useEffect, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  MdBackspace, MdHistory, MdHome, MdPerson, MdStar, MdStarBorder, MdRefresh,
  MdAttachMoney, MdVerifiedUser, MdHelp, MdAdminPanelSettings, MdLogout,
} from 'react-icons/md';
import type { IconType } from 'react-icons';
import { useSesion } from '../contexto/Sesion';
import { confirmar, vibrar } from '../lib/dialogos';

interface Pestana { a: string; texto: string; Icono: IconType }

/** Pestañas inferiores según el rol del usuario. */
function pestanasPorRol(rol: string | undefined, aprobado: boolean): Pestana[] {
  if (rol === 'admin') return [
    { a: '/', texto: 'Panel', Icono: MdAdminPanelSettings },
    { a: '/perfil', texto: 'Perfil', Icono: MdPerson },
  ];
  if (rol === 'especialista' && !aprobado) return [
    { a: '/', texto: 'Verificación', Icono: MdVerifiedUser },
    { a: '/soporte', texto: 'Soporte', Icono: MdHelp },
    { a: '/perfil', texto: 'Perfil', Icono: MdPerson },
  ];
  if (rol === 'especialista') return [
    { a: '/', texto: 'Inicio', Icono: MdHome },
    { a: '/actividad', texto: 'Historial', Icono: MdHistory },
    { a: '/ganancias', texto: 'Ganancias', Icono: MdAttachMoney },
    { a: '/perfil', texto: 'Perfil', Icono: MdPerson },
  ];
  return [
    { a: '/', texto: 'Inicio', Icono: MdHome },
    { a: '/actividad', texto: 'Actividad', Icono: MdHistory },
    { a: '/perfil', texto: 'Perfil', Icono: MdPerson },
  ];
}

export function NavInferior() {
  const { perfil, especialista } = useSesion();
  const pestanas = pestanasPorRol(perfil?.rol, especialista?.estado_verificacion === 'aprobado');
  return (
    <nav className="nav-inferior" aria-label="Navegación principal">
      {pestanas.map(({ a, texto, Icono }) => (
        <NavLink key={a} to={a} end={a === '/'} onClick={() => vibrar('suave')} className={({ isActive }) => (isActive ? 'activo' : '')}>
          <Icono aria-hidden />
          <span>{texto}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** Botón visible de cierre de sesión, con confirmación. */
export function BotonCerrarSesion({ compacto }: { compacto?: boolean }) {
  const { cerrarSesion } = useSesion();
  const navegar = useNavigate();
  async function salir() {
    if (!(await confirmar({ titulo: '¿Cerrar sesión?', aceptar: 'Cerrar sesión', peligro: true }))) return;
    await cerrarSesion();
    navegar('/', { replace: true });
  }
  return (
    <button className={compacto ? 'boton-mini salir' : 'boton salir'} onClick={salir}>
      <MdLogout /> Cerrar sesión
    </button>
  );
}

export function Volver({ a = '/', texto = 'Volver al menú', estilo }: { a?: string | number; texto?: string; estilo?: React.CSSProperties }) {
  const navegar = useNavigate();
  return (
    <button className="volver" style={estilo} onClick={() => (typeof a === 'number' ? navegar(a) : navegar(a))}>
      <MdBackspace /> {texto}
    </button>
  );
}

export function Cargando({ texto = 'Cargando...' }: { texto?: string }) {
  return (
    <div className="cargando">
      <MdRefresh className="girando" size={28} />&nbsp;{texto}
    </div>
  );
}

export function Aviso({ tipo = 'info', children }: { tipo?: 'info' | 'ok' | 'error' | 'alerta'; children: ReactNode }) {
  return <div className={`aviso ${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Modal({ abierto, alCerrar, oscuro, children }: { abierto: boolean; alCerrar: () => void; oscuro?: boolean; children: ReactNode }) {
  useEffect(() => {
    if (!abierto) return;
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrar(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [abierto, alCerrar]);
  if (!abierto) return null;
  return (
    <div className="fondo-modal" onClick={alCerrar}>
      <div className={`modal ${oscuro ? 'oscuro' : ''}`} role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

export function Estrellas({ valor, cambiar }: { valor: number; cambiar?: (n: number) => void }) {
  return (
    <div className="estrellas" role="radiogroup" aria-label="Calificación">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={valor === n} aria-label={`${n} estrella${n > 1 ? 's' : ''}`}
          onClick={() => cambiar?.(n)} disabled={!cambiar}>
          {n <= valor ? <MdStar /> : <MdStarBorder />}
        </button>
      ))}
    </div>
  );
}

/** Número de emergencias SAMU en Chile */
export const TELEFONO_SAMU = '131';

export async function llamarSOS() {
  vibrar('medio');
  const ok = await confirmar({
    titulo: '¿Llamar al SAMU?',
    mensaje: `Se marcará el ${TELEFONO_SAMU} para una emergencia médica.`,
    aceptar: `Llamar al ${TELEFONO_SAMU}`, cancelar: 'No es una emergencia', peligro: true,
  });
  if (ok) window.location.href = `tel:${TELEFONO_SAMU}`;
}

/** Marcadores grises animados mientras cargan los datos (más fluido que un texto de espera). */
export function Esqueleto({ filas = 3, alto = 100 }: { filas?: number; alto?: number }) {
  return (
    <div className="lista-tarjetas" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="esqueleto" style={{ height: alto, animationDelay: `${i * 0.12}s` }} />
      ))}
    </div>
  );
}
