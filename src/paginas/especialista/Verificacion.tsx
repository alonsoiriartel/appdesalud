import { useEffect, useState } from 'react';
import { MdCheckCircle, MdCloudUpload } from 'react-icons/md';
import { supabase, mensajeError } from '../../lib/supabase';
import type { Categoria, TipoDocumento } from '../../lib/tipos';
import { useSesion } from '../../contexto/Sesion';
import { Aviso, BotonCerrarSesion, Cargando, NavInferior } from '../../componentes/Comunes';
import { Avatar, REQUISITOS_FOTO, SubirFoto } from '../../componentes/Avatar';

const DOCUMENTOS: { tipo: TipoDocumento; titulo: string; ayuda: string; captura?: 'user' | 'environment'; acepta: string }[] = [
  { tipo: 'cedula_frontal', titulo: 'Cédula de identidad (frente)', ayuda: 'Foto nítida, sin reflejos', captura: 'environment', acepta: 'image/*' },
  { tipo: 'cedula_reverso', titulo: 'Cédula de identidad (reverso)', ayuda: 'Foto nítida, sin reflejos', captura: 'environment', acepta: 'image/*' },
  { tipo: 'selfie', titulo: 'Selfie (foto de su rostro)', ayuda: 'De frente, con buena luz, sin lentes', captura: 'user', acepta: 'image/*' },
  { tipo: 'titulo', titulo: 'Título profesional o técnico', ayuda: 'Foto o PDF del título o certificado', acepta: 'image/*,application/pdf' },
];

/** URL pública de consulta del Registro Nacional de Prestadores Individuales de Salud. */
export const URL_RNPI = 'https://rnpi.superdesalud.gob.cl/';

/**
 * Verificación del especialista (pantalla nueva).
 * Hoy la aprobación la hace un administrador. El diseño deja preparado el
 * campo especialistas.verificacion_automatica para integrar más adelante un
 * servicio de verificación de identidad (documento + prueba de vida + rostro).
 */
export default function Verificacion() {
  const { perfil, especialista, recargar } = useSesion();
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [subidos, setSubidos] = useState<Set<TipoDocumento>>(new Set());
  const [categoriaId, setCategoriaId] = useState<number | ''>('');
  const [registro, setRegistro] = useState('');
  const [subiendo, setSubiendo] = useState<TipoDocumento | null>(null);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    supabase.from('categorias').select('*').order('orden').then(({ data }) => setCategorias((data as Categoria[]) ?? []));
    supabase.from('documentos_verificacion').select('tipo').then(({ data }) =>
      setSubidos(new Set((data ?? []).map((d) => d.tipo as TipoDocumento))));
  }, []);

  useEffect(() => {
    if (especialista) {
      setCategoriaId(especialista.categoria_id ?? '');
      setRegistro(especialista.registro_sis ?? '');
    }
  }, [especialista]);

  if (!perfil || !especialista) return <Cargando />;
  const estado = especialista.estado_verificacion;
  const editable = estado === 'sin_documentos' || estado === 'rechazado';

  async function subir(tipo: TipoDocumento, archivo: File | undefined) {
    if (!archivo) return;
    if (archivo.size > 10 * 1024 * 1024) return setError('El archivo supera 10 MB.');
    setError('');
    setSubiendo(tipo);
    const ext = (archivo.name.split('.').pop() || 'jpg').toLowerCase();
    const ruta = `${perfil!.id}/${tipo}.${ext}`;
    const { error: e1 } = await supabase.storage.from('verificaciones').upload(ruta, archivo, { upsert: true, contentType: archivo.type });
    if (e1) { setSubiendo(null); return setError(mensajeError(e1)); }
    const { error: e2 } = await supabase.from('documentos_verificacion')
      .upsert({ especialista_id: perfil!.id, tipo, ruta, subido_en: new Date().toISOString() }, { onConflict: 'especialista_id,tipo' });
    setSubiendo(null);
    if (e2) return setError(mensajeError(e2));
    setSubidos((s) => new Set(s).add(tipo));
  }

  async function enviar() {
    setError('');
    if (!categoriaId) return setError('Seleccione su especialidad.');
    setEnviando(true);
    const { error } = await supabase.rpc('enviar_a_revision', { p_categoria_id: Number(categoriaId), p_registro_sis: registro });
    setEnviando(false);
    if (error) return setError(mensajeError(error));
    await recargar();
  }

  return (
    <>
    <div className="pantalla" style={{ paddingTop: 60 }}>
      <div className="fila entre" style={{ alignItems: 'flex-start', gap: 8 }}>
        <h1 className="titulo-xl">Verificación profesional</h1>
        <BotonCerrarSesion compacto />
      </div>
      <p className="subtitulo" style={{ marginBottom: 18 }}>Hola {perfil.nombres}. Para atender pacientes debemos verificar su identidad y su título.</p>

      {estado === 'en_revision' && <Aviso tipo="info"><b>Documentos en revisión.</b> Le avisaremos cuando su cuenta sea aprobada. Puede cerrar la app.</Aviso>}
      {estado === 'rechazado' && <Aviso tipo="error"><b>Verificación rechazada:</b> {especialista.motivo_rechazo}. Corrija los documentos y vuelva a enviarlos.</Aviso>}

      <div className="columna" style={{ marginTop: 18, gap: 12 }}>
        <label className="etiqueta" htmlFor="cat">Especialidad</label>
        <select id="cat" className="campo" value={categoriaId} disabled={!editable}
          onChange={(e) => setCategoriaId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">Seleccione...</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
        <label className="etiqueta" htmlFor="sis">N° de registro en Superintendencia de Salud</label>
        <input id="sis" className="campo" value={registro} onChange={(e) => setRegistro(e.target.value)} disabled={!editable}
          placeholder="Ej: 123456" />
        <a href={URL_RNPI} target="_blank" rel="noreferrer" className="texto-azul texto-pequeno" style={{ marginLeft: 12 }}>
          Consultar mi registro de prestador
        </a>

        <div className="subida" style={{ alignItems: 'center' }}>
          <span style={{ flex: 1 }}>
            <span className="semi" style={{ fontSize: 14, display: 'block' }}>Foto de perfil</span>
            <span className="texto-pequeno texto-suave">
              {perfil.avatar_url ? 'Cargada. Los pacientes la verán al recibir su atención.' : REQUISITOS_FOTO}
            </span>
            {editable && (
              <div style={{ marginTop: 8, display: 'flex' }}>
                <SubirFoto texto={perfil.avatar_url ? 'Cambiar foto' : 'Tomar foto'} clase="boton-mini azul" />
              </div>
            )}
          </span>
          <Avatar ruta={perfil.avatar_url} tamano={64} />
        </div>

        {DOCUMENTOS.map((d) => {
          const listo = subidos.has(d.tipo);
          return (
            <label key={d.tipo} className="subida" style={{ cursor: editable ? 'pointer' : 'default' }}>
              <span>
                <span className="semi" style={{ fontSize: 14, display: 'block' }}>{d.titulo}</span>
                <span className="texto-pequeno texto-suave">{subiendo === d.tipo ? 'Subiendo...' : listo ? 'Cargado' : d.ayuda}</span>
              </span>
              {listo ? <MdCheckCircle size={30} color="var(--verde)" /> : <MdCloudUpload size={30} color="var(--azul)" />}
              {editable && (
                <input type="file" accept={d.acepta} {...(d.captura ? { capture: d.captura } : {})}
                  onChange={(e) => subir(d.tipo, e.target.files?.[0])} />
              )}
            </label>
          );
        })}

        {error && <Aviso tipo="error">{error}</Aviso>}
        {editable && (
          <div className="fila centro" style={{ marginTop: 6 }}>
            <button className="boton grande" onClick={enviar} disabled={enviando || subidos.size < 4 || !perfil.avatar_url || !!subiendo}>
              {enviando ? 'Enviando...' : 'Enviar a revisión'}
            </button>
          </div>
        )}
        <p className="texto-pequeno texto-suave centro">
          Sus documentos se guardan cifrados en un almacenamiento privado y solo los revisa el equipo de verificación.
        </p>
      </div>
    </div>
    <NavInferior />
    </>
  );
}
