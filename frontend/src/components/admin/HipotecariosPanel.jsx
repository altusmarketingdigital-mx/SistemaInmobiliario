import React, { useEffect, useState } from 'react';
import { Landmark, MessageCircle, Settings2, FileCheck2, Plus, UserCheck, X } from 'lucide-react';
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
  const [invForm, setInvForm] = useState({ inversionista_id: '', inversionista_nombre: '', tipo_credito: 'INVERSIONISTA' });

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
      setSolicitudes(sRes.data || []);
      setTasaDefault(cfgRes.data?.tasa_estimada_anual || 10.5);
      setInversionistas(invRes.data || []);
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
        <table className="w-full text-left text-xs min-w-[980px]">
          <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="p-4">Folio / Solicitante</th>
              <th className="p-4">Tipo Crédito</th>
              <th className="p-4">Inversionista / Fondeador</th>
              <th className="p-4">Monto Solicitado</th>
              <th className="p-4">Mensualidad Est.</th>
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
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">${Number(s.monto_solicitado).toLocaleString('es-MX')}</div>
                      <div className="text-slate-500">Valor: ${Number(s.valor_propiedad).toLocaleString('es-MX')}</div>
                    </td>
                    <td className="p-4 font-bold text-[#059669]">
                      ${Number(s.mensualidad_estimada).toLocaleString('es-MX')}/mes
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
                            `Hola ${s.nombre_solicitante}, te contactamos de Invertickets SAPI respecto a tu solicitud de crédito (${s.folio_credito}).`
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
