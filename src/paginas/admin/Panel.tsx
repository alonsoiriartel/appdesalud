import { useCallback, useEffect, useState } from 'react';
import { supabase, mensajeError } from '../../lib/supabase';
import { clp, fecha, nombreCompleto } from '../../lib/formato';
import { NOMBRE_PROVEEDOR } from '../../lib/pagos';
import {
  SELECT_SOLICITUD, TEXTO_ESTADO, TEXTO_PAGO,
  type Categoria, type Especialista, type Perfil, type Servicio, type Solicitud, type TipoDocumento,
} from '../../lib/tipos';
import { LISTA_ICONOS, IconoServicio } from '../../componentes/Iconos';
import { Aviso, Cargando, NavInferior } from '../../componentes/Comunes';
import { URL_RNPI } from '../especialista/Verificacion';
import { Avatar } from '../../componentes/Avatar';
import { confirmar, notificar } from '../../lib/dialogos';

type Pestana = 'verificaciones' | 'servicios' | 'solicitudes' | 'configuracion';

/** Panel de administración (pantalla nueva). Solo usuarios con rol "admin". */
export default function Panel() {
  const [pestana, setPestana] = useState<Pestana>('verificaciones');
  return (
    <>
      <div className="pantalla" style={{ paddingTop: 50 }}>
        <h1 className="titulo-xl">Administración</h1>
        <div className="pestanas" role="tablist">
          {(['verificaciones', 'servicios', 'solicitudes', 'configuracion'] as Pestana[]).map((p) => (
            <button key={p} role="tab" aria-selected={pestana === p} className={pestana === p ? 'activo' : ''} onClick={() => setPestana(p)}>
              {{ verificaciones: 'Verificaciones', servicios: 'Servicios y precios', solicitudes: 'Atenciones', configuracion: 'Configuración' }[p]}
            </button>
          ))}
        </div>
        {pestana === 'verificaciones' && <Verificaciones />}
        {pestana === 'servicios' && <Servicios />}
        {pestana === 'solicitudes' && <Solicitudes />}
        {pestana === 'configuracion' && <Configuracion />}
      </div>
      <NavInferior />
    </>
  );
}

type EspConPerfil = Especialista & { perfil: Perfil; categoria: { nombre: string } | null };
const NOMBRE_DOC: Record<TipoDocumento, string> = {
  cedula_frontal: 'Cédula (frente)', cedula_reverso: 'Cédula (reverso)', selfie: 'Selfie', titulo: 'Título',
};

function Verificaciones() {
  const [filtro, setFiltro] = useState<'en_revision' | 'aprobado' | 'rechazado' | 'sin_documentos'>('en_revision');
  const [lista, setLista] = useState<EspConPerfil[] | null>(null);

  const cargar = useCallback(async () => {
    setLista(null);
    const { data } = await supabase.from('especialistas')
      .select('*, perfil:perfiles!especialistas_perfil_id_fkey(*), categoria:categorias(nombre)')
      .eq('estado_verificacion', filtro);
    setLista((data as EspConPerfil[]) ?? []);
  }, [filtro]);
  useEffect(() => { cargar(); }, [cargar]);

  return (
    <div className="columna">
      <select className="campo" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} aria-label="Filtrar">
        <option value="en_revision">Pendientes de revisión</option>
        <option value="aprobado">Aprobados</option>
        <option value="rechazado">Rechazados</option>
        <option value="sin_documentos">Sin documentos</option>
      </select>
      {!lista ? <Cargando /> : lista.length === 0 ? <p className="subtitulo">No hay especialistas en este estado.</p>
        : lista.map((e) => <FichaEspecialista key={e.perfil_id} esp={e} alCambiar={cargar} />)}
    </div>
  );
}

function FichaEspecialista({ esp, alCambiar }: { esp: EspConPerfil; alCambiar: () => void }) {
  const [docs, setDocs] = useState<{ tipo: TipoDocumento; url: string; pdf: boolean }[]>([]);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('documentos_verificacion').select('*').eq('especialista_id', esp.perfil_id);
      const firmados = await Promise.all((data ?? []).map(async (d) => {
        const { data: s } = await supabase.storage.from('verificaciones').createSignedUrl(d.ruta, 600);
        return { tipo: d.tipo as TipoDocumento, url: s?.signedUrl ?? '', pdf: d.ruta.endsWith('.pdf') };
      }));
      setDocs(firmados);
    })();
  }, [esp.perfil_id]);

  async function revisar(aprobar: boolean) {
    if (!aprobar && !motivo.trim()) return setError('Indique el motivo del rechazo.');
    if (aprobar && !(await confirmar({ titulo: '¿Aprobar especialista?', mensaje: `Confirme que verificó la identidad, la foto, el título y el registro de ${nombreCompleto(esp.perfil)}.`, aceptar: 'Aprobar' }))) return;
    const { error } = await supabase.rpc('revisar_especialista', { p_especialista_id: esp.perfil_id, p_aprobar: aprobar, p_motivo: motivo });
    if (error) setError(mensajeError(error));
    else { notificar(aprobar ? 'Especialista aprobado' : 'Especialista rechazado', aprobar ? 'ok' : 'info'); alCambiar(); }
  }

  return (
    <div className="tarjeta columna" style={{ gap: 6 }}>
      <div className="fila">
        <Avatar ruta={esp.perfil?.avatar_url} tamano={56} />
        <p className="semi" style={{ margin: 0 }}>{nombreCompleto(esp.perfil)}</p>
      </div>
      <p className="texto-pequeno" style={{ margin: 0 }}>
        RUT {esp.perfil?.rut ?? '—'} · {esp.perfil?.email} · {esp.perfil?.celular}<br />
        Especialidad: <b>{esp.categoria?.nombre ?? '—'}</b> · Registro SIS: <b>{esp.registro_sis ?? '—'}</b>{' '}
        <a href={URL_RNPI} target="_blank" rel="noreferrer" className="texto-azul">verificar en Superintendencia</a>
      </p>
      {esp.motivo_rechazo && <p className="texto-pequeno texto-rojo" style={{ margin: 0 }}>Motivo de rechazo: {esp.motivo_rechazo}</p>}
      <div className="documentos">
        {docs.map((d) => (
          <a key={d.tipo} href={d.url} target="_blank" rel="noreferrer">
            {d.pdf ? <div className="fila centro" style={{ height: '100%' }}>PDF</div> : <img src={d.url} alt={NOMBRE_DOC[d.tipo]} />}
            <span>{NOMBRE_DOC[d.tipo]}</span>
          </a>
        ))}
      </div>
      <p className="texto-pequeno texto-suave" style={{ margin: 0 }}>
        Compare la foto de perfil y la selfie con la foto de la cédula; verifique que el nombre y RUN coincidan con el título y con el Registro de Prestadores.
        Si la foto de perfil no corresponde a la persona, rechace indicando el motivo.
      </p>
      {esp.estado_verificacion === 'en_revision' && (
        <>
          <input className="campo" placeholder="Motivo (obligatorio si rechaza)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div className="fila" style={{ gap: 8 }}>
            <button className="boton verde" style={{ minWidth: 0, flex: 1 }} onClick={() => revisar(true)}>Aprobar</button>
            <button className="boton" style={{ minWidth: 0, flex: 1, background: 'var(--rojo)' }} onClick={() => revisar(false)}>Rechazar</button>
          </div>
        </>
      )}
      {esp.estado_verificacion === 'aprobado' && (
        <button className="boton-texto rojo" onClick={() => { setMotivo('Suspendido por administración'); revisar(false); }}>Suspender</button>
      )}
    </div>
  );
}

function Servicios() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [nuevo, setNuevo] = useState({ categoria_id: '', nombre: '', precio: '', icono: 'salud' });
  const [aviso, setAviso] = useState('');

  const cargar = useCallback(async () => {
    const [c, s] = await Promise.all([
      supabase.from('categorias').select('*').order('orden'),
      supabase.from('servicios').select('*').order('categoria_id').order('orden'),
    ]);
    setCategorias((c.data as Categoria[]) ?? []);
    setServicios((s.data as Servicio[]) ?? []);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  async function actualizar(id: number, cambios: Partial<Servicio>) {
    const { error } = await supabase.from('servicios').update(cambios).eq('id', id);
    if (error) setAviso(mensajeError(error)); else { setAviso(''); notificar('Precio guardado'); }
    cargar();
  }

  async function crear() {
    if (!nuevo.categoria_id || !nuevo.nombre.trim() || !Number(nuevo.precio)) return setAviso('Complete categoría, nombre y precio.');
    const { error } = await supabase.from('servicios').insert({
      categoria_id: Number(nuevo.categoria_id), nombre: nuevo.nombre.trim(), precio: Number(nuevo.precio), icono: nuevo.icono, orden: 99,
    });
    if (error) setAviso(mensajeError(error)); else { setAviso(''); notificar('Servicio creado'); }
    if (!error) setNuevo({ categoria_id: '', nombre: '', precio: '', icono: 'salud' });
    cargar();
  }

  return (
    <div className="columna">
      {aviso && <Aviso tipo={aviso.startsWith('Guardado') || aviso.startsWith('Servicio creado') ? 'ok' : 'error'}>{aviso}</Aviso>}
      {categorias.map((c) => (
        <div key={c.id} className="tarjeta">
          <p className="semi" style={{ margin: '0 0 6px' }}>{c.nombre}</p>
          <table className="tabla-simple">
            <tbody>
              {servicios.filter((s) => s.categoria_id === c.id).map((s) => (
                <tr key={s.id}>
                  <td><IconoServicio icono={s.icono} className="texto-azul" /> {s.nombre}</td>
                  <td>
                    <input className="input-precio" type="number" min={0} step={500} defaultValue={s.precio} aria-label={`Precio ${s.nombre}`}
                      onBlur={(e) => Number(e.target.value) !== s.precio && actualizar(s.id, { precio: Number(e.target.value) })} />
                  </td>
                  <td>
                    <label className="casilla"><input type="checkbox" checked={s.activo} onChange={(e) => actualizar(s.id, { activo: e.target.checked })} /> Activo</label>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <div className="tarjeta columna" style={{ gap: 8 }}>
        <p className="semi" style={{ margin: 0 }}>Nuevo servicio</p>
        <select className="campo" value={nuevo.categoria_id} onChange={(e) => setNuevo({ ...nuevo, categoria_id: e.target.value })}>
          <option value="">Categoría...</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <input className="campo" placeholder="Nombre del servicio" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
        <input className="campo" placeholder="Precio (CLP)" type="number" value={nuevo.precio} onChange={(e) => setNuevo({ ...nuevo, precio: e.target.value })} />
        <select className="campo" value={nuevo.icono} onChange={(e) => setNuevo({ ...nuevo, icono: e.target.value })}>
          {LISTA_ICONOS.map((i) => <option key={i} value={i}>Ícono: {i}</option>)}
        </select>
        <button className="boton" onClick={crear}>Agregar</button>
      </div>
    </div>
  );
}

function Solicitudes() {
  const [lista, setLista] = useState<Solicitud[] | null>(null);
  useEffect(() => {
    supabase.from('solicitudes').select(SELECT_SOLICITUD).order('creada_en', { ascending: false }).limit(100)
      .then(({ data }) => setLista((data as Solicitud[]) ?? []));
  }, []);
  if (!lista) return <Cargando />;
  const totalLiberado = lista.filter((s) => s.pago?.estado === 'liberado').reduce((a, s) => a + s.precio, 0);
  const totalRetenido = lista.filter((s) => s.pago?.estado === 'retenido').reduce((a, s) => a + s.precio, 0);
  return (
    <div className="columna">
      <div className="fila" style={{ gap: 10 }}>
        <div className="tarjeta" style={{ flex: 1 }}><p className="texto-pequeno texto-suave" style={{ margin: 0 }}>Retenido</p><p className="semi" style={{ margin: 0 }}>{clp(totalRetenido)}</p></div>
        <div className="tarjeta" style={{ flex: 1 }}><p className="texto-pequeno texto-suave" style={{ margin: 0 }}>Liberado</p><p className="semi texto-verde" style={{ margin: 0 }}>{clp(totalLiberado)}</p></div>
      </div>
      <div className="tarjeta" style={{ overflowX: 'auto' }}>
        <table className="tabla-simple">
          <thead><tr><th>Fecha</th><th>Servicio</th><th>Estado</th><th>Pago</th></tr></thead>
          <tbody>
            {lista.map((s) => (
              <tr key={s.id}>
                <td>{fecha(s.creada_en)}</td>
                <td>{s.servicio?.nombre}<br /><span className="texto-suave">{clp(s.precio)}</span></td>
                <td>{TEXTO_ESTADO[s.estado]}</td>
                <td>{s.pago ? <>{TEXTO_PAGO[s.pago.estado]}<br /><span className="texto-suave">{NOMBRE_PROVEEDOR[s.pago.proveedor]}</span></> : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Configuracion() {
  const [simulado, setSimulado] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.from('configuracion').select('*').maybeSingle().then(({ data }) => setSimulado(data?.pagos_simulados ?? true));
  }, []);
  if (simulado === null) return <Cargando />;
  return (
    <div className="columna">
      <div className="tarjeta">
        <p className="semi" style={{ margin: 0 }}>Pagos</p>
        <p className="texto-pequeno" style={{ margin: '4px 0 0' }}>
          Modo actual: <b>{simulado ? 'Simulado (sin cobros reales)' : 'Pasarela real'}</b>.
          Los pagos reales se activan al integrar Mercado Pago, Webpay o Flow (ver docs/PAGOS.md del proyecto).
        </p>
      </div>
      <div className="tarjeta">
        <p className="semi" style={{ margin: 0 }}>Verificación automática</p>
        <p className="texto-pequeno" style={{ margin: '4px 0 0' }}>
          Hoy la verificación de especialistas es manual. El sistema está preparado para incorporar un servicio
          de verificación de identidad (lectura de cédula, prueba de vida y comparación facial). Ver docs/VERIFICACION.md.
        </p>
      </div>
    </div>
  );
}
