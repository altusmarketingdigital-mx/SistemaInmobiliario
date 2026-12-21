import React, { useEffect, useState } from 'react';
import {
  Landmark,
  MessageCircle,
  Settings2,
  FileCheck2,
  Plus,
  UserCheck,
  FolderOpen,
  Upload,
  ExternalLink,
  Trash2,
  X,
} from 'lucide-react';
import api from '../../api';
import { buildWhatsAppUrl } from '../../utils/referral';

const ESTATUS_LIST = [
  'NUEVA_SOLICITUD',
  'PRECALIFICANDO',
  'EN_BANCO_BROKER',
  'APROBADO',
  'RECHAZADO',
  'ESCRITURADO',
];

const DOC_CATEGORIES = [
  { value: 'ESCRITURAS', label: 'Escrituras' },
  { value: 'LIBERTAD_GRAVAMEN', label: 'Libertad de Gravamen' },
  { value: 'PREDIAL', label: 'Predial' },
  { value: 'RECIBO_AGUA', label: 'Recibo del Agua' },
  { value: 'AVALUO', label: 'Avalúo' },
  { value: 'OTRO_DOCUMENTO', label: 'Otro Documento' },
];

export default function HipotecariosPanel({ userRole }) {
  const [solicitudes, setSolicitudes] = useState([]);
  const [inversionistas, setInversionistas] = useState([]);
  const [tasaDefault, setTasaDefault] = useState(10.5);
  const [loading, setLoading] = useState(true);
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [selectedSol, setSelectedSol] = useState(null);
  const [notas, setNotas] = useState('');

  const [showNuevaModal, setShowNuevaModal] = useState(false);
  const [showInversionistaModal, setShowInversionistaModal] = useState(null);
  const [showDocsModal, setShowDocsModal] = useState(null);
  const [invForm, setInvForm] = useState({ inversionista_id: '', inversionista_nombre: '', tipo_credito: 'INVERSIONISTA' });

  const [propEditForm, setPropEditForm] = useState({
    propiedad_descripcion: '',
    propiedad_direccion_completa: '',
    avaluo_monto: '',
    avaluo_fecha: '',
  });
  const [docUpload, setDocUpload] = useState({
    categoria: 'ESCRITURAS',
    titulo: '',
    archivo_url: '',
    mime_type: '',
  });

  const [nuevaSol, setNuevaSol] = useState({
    nombre_solicitante: '',
    telefono_whatsapp: '',
    correo: '',
    tipo_credito: 'INVERSIONISTA',
    valor_propiedad: '',
    enganche_disponible: '0',
    plazo_anos: 15,
    tasa_estimada_anual: 12,
    ingreso_mensual_comprobable: '',
    inversionista_id: '',
    inversionista_nombre: '',
    propiedad_descripcion: '',
    propiedad_direccion_completa: '',
    avaluo_monto: '',
    avaluo_fecha: '',
  });

  const isAdmin = userRole === 'ADMIN';

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, cfgRes, invRes] = await Promise.all([
        api.get('/admin/hipotecarios'),
        api.get('/hipotecarios/config'),
        api.get('/admin/inversionistas').catch(() => ({ data: [] })),
      ]);
      const list = sRes.data || [];
      setSolicitudes(list);
      setTasaDefault(cfgRes.data?.tasa_estimada_anual || 10.5);
      setInversionistas(invRes.data || []);
      if (showDocsModal) {
        const refreshed = list.find((x) => x.id === showDocsModal.id);
        if (refreshed) setShowDocsModal(refreshed);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUpdateEstatus = async (id, estatus_tramite) => {
    try {
      await api.put(`/admin/hipotecarios/${id}`, { estatus_tramite });
      loadData();
    } catch (e) {
      alert('Error al actualizar estatus');
    }
  };

  const handleSaveNotas = async (e) => {
    e.preventDefault();
    if (!selectedSol) return;
    try {
      await api.put(`/admin/hipotecarios/${selectedSol.id}`, { notas_broker: notas });
      setSelectedSol(null);
      loadData();
    } catch (e) {
      alert('Error al guardar notas');
    }
  };

  const handleAsignarInversionista = async (e) => {
    e.preventDefault();
    if (!showInversionistaModal) return;
    try {
      await api.put(`/admin/hipotecarios/${showInversionistaModal.id}`, {
        tipo_credito: invForm.tipo_credito,
        inversionista_id: invForm.inversionista_id || '',
        inversionista_nombre: invForm.inversionista_nombre || null,
      });
      setShowInversionistaModal(null);
      loadData();
    } catch (err) {
      alert('Error al asignar inversionista');
    }
  };

  const handleCrearSolicitud = async (e) => {
    e.preventDefault();
    try {
      await api.post('/hipotecarios/solicitudes', {
        ...nuevaSol,
        valor_propiedad: Number(nuevaSol.valor_propiedad || 0),
        enganche_disponible: Number(nuevaSol.enganche_disponible || 0),
        plazo_anos: Number(nuevaSol.plazo_anos || 15),
        tasa_estimada_anual: Number(nuevaSol.tasa_estimada_anual || tasaDefault),
        ingreso_mensual_comprobable: Number(nuevaSol.ingreso_mensual_comprobable || 0),
        inversionista_id: nuevaSol.inversionista_id || null,
        inversionista_nombre: nuevaSol.inversionista_nombre || null,
        avaluo_monto: nuevaSol.avaluo_monto ? Number(nuevaSol.avaluo_monto) : null,
        avaluo_fecha: nuevaSol.avaluo_fecha || null,
      });
      setShowNuevaModal(false);
      setNuevaSol({
        nombre_solicitante: '',
        telefono_whatsapp: '',
        correo: '',
        tipo_credito: 'INVERSIONISTA',
        valor_propiedad: '',
        enganche_disponible: '0',
        plazo_anos: 15,
        tasa_estimada_anual: 12,
        ingreso_mensual_comprobable: '',
        inversionista_id: '',
        inversionista_nombre: '',
        propiedad_descripcion: '',
        propiedad_direccion_completa: '',
        avaluo_monto: '',
        avaluo_fecha: '',
      });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar solicitud');
    }
  };

  const handleUpdateTasa = async () => {
    const nueva = prompt('Tasa de interés anual estimada (%) para el simulador:', tasaDefault);
    if (!nueva) return;
    try {
      await api.put('/admin/hipotecarios/config/tasa', { tasa_estimada_anual: Number(nueva) });
      setTasaDefault(Number(nueva));
    } catch (e) {
      alert('Error al actualizar tasa');
    }
  };

  const openDocsModal = (s) => {
    setShowDocsModal(s);
    setPropEditForm({
      propiedad_descripcion: s.propiedad_descripcion || '',
      propiedad_direccion_completa: s.propiedad_direccion_completa || '',
      avaluo_monto: s.avaluo_monto || '',
      avaluo_fecha: s.avaluo_fecha ? String(s.avaluo_fecha).slice(0, 10) : '',
    });
    setDocUpload({ categoria: 'ESCRITURAS', titulo: '', archivo_url: '', mime_type: '' });
  };

  const handleSavePropiedadAvaluo = async (e) => {
    e.preventDefault();
    if (!showDocsModal) return;
    try {
      await api.put(`/admin/hipotecarios/${showDocsModal.id}`, propEditForm);
      await loadData();
      alert('Datos de la propiedad y avalúo actualizados.');
    } catch (err) {
      alert('Error al guardar datos de propiedad');
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      alert('El archivo excede 6 MB. Puedes pegar un enlace de Google Drive / Storage.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setDocUpload((prev) => ({
        ...prev,
        titulo: prev.titulo || file.name,
        archivo_url: String(reader.result || ''),
        mime_type: file.type,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubirDocumento = async (e) => {
    e.preventDefault();
    if (!showDocsModal || !docUpload.archivo_url) {
      alert('Selecciona un archivo o pega una URL.');
      return;
    }
    try {
      const res = await api.post(`/admin/hipotecarios/${showDocsModal.id}/documentos`, docUpload);
      setShowDocsModal(res.data);
      setDocUpload({ categoria: 'ESCRITURAS', titulo: '', archivo_url: '', mime_type: '' });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al subir documento');
    }
  };

  const handleEliminarDocumento = async (docId) => {
    if (!showDocsModal) return;
    try {
      const res = await api.delete(`/admin/hipotecarios/${showDocsModal.id}/documentos/${docId}`);
      setShowDocsModal(res.data);
      loadData();
    } catch (err) {
      alert('Error al eliminar documento');
    }
  };

  const filtered =
    filtroEstatus === 'TODOS' ? solicitudes : solicitudes.filter((s) => s.estatus_tramite === filtroEstatus);

  return (
    <div className="space-y-6">
      <div className="bg-[#0F172A] text-white rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
            <Landmark className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h2 className="text-lg font-bold">CRM de Préstamos Hipotecarios e Inversionistas</h2>
            <p className="text-xs text-slate-300">
              Bancario, Infonavit, Fovissste, Cofinavit e <strong>Inversionistas Privados (Personas Físicas)</strong> · Tasa base: <strong>{tasaDefault}% anual</strong>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowNuevaModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-600 text-white text-xs font-bold"
          >
            <Plus className="w-4 h-4" /> Nuevo Préstamo / Solicitud
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={handleUpdateTasa}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0F172A] text-xs font-bold"
            >
              <Settings2 className="w-4 h-4" /> Configurar Tasa ({tasaDefault}%)
            </button>
          )}
        </div>
      </div>

      {/* Filtros de etapa */}
      <div className="flex flex-wrap gap-2">
        {['TODOS', ...ESTATUS_LIST].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFiltroEstatus(st)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
              filtroEstatus === st
                ? 'bg-[#0F172A] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:text-[#0F172A]'
            }`}
          >
            {st.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-left text-xs min-w-[1040px]">
          <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="p-4">Folio / Solicitante</th>
              <th className="p-4">Tipo Crédito</th>
              <th className="p-4">Inversionista / Fondeador</th>
              <th className="p-4">Propiedad &amp; Avalúo</th>
              <th className="p-4">Monto &amp; Mensualidad</th>
              <th className="p-4">Estatus Trámite</th>
              <th className="p-4">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {loading ? (
              <tr>
                <td colSpan="7" className="p-8 text-center text-slate-400">Cargando solicitudes...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="7" className="p-8 text-center text-slate-400">No hay solicitudes en esta etapa.</td>
              </tr>
            ) : (
              filtered.map((s) => {
                const invDisplay = s.inversionista_registrado_nombre || s.inversionista_nombre;
                const docsCount = Array.isArray(s.documentos_expediente) ? s.documentos_expediente.length : 0;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-mono font-bold text-amber-700">{s.folio_credito}</div>
                      <div className="font-bold text-sm text-[#0F172A]">{s.nombre_solicitante}</div>
                      <div className="text-slate-500">{s.telefono_whatsapp} · {s.correo}</div>
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full font-bold text-[10px] uppercase ${
                          s.tipo_credito === 'INVERSIONISTA'
                            ? 'bg-amber-100 text-amber-900 border border-amber-300'
                            : 'bg-slate-100 text-[#0F172A]'
                        }`}
                      >
                        {s.tipo_credito === 'INVERSIONISTA' ? 'Inversionista Privado' : s.tipo_credito}
                      </span>
                      <div className="text-slate-500 mt-1">{s.plazo_anos} años · {s.tasa_estimada_anual}%</div>
                    </td>
                    <td className="p-4">
                      {invDisplay ? (
                        <div className="space-y-1">
                          <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                            <UserCheck className="w-3.5 h-3.5 text-[#059669]" /> {invDisplay}
                          </span>
                          <div className="text-[11px] text-slate-500">Persona Física / Fondeador</div>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Institución / Sin asignar</span>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowInversionistaModal(s);
                          setInvForm({
                            inversionista_id: s.inversionista_id || '',
                            inversionista_nombre: s.inversionista_nombre || '',
                            tipo_credito: s.tipo_credito || 'INVERSIONISTA',
                          });
                        }}
                        className="block mt-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 underline"
                      >
                        {invDisplay ? 'Cambiar Inversionista' : '+ Asignar Inversionista'}
                      </button>
                    </td>
                    <td className="p-4 max-w-[220px]">
                      <div className="font-semibold text-[#0F172A] truncate">
                        {s.propiedad_descripcion || s.propiedad_titulo || 'Inmueble en garantía'}
                      </div>
                      {s.propiedad_direccion_completa && (
                        <div className="text-[11px] text-slate-500 truncate">{s.propiedad_direccion_completa}</div>
                      )}
                      {s.avaluo_monto && (
                        <div className="text-[11px] font-bold text-amber-700 mt-0.5">
                          Avalúo: ${Number(s.avaluo_monto).toLocaleString('es-MX')}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">${Number(s.monto_solicitado).toLocaleString('es-MX')}</div>
                      <div className="font-bold text-[#059669]">${Number(s.mensualidad_estimada).toLocaleString('es-MX')}/mes</div>
                    </td>
                    <td className="p-4">
                      <select
                        value={s.estatus_tramite}
                        onChange={(e) => handleUpdateEstatus(s.id, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs bg-white"
                      >
                        {ESTATUS_LIST.map((st) => (
                          <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => openDocsModal(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-amber-600 text-white font-bold"
                        >
                          <FolderOpen className="w-3.5 h-3.5 text-amber-400" /> Propiedad &amp; Docs ({docsCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSol(s);
                            setNotas(s.notas_broker || '');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" /> Notas
                        </button>
                        <a
                          href={buildWhatsAppUrl(
                            s.telefono_whatsapp,
                            `Hola ${s.nombre_solicitante}, te contactamos de EKOALIANZA / Invertickets SAPI respecto a tu solicitud de crédito (${s.folio_credito}).`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL PROPIEDAD, DIRECCIÓN, AVALÚO Y DOCUMENTOS */}
      {showDocsModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden">
            <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400 block">
                  Expediente de Propiedad en Garantía · {showDocsModal.folio_credito}
                </span>
                <h3 className="font-bold text-base">{showDocsModal.nombre_solicitante}</h3>
              </div>
              <button type="button" onClick={() => setShowDocsModal(null)} className="p-2 rounded-xl text-slate-300 hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 text-xs">
              {/* Datos de la Propiedad y Avalúo */}
              <form onSubmit={handleSavePropiedadAvaluo} className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                <div className="font-bold text-[#0F172A] uppercase tracking-wider">Datos de la Propiedad y Avalúo</div>
                <input
                  type="text"
                  placeholder="Descripción de la propiedad (ej. Casa 2 niveles, 240 m², 3 recámaras)"
                  value={propEditForm.propiedad_descripcion}
                  onChange={(e) => setPropEditForm({ ...propEditForm, propiedad_descripcion: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                />
                <input
                  type="text"
                  placeholder="Dirección completa de la propiedad (Calle, No., Colonia, Municipio, Estado, CP)"
                  value={propEditForm.propiedad_direccion_completa}
                  onChange={(e) => setPropEditForm({ ...propEditForm, propiedad_direccion_completa: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    placeholder="Monto del Avalúo ($ MXN)"
                    value={propEditForm.avaluo_monto}
                    onChange={(e) => setPropEditForm({ ...propEditForm, avaluo_monto: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  />
                  <input
                    type="date"
                    value={propEditForm.avaluo_fecha}
                    onChange={(e) => setPropEditForm({ ...propEditForm, avaluo_fecha: e.target.value })}
                    className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#0F172A] text-white font-bold">
                    Guardar Datos de Propiedad
                  </button>
                </div>
              </form>

              {/* Subir documentos de la propiedad */}
              <form onSubmit={handleSubirDocumento} className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="font-bold text-amber-900 uppercase tracking-wider">
                  Subir Documentos de la Propiedad (Escrituras, Libertad de Gravamen, Predial, Agua)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={docUpload.categoria}
                    onChange={(e) => setDocUpload({ ...docUpload, categoria: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-amber-200 bg-white font-bold"
                  >
                    {DOC_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Título (ej. Escritura 4521, Recibo Agua Oct)"
                    value={docUpload.titulo}
                    onChange={(e) => setDocUpload({ ...docUpload, titulo: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-amber-200 bg-white"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-amber-400 bg-white cursor-pointer font-semibold text-[#0F172A]">
                    <Upload className="w-4 h-4 text-amber-600" />
                    <span>{docUpload.archivo_url.startsWith('data:') ? 'Archivo listo para subir' : 'Subir PDF o Imagen'}</span>
                    <input type="file" accept=".pdf,image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                  <input
                    type="url"
                    placeholder="O pega URL del documento"
                    value={docUpload.archivo_url.startsWith('data:') ? '' : docUpload.archivo_url}
                    onChange={(e) => setDocUpload({ ...docUpload, archivo_url: e.target.value })}
                    className="px-3 py-2.5 rounded-xl border border-amber-200 bg-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] text-white font-bold">
                    <Upload className="w-3.5 h-3.5" /> Adjuntar Documento
                  </button>
                </div>
              </form>

              {/* Listado de documentos */}
              <div className="space-y-2">
                <div className="font-bold text-[#0F172A] uppercase tracking-wider">Documentos Adjuntos</div>
                {!Array.isArray(showDocsModal.documentos_expediente) || showDocsModal.documentos_expediente.length === 0 ? (
                  <p className="text-slate-400 py-3">Aún no hay documentos adjuntos en esta solicitud.</p>
                ) : (
                  showDocsModal.documentos_expediente.map((d) => (
                    <div key={d.id} className="p-3 rounded-xl border border-slate-200 flex items-center justify-between gap-3">
                      <div>
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px] mr-2">
                          {(d.categoria || '').replace(/_/g, ' ')}
                        </span>
                        <strong className="text-[#0F172A]">{d.titulo}</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <a
                          href={d.archivo_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={d.archivo_url?.startsWith('data:') ? d.titulo : undefined}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-white font-bold"
                        >
                          <ExternalLink className="w-3 h-3" /> Ver
                        </a>
                        <button
                          type="button"
                          onClick={() => handleEliminarDocumento(d.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ASIGNAR INVERSIONISTA (PERSONA FÍSICA) */}
      {showInversionistaModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">
                Asignar Inversionista — {showInversionistaModal.folio_credito}
              </h3>
              <button type="button" onClick={() => setShowInversionistaModal(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAsignarInversionista} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Tipo de Fondeo / Crédito</label>
                <select
                  value={invForm.tipo_credito}
                  onChange={(e) => setInvForm({ ...invForm, tipo_credito: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold"
                >
                  <option value="INVERSIONISTA">Inversionista Privado (Persona Física)</option>
                  <option value="BANCARIO">Bancario</option>
                  <option value="INFONAVIT">Infonavit</option>
                  <option value="FOVISSSTE">Fovissste</option>
                  <option value="COFINAVIT">Cofinavit</option>
                  <option value="APOYO_INFONAVIT">Apoyo Infonavit</option>
                  <option value="CRÉDITO_INTERNO">Crédito Interno</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  Seleccionar Inversionista Registrado
                </label>
                <select
                  value={invForm.inversionista_id}
                  onChange={(e) => setInvForm({ ...invForm, inversionista_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value="">-- Ninguno / Capturar nombre manual --</option>
                  {inversionistas.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.nombre} {inv.telefono ? `(${inv.telefono})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-500 mb-1">
                  O Nombre de Persona Física (Prestamista)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Arq. Jorge Hernández (Persona Física)"
                  value={invForm.inversionista_nombre}
                  onChange={(e) => setInvForm({ ...invForm, inversionista_nombre: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInversionistaModal(null)}
                  className="px-4 py-2 text-slate-600 font-semibold"
                >
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Guardar Fondeador
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVO PRÉSTAMO / SOLICITUD */}
      {showNuevaModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">Registrar Préstamo / Solicitud</h3>
              <button type="button" onClick={() => setShowNuevaModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCrearSolicitud} className="space-y-3 text-sm">
              <input
                type="text"
                required
                placeholder="Nombre del solicitante / acreditado *"
                value={nuevaSol.nombre_solicitante}
                onChange={(e) => setNuevaSol({ ...nuevaSol, nombre_solicitante: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="WhatsApp *"
                  value={nuevaSol.telefono_whatsapp}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, telefono_whatsapp: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="email"
                  required
                  placeholder="Correo electrónico *"
                  value={nuevaSol.correo}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, correo: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={nuevaSol.tipo_credito}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, tipo_credito: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold"
                >
                  <option value="INVERSIONISTA">Inversionista Privado (Persona Física)</option>
                  <option value="BANCARIO">Bancario</option>
                  <option value="INFONAVIT">Infonavit</option>
                  <option value="FOVISSSTE">Fovissste</option>
                  <option value="COFINAVIT">Cofinavit</option>
                  <option value="CRÉDITO_INTERNO">Crédito Interno</option>
                </select>
                <select
                  value={nuevaSol.plazo_anos}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, plazo_anos: Number(e.target.value) })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value={5}>5 años</option>
                  <option value={10}>10 años</option>
                  <option value={15}>15 años</option>
                  <option value={20}>20 años</option>
                </select>
              </div>

              {nuevaSol.tipo_credito === 'INVERSIONISTA' && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                  <span className="text-[11px] font-bold uppercase text-amber-800 block">
                    Datos del Inversionista (Persona Física)
                  </span>
                  <select
                    value={nuevaSol.inversionista_id}
                    onChange={(e) => setNuevaSol({ ...nuevaSol, inversionista_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-xs"
                  >
                    <option value="">-- Seleccionar de catálogo Inversionistas --</option>
                    {inversionistas.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.nombre}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="O escribe nombre de la Persona Física que presta el dinero"
                    value={nuevaSol.inversionista_nombre}
                    onChange={(e) => setNuevaSol({ ...nuevaSol, inversionista_nombre: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white text-xs"
                  />
                </div>
              )}

              {/* Datos de la Propiedad y Avalúo */}
              <div className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                <span className="text-[11px] font-bold uppercase text-slate-600 block">
                  Datos de la Propiedad en Garantía y Avalúo
                </span>
                <input
                  type="text"
                  placeholder="Datos de la propiedad (ej. Casa habitación 2 plantas, 240 m²)"
                  value={nuevaSol.propiedad_descripcion}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, propiedad_descripcion: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <input
                  type="text"
                  placeholder="Dirección completa (Calle, No., Colonia, Municipio, Estado, CP)"
                  value={nuevaSol.propiedad_direccion_completa}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, propiedad_direccion_completa: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Monto del Avalúo ($)"
                    value={nuevaSol.avaluo_monto}
                    onChange={(e) => setNuevaSol({ ...nuevaSol, avaluo_monto: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                  <input
                    type="date"
                    title="Fecha del Avalúo"
                    value={nuevaSol.avaluo_fecha}
                    onChange={(e) => setNuevaSol({ ...nuevaSol, avaluo_fecha: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Valor propiedad $"
                  value={nuevaSol.valor_propiedad}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, valor_propiedad: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Enganche $"
                  value={nuevaSol.enganche_disponible}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, enganche_disponible: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  step="0.1"
                  placeholder="Tasa %"
                  value={nuevaSol.tasa_estimada_anual}
                  onChange={(e) => setNuevaSol({ ...nuevaSol, tasa_estimada_anual: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowNuevaModal(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#059669] text-white font-bold">
                  Guardar Préstamo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedSol && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Notas Broker — {selectedSol.folio_credito}</h3>
            <form onSubmit={handleSaveNotas} className="space-y-3">
              <textarea
                rows="4"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Avance con el banco/inversionista, documentos pendientes (INE, Buró, Comprobantes)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setSelectedSol(null)} className="px-4 py-2 text-slate-600 font-semibold text-sm">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl bg-[#0F172A] text-white font-bold text-sm">
                  Guardar Notas
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
