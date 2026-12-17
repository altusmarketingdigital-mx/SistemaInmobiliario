import React, { useEffect, useState } from 'react';
import { Landmark, MessageCircle, Settings2, FileCheck2 } from 'lucide-react';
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
  const [tasaDefault, setTasaDefault] = useState(10.5);
  const [loading, setLoading] = useState(true);
  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [selectedSol, setSelectedSol] = useState(null);
  const [notas, setNotas] = useState('');

  const isAdmin = userRole === 'ADMIN';

  const loadData = async () => {
    setLoading(true);
    try {
      const [sRes, cfgRes] = await Promise.all([
        api.get('/admin/hipotecarios'),
        api.get('/hipotecarios/config'),
      ]);
      setSolicitudes(sRes.data || []);
      setTasaDefault(cfgRes.data?.tasa_estimada_anual || 10.5);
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
            <h2 className="text-lg font-bold">CRM de Préstamos Hipotecarios</h2>
            <p className="text-xs text-slate-300">
              Seguimiento de precalificaciones Bancarias, Infonavit, Fovissste y Cofinavit · Tasa base: <strong>{tasaDefault}% anual</strong>
            </p>
          </div>
        </div>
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
        <table className="w-full text-left text-xs min-w-[900px]">
          <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              <th className="p-4">Folio / Solicitante</th>
              <th className="p-4">Tipo Crédito</th>
              <th className="p-4">Monto Solicitado</th>
              <th className="p-4">Mensualidad Est.</th>
              <th className="p-4">Estatus Trámite</th>
              <th className="p-4">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {loading ? (
              <tr>
                <td colSpan="6" className="p-8 text-center text-slate-400">Cargando solicitudes...</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-8 text-center text-slate-400">No hay solicitudes en esta etapa.</td>
              </tr>
            ) : (
              filtered.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="p-4">
                    <div className="font-mono font-bold text-amber-700">{s.folio_credito}</div>
                    <div className="font-bold text-sm text-[#0F172A]">{s.nombre_solicitante}</div>
                    <div className="text-slate-500">{s.telefono_whatsapp} · {s.correo}</div>
                  </td>
                  <td className="p-4">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 font-bold text-[#0F172A]">{s.tipo_credito}</span>
                    <div className="text-slate-500 mt-1">{s.plazo_anos} años · {s.tasa_estimada_anual}%</div>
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
                          `Hola ${s.nombre_solicitante}, te contactamos de Invertickets SAPI respecto a tu solicitud de crédito hipotecario (${s.folio_credito}).`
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
              ))
            )}
          </tbody>
        </table>
      </div>

      {selectedSol && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Notas Broker — {selectedSol.folio_credito}</h3>
            <form onSubmit={handleSaveNotas} className="space-y-3">
              <textarea
                rows="4"
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Avance con el banco, documentos pendientes (INE, Buró, Comprobantes)..."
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
