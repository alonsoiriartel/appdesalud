import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CapaDialogos } from './lib/dialogos';
import { ProveedorSesion, useSesion } from './contexto/Sesion';
import { Cargando } from './componentes/Comunes';
import InicioSesion from './paginas/auth/InicioSesion';
import Registro from './paginas/auth/Registro';
import { NuevaClave, Recuperar } from './paginas/auth/Recuperar';
import Terminos from './paginas/comun/Terminos';
import Soporte from './paginas/comun/Soporte';
import Perfil from './paginas/comun/Perfil';
import Actividad from './paginas/comun/Actividad';
import Chat from './paginas/comun/Chat';
import InicioPaciente from './paginas/paciente/Inicio';
import Solicitar from './paginas/paciente/Solicitar';
import Pago from './paginas/paciente/Pago';
import Seguimiento from './paginas/paciente/Seguimiento';
import MapaPaciente from './paginas/paciente/MapaPaciente';
import Recibo from './paginas/paciente/Recibo';
import Verificacion from './paginas/especialista/Verificacion';
import InicioEspecialista from './paginas/especialista/InicioEspecialista';
import AtencionEspecialista from './paginas/especialista/AtencionEspecialista';
import Ganancias from './paginas/especialista/Ganancias';
import Panel from './paginas/admin/Panel';

function Rutas() {
  const { cargando, sesion, perfil, especialista } = useSesion();

  if (cargando) return <Cargando />;

  // Sin sesión
  if (!sesion) {
    return (
      <Routes>
        <Route path="/" element={<InicioSesion />} />
        <Route path="/registro" element={<Registro />} />
        <Route path="/recuperar" element={<Recuperar />} />
        <Route path="/terminos" element={<Terminos />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  if (!perfil) return <Cargando texto="Cargando perfil..." />;

  const comunes = (
    <>
      <Route path="/perfil" element={<Perfil />} />
      <Route path="/soporte" element={<Soporte />} />
      <Route path="/terminos" element={<Terminos />} />
      <Route path="/nueva-clave" element={<NuevaClave />} />
    </>
  );

  if (perfil.rol === 'admin') {
    return (
      <Routes>
        <Route path="/" element={<Panel />} />
        <Route path="/admin" element={<Panel />} />
        <Route path="/actividad" element={<Panel />} />
        <Route path="/recibo/:id" element={<Recibo />} />
        {comunes}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  if (perfil.rol === 'especialista') {
    if (!especialista) return <Cargando />;
    if (especialista.estado_verificacion !== 'aprobado') {
      return (
        <Routes>
          <Route path="/" element={<Verificacion />} />
          <Route path="/verificacion" element={<Verificacion />} />
          {comunes}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      );
    }
    return (
      <Routes>
        <Route path="/" element={<InicioEspecialista />} />
        <Route path="/atencion-especialista/:id" element={<AtencionEspecialista />} />
        <Route path="/recibo/:id" element={<Recibo />} />
        <Route path="/actividad" element={<Actividad />} />
        <Route path="/ganancias" element={<Ganancias />} />
        <Route path="/chat/:id" element={<Chat />} />
        <Route path="/verificacion" element={<Verificacion />} />
        {comunes}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<InicioPaciente />} />
      <Route path="/solicitar/:servicioId" element={<Solicitar />} />
      <Route path="/pago/:id" element={<Pago />} />
      <Route path="/atencion/:id" element={<Seguimiento />} />
      <Route path="/atencion/:id/mapa" element={<MapaPaciente />} />
      <Route path="/recibo/:id" element={<Recibo />} />
      <Route path="/actividad" element={<Actividad />} />
      <Route path="/chat/:id" element={<Chat />} />
      {comunes}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/** Cada cambio de pantalla aparece con un fundido suave. */
function ConTransicion() {
  const ubicacion = useLocation();
  return (
    <div className="transicion-pantalla" key={ubicacion.pathname}>
      <Rutas />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ProveedorSesion>
        <div className="app">
          <ConTransicion />
        </div>
        <CapaDialogos />
      </ProveedorSesion>
    </BrowserRouter>
  );
}
