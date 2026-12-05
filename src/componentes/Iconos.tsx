import type { IconType } from 'react-icons';
import {
  MdAccessibilityNew, MdVisibility, MdPsychology,
  MdRestaurant, MdDirectionsWalk, MdLocalHospital, MdPregnantWoman,
} from 'react-icons/md';
import { FaStethoscope, FaSyringe, FaBandage } from 'react-icons/fa6';

/** Íconos de servicio (equivalentes a los del diseño en Figma). */
const ICONOS: Record<string, IconType> = {
  inyeccion: FaSyringe,
  curacion: FaBandage,
  chequeo: FaStethoscope,
  matroneria: MdPregnantWoman,
  kine: MdAccessibilityNew,
  ojo: MdVisibility,
  mente: MdPsychology,
  nutricion: MdRestaurant,
  pie: MdDirectionsWalk,
  salud: MdLocalHospital,
};

export const LISTA_ICONOS = Object.keys(ICONOS);

export function IconoServicio({ icono, tamano, className }: { icono: string; tamano?: number; className?: string }) {
  const Icono = ICONOS[icono] ?? MdLocalHospital;
  return <Icono size={tamano} className={className} aria-hidden />;
}
