import React, { useEffect, useState } from 'react';
import api from '../../api';

export default function AportantesPanel({ activeDesarrollo, userRole }) {
  const [acuerdos, setAcuerdos] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [portalData, setPortalData] = useState([]);
  const [previewOwner, setPreviewOwner] = useState(userRole === 'PROPIETARIO_APORTANTE');
  const [form, setForm] = useState({
    propietario_usuario_id: '',
    porcentaje_participacion: 30,
    base_calculo: 'VENTA_CONTRATADA',
    etapas_asignadas: '',
    frecuencia_liquidacion: 'MENSUAL',
    notas_acuerdo: '',
  });
  const isOwnerOnly = userRole === 'PROPIETARIO_APORTANTE';

  const loadData = async () => {
    try {
      if (isOwnerOnly || previewOwner) {
        const pRes = await api.get('/admin/aportantes/mi-portal');
        setPortalData(pRes.data || []);
      }
      if (!isOwnerOnly) {
        const devParam = activeDesarrollo ? `?desarrollo_id=${activeDesarrollo.id}` : '';
        const [aRes, uRes] = await Promise.all([
          api.get(`/admin/aportantes${devParam}`),
          api.get('/admin/aportantes/usuarios'),
        ]);
        setAcuerdos(aRes.data || []);
        setUsuarios(uRes.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeDesarrollo?.id, previewOwner]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!activeDesarrollo) return;
    try {
      await api.post('/admin/aportantes', {
        ...form,
        desarrollo_id: activeDesarrollo.id,
        etapas_asignadas: form.etapas_asignadas
          ? form.etapas_asignadas.split(',').map((s) => s.trim()).filter(Boolean)
          : null,
      });
      setForm({
        propietario_usuario_id: '',
        porcentaje_participacion: 30,
        base_calculo: 'VENTA_CONTRATADA',
        etapas_asignadas: '',
        frecuencia_liquidacion: 'MENSUAL',
        notas_acuerdo: '',
      });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar aportación');
    }
  };

  return (
    <div className="space-y-6">
      {!isOwnerOnly && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setPreviewOwner(!previewOwner)}
            className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-[#b91c1c]"
          >
            {previewOwner ? 'Volver a Gestión de Acuerdos' : 'Vista Portal Propietario'}
          </button>
        </div>
      )}

      {(isOwnerOnly || previewOwner) ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl font-bold text-stone-900">Portal Auditado de Propietario Aportante</h3>
              <p className="text-xs text-stone-500">
                Estado de cuenta en tiempo real (información de comisiones internas protegida).
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-white border border-stone-200 text-xs font-bold hover:bg-stone-50"
            >
              Descargar / Imprimir Estado de Cuenta PDF
            </button>
          </div>

          {portalData.length === 0 ? (
            <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-stone-500 text-sm">
              No hay acuerdos de aportación vinculados a esta cuenta.
            </div>
          ) : (
            portalData.map(({ acuerdo, resumen, lotes_detalle }) => (
              <div key={acuerdo.id} className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap justify-between items-center gap-3 border-b border-stone-100 pb-4">
                  <div>
                    <h4 className="text-lg font-bold text-stone-900">{acuerdo.desarrollo_nombre}</h4>
                    <p className="text-xs text-stone-500">
                      Participación: <strong>{acuerdo.porcentaje_participacion}%</strong> · Base:{' '}
                      <strong>{acuerdo.base_calculo}</strong> · Liquidación: {acuerdo.frecuencia_liquidacion}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                    Avance Comercial: {resumen.avance_comercial_pct}%
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 tabular-nums">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                    <span className="text-[11px] font-bold text-slate-400 uppercase block">Inventario</span>
                    <span className="text-lg font-bold text-[#0F172A]">
                      {resumen.vendidos + resumen.apartados} / {resumen.total_lotes} lotes
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#0F172A] text-white border border-slate-800">
                    <span className="text-[11px] font-bold text-amber-400 uppercase block">Participación a Recibir</span>
                    <span className="text-lg font-bold text-white">
                      ${Number(resumen.monto_devengado).toLocaleString('es-MX')}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#ECFDF5] border border-emerald-200">
                    <span className="text-[11px] font-bold text-[#059669] uppercase block">Liquidado</span>
                    <span className="text-lg font-bold text-[#059669]">
                      ${Number(resumen.monto_liquidado).toLocaleString('es-MX')}
                    </span>
                  </div>
                  <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-200">
                    <span className="text-[11px] font-bold text-[#D97706] uppercase block">Saldo Pendiente</span>
                    <span className="text-lg font-bold text-[#D97706]">
                      ${Number(resumen.saldo_pendiente).toLocaleString('es-MX')}
                    </span>
                  </div>
                </div>

                {lotes_detalle.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase">
                        <tr>
                          <th className="p-2.5">Lote</th>
                          <th className="p-2.5">Etapa</th>
                          <th className="p-2.5">Superficie</th>
                          <th className="p-2.5">Valor Operación</th>
                          <th className="p-2.5">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {lotes_detalle.map((l) => (
                          <tr key={l.id}>
                            <td className="p-2.5 font-bold">{l.codigo}</td>
                            <td className="p-2.5">{l.etapa || l.manzana}</td>
                            <td className="p-2.5">{l.superficie_m2} m²</td>
                            <td className="p-2.5">${(Number(l.superficie_m2) * Number(l.precio_m2)).toLocaleString('es-MX')}</td>
                            <td className="p-2.5 font-bold">{l.estado}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
          <div>
            <h3 className="text-lg font-bold text-stone-900">
              Acuerdos de Aportación — {activeDesarrollo?.nombre || 'Todos'}
            </h3>
            <p className="text-xs text-stone-500">
              Vincula propietarios aportantes validando que la suma de participación del desarrollo no supere el 100%.
            </p>
          </div>

          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
            <select
              value={form.propietario_usuario_id}
              onChange={(e) => setForm({ ...form, propietario_usuario_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
              required
            >
              <option value="">Seleccionar Propietario...</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>{u.nombre} ({u.email})</option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="% Participación (ej. 35)"
              value={form.porcentaje_participacion}
              onChange={(e) => setForm({ ...form, porcentaje_participacion: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
              required
            />
            <select
              value={form.base_calculo}
              onChange={(e) => setForm({ ...form, base_calculo: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            >
              <option value="VENTA_CONTRATADA">Sobre Venta Total Contratada</option>
              <option value="FLUJO_COBRADO">Sobre Flujo Efectivamente Cobrado</option>
            </select>
            <input
              type="text"
              placeholder="Etapas asignadas (ej. Etapa 1, Etapa 2)"
              value={form.etapas_asignadas}
              onChange={(e) => setForm({ ...form, etapas_asignadas: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            />
            <input
              type="text"
              placeholder="Notas del acuerdo"
              value={form.notas_acuerdo}
              onChange={(e) => setForm({ ...form, notas_acuerdo: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#b91c1c] text-white text-xs font-bold">
              + Vincular Aportante
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
                <tr>
                  <th className="p-3">Propietario</th>
                  <th className="p-3">Desarrollo</th>
                  <th className="p-3">%</th>
                  <th className="p-3">Base Cálculo</th>
                  <th className="p-3">Notas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {acuerdos.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3 font-bold">{a.propietario_nombre}</td>
                    <td className="p-3">{a.desarrollo_nombre}</td>
                    <td className="p-3 font-bold text-[#b91c1c]">{a.porcentaje_participacion}%</td>
                    <td className="p-3 text-xs">{a.base_calculo}</td>
                    <td className="p-3 text-xs text-stone-500">{a.notas_acuerdo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
