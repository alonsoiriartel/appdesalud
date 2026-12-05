import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase, mensajeError } from '../../lib/supabase';
import { clp } from '../../lib/formato';
import {
  PASARELAS, formatearNumeroTarjeta, formatearVencimiento, tarjetaValida, vencimientoValido, type Pasarela,
} from '../../lib/pagos';
import { useSolicitud } from '../../lib/hooks';
import { IconoServicio } from '../../componentes/Iconos';
import { Aviso, Cargando, Volver } from '../../componentes/Comunes';
import { notificar } from '../../lib/dialogos';

/** Pantalla de pago (Figma: "Pago"). Hoy en modo simulado. */
export default function Pago() {
  const { id } = useParams();
  const navegar = useNavigate();
  const { solicitud } = useSolicitud(id);
  const [simulado, setSimulado] = useState(true);
  const [pasarela, setPasarela] = useState<Pasarela>(PASARELAS[0]);
  const [numero, setNumero] = useState('');
  const [venc, setVenc] = useState('');
  const [cvv, setCvv] = useState('');
  const [guardar, setGuardar] = useState(false);
  const [error, setError] = useState('');
  const [pagando, setPagando] = useState(false);

  useEffect(() => {
    supabase.from('configuracion').select('pagos_simulados').maybeSingle()
      .then(({ data }) => setSimulado(data?.pagos_simulados ?? true));
  }, []);

  useEffect(() => {
    if (solicitud && solicitud.estado !== 'pendiente_pago') navegar(`/atencion/${solicitud.id}`, { replace: true });
  }, [solicitud, navegar]);

  async function pagar(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (pasarela.pideTarjeta) {
      if (!tarjetaValida(numero)) return setError('El número de tarjeta no es válido.');
      if (!vencimientoValido(venc)) return setError('La fecha de caducidad no es válida.');
      if (!/^\d{3,4}$/.test(cvv)) return setError('El CVV no es válido.');
    }
    setPagando(true);
    try {
      await pasarela.pagar(id!, pasarela.pideTarjeta ? { numero, vencimiento: venc, cvv } : undefined);
      notificar('Pago realizado. Buscando especialista...');
      navegar(`/atencion/${id}`, { replace: true });
    } catch (err) {
      setError(mensajeError(err));
      setPagando(false);
    }
  }

  async function cancelar() {
    if (!id) return;
    await supabase.rpc('cancelar_solicitud', { p_solicitud_id: id });
    navegar('/', { replace: true });
  }

  if (!solicitud) return <Cargando />;

  return (
    <div className="pantalla sin-nav">
      <Volver />
      <div className="tarjeta-servicio" style={{ marginBottom: 24 }}>
        <IconoServicio icono={solicitud.servicio?.icono ?? 'salud'} className="icono" />
        <span className="nombre">{solicitud.servicio?.nombre}</span>
        <span className="precio">{clp(solicitud.precio)}</span>
      </div>

      {simulado && (
        <div style={{ marginBottom: 14 }}>
          <Aviso tipo="alerta"><b>Modo de prueba:</b> no se realizan cargos reales. Puede usar la tarjeta 4242 4242 4242 4242, cualquier fecha futura y CVV 123.</Aviso>
        </div>
      )}

      <form className="tarjeta-panel" onSubmit={pagar}>
        <h2 className="titulo-l" style={{ marginBottom: 14 }}>Pago</h2>

        <div className="columna" style={{ gap: 8, marginBottom: 18 }} role="radiogroup" aria-label="Medio de pago">
          {PASARELAS.map((p) => (
            <label key={p.id} className="casilla" style={{ fontSize: 13, fontWeight: 500 }}>
              <input type="radio" name="pasarela" checked={pasarela.id === p.id} onChange={() => setPasarela(p)} />
              <span>{p.nombre} <span className="texto-suave" style={{ fontWeight: 300 }}>· {p.descripcion}</span></span>
            </label>
          ))}
        </div>

        {pasarela.pideTarjeta ? (
          <>
            <label className="texto-pequeno" style={{ fontWeight: 300 }} htmlFor="num">Número de tarjeta (16 dígitos)</label>
            <input id="num" className="campo-linea" inputMode="numeric" autoComplete="cc-number" placeholder="0000 0000 0000 0000"
              value={numero} onChange={(e) => setNumero(formatearNumeroTarjeta(e.target.value))} />
            <div className="fila" style={{ gap: 40, marginTop: 14, alignItems: 'flex-start' }}>
              <div style={{ width: 140 }}>
                <label className="texto-pequeno" style={{ fontWeight: 300 }} htmlFor="venc">Fecha de caducidad</label>
                <input id="venc" className="campo-linea" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/AA"
                  value={venc} onChange={(e) => setVenc(formatearVencimiento(e.target.value))} />
              </div>
              <div style={{ width: 50 }}>
                <label className="texto-pequeno" style={{ fontWeight: 300 }} htmlFor="cvv">CVV</label>
                <input id="cvv" className="campo-linea" inputMode="numeric" autoComplete="cc-csc" placeholder="000" maxLength={4}
                  value={cvv} onChange={(e) => setCvv(e.target.value.replace(/\D/g, ''))} />
              </div>
            </div>
          </>
        ) : (
          <p className="texto-pequeno" style={{ fontWeight: 300 }}>
            Al pagar será dirigido a <b>{pasarela.nombre}</b> para completar la transacción de forma segura.
            {simulado && ' (En modo de prueba la confirmación es inmediata.)'}
          </p>
        )}

        {error && <div style={{ marginTop: 12 }}><Aviso tipo="error">{error}</Aviso></div>}

        <div className="columna centro" style={{ marginTop: 22, gap: 6 }}>
          <button className="boton" disabled={pagando}>{pagando ? 'Procesando pago...' : `Pagar ${clp(solicitud.precio)}`}</button>
          <button type="button" className="boton-texto rojo" onClick={cancelar} disabled={pagando}>Cancelar</button>
        </div>
      </form>

      {pasarela.pideTarjeta && (
        <label className="casilla" style={{ marginTop: 18 }}>
          <input type="checkbox" checked={guardar} onChange={(e) => setGuardar(e.target.checked)} />
          <span>Guardar la información de tu tarjeta {simulado && <span className="texto-suave">(disponible con la pasarela real)</span>}</span>
        </label>
      )}
      <p className="texto-pequeno texto-suave centro" style={{ marginTop: 16 }}>
        El pago queda retenido y solo se libera al especialista cuando confirmas que fuiste atendido.
      </p>
    </div>
  );
}
