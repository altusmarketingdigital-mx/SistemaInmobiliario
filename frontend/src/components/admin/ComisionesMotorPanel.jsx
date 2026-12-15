import React, { useEffect, useState } from 'react';
import api from '../../api';

export default function ComisionesMotorPanel({ activeDesarrollo, userRole, onDesarrolloUpdated }) {
  const [acuerdos, setAcuerdos] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [agentes, setAgentes] = useState([]);
  const [rates, setRates] = useState({
    agente_captador_id: '',
    porcentaje_comision_venta_default: 3,
    porcentaje_comision_captacion_default: 1,
    porcentaje_comision_red_default: 1,
  });
  const [newAcuerdo, setNewAcuerdo] = useState({
    agente_id: '',
    porcentaje_venta: '',
    porcentaje_captacion: '',
    porcentaje_red: '',
    notas: '',
  });
  const isAdmin = userRole === 'ADMIN' || userRole === 'GERENTE' || userRole === 'FINANZAS';

  const loadData = async () => {
    try {
      const devParam = activeDesarrollo ? `?desarrollo_id=${activeDesarrollo.id}` : '';
      const [lRes, aRes] = await Promise.all([
        api.get(`/admin/comisiones-motor/ledger${devParam}`),
        api.get('/admin/jerarquias/agentes'),
      ]);
      setLedger(lRes.data || []);
      setAgentes(aRes.data || []);
      if (isAdmin) {
        const acRes = await api.get(`/admin/comisiones-motor/acuerdos${devParam}`);
        setAcuerdos(acRes.data || []);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (activeDesarrollo) {
      setRates({
        agente_captador_id: activeDesarrollo.agente_captador_id || '',
        porcentaje_comision_venta_default: activeDesarrollo.porcentaje_comision_venta_default ?? 3,
        porcentaje_comision_captacion_default: activeDesarrollo.porcentaje_comision_captacion_default ?? 1,
        porcentaje_comision_red_default: activeDesarrollo.porcentaje_comision_red_default ?? 1,
      });
    }
    loadData();
  }, [activeDesarrollo?.id]);

  const handleSaveDevRates = async (e) => {
    e.preventDefault();
    if (!activeDesarrollo) return;
    try {
      await api.put(`/desarrollos/admin/${activeDesarrollo.id}`, rates);
      alert('Porcentajes base del desarrollo actualizados.');
      if (onDesarrolloUpdated) onDesarrolloUpdated();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al guardar tasas');
    }
  };

  const handleSaveAcuerdo = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/comisiones-motor/acuerdos', {
        ...newAcuerdo,
        desarrollo_id: activeDesarrollo?.id || null,
      });
      setNewAcuerdo({ agente_id: '', porcentaje_venta: '', porcentaje_captacion: '', porcentaje_red: '', notas: '' });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al guardar acuerdo');
    }
  };

  const handleStatusChange = async (id, estatus) => {
    await api.put(`/admin/comisiones-motor/ledger/${id}/estatus`, { estatus });
    loadData();
  };

  return (
    <div className="space-y-8">
      {/* TASAS BASE DEL DESARROLLO */}
      {isAdmin && activeDesarrollo && (
        <form onSubmit={handleSaveDevRates} className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-4">
          <div>
            <h3 className="text-lg font-bold text-stone-900">
              Reglas Base de Comisión — {activeDesarrollo.nombre}
            </h3>
            <p className="text-xs text-stone-500">
              Porcentajes editables en cualquier momento. El ledger histórico conserva el porcentaje vigente al momento de cada venta.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">Agente Captador</label>
              <select
                value={rates.agente_captador_id}
                onChange={(e) => setRates({ ...rates, agente_captador_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              >
                <option value="">Sin captador asignado</option>
                {agentes.map((a) => (
                  <option key={a.id} value={a.id}>{a.nombre}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">% Venta Directa</label>
              <input
                type="number"
                step="0.01"
                value={rates.porcentaje_comision_venta_default}
                onChange={(e) => setRates({ ...rates, porcentaje_comision_venta_default: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">% Captación Desarrollo</label>
              <input
                type="number"
                step="0.01"
                value={rates.porcentaje_comision_captacion_default}
                onChange={(e) => setRates({ ...rates, porcentaje_comision_captacion_default: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-stone-600 block mb-1">% Red / Reclutamiento</label>
              <input
                type="number"
                step="0.01"
                value={rates.porcentaje_comision_red_default}
                onChange={(e) => setRates({ ...rates, porcentaje_comision_red_default: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
            </div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-stone-900 hover:bg-[#b91c1c] text-white text-xs font-bold">
            Guardar Reglas del Desarrollo
          </button>
        </form>
      )}

      {/* ACUERDOS INDIVIDUALES POR AGENTE */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-4">
          <h3 className="text-lg font-bold text-stone-900">Acuerdos Individuales Negociados</h3>
          <form onSubmit={handleSaveAcuerdo} className="grid grid-cols-1 md:grid-cols-6 gap-3">
            <select
              value={newAcuerdo.agente_id}
              onChange={(e) => setNewAcuerdo({ ...newAcuerdo, agente_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
              required
            >
              <option value="">Seleccionar Asesor...</option>
              {agentes.map((a) => (
                <option key={a.id} value={a.id}>{a.nombre}</option>
              ))}
            </select>
            <input
              type="number"
              step="0.01"
              placeholder="% Venta"
              value={newAcuerdo.porcentaje_venta}
              onChange={(e) => setNewAcuerdo({ ...newAcuerdo, porcentaje_venta: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="% Captación"
              value={newAcuerdo.porcentaje_captacion}
              onChange={(e) => setNewAcuerdo({ ...newAcuerdo, porcentaje_captacion: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="number"
              step="0.01"
              placeholder="% Red"
              value={newAcuerdo.porcentaje_red}
              onChange={(e) => setNewAcuerdo({ ...newAcuerdo, porcentaje_red: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="text"
              placeholder="Notas del acuerdo"
              value={newAcuerdo.notas}
              onChange={(e) => setNewAcuerdo({ ...newAcuerdo, notas: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#b91c1c] text-white text-xs font-bold">
              + Guardar Acuerdo
            </button>
          </form>

          {acuerdos.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase">
                  <tr>
                    <th className="p-2.5">Asesor</th>
                    <th className="p-2.5">Desarrollo</th>
                    <th className="p-2.5">% Venta</th>
                    <th className="p-2.5">% Captación</th>
                    <th className="p-2.5">% Red</th>
                    <th className="p-2.5">Notas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {acuerdos.map((ac) => (
                    <tr key={ac.id}>
                      <td className="p-2.5 font-bold">{ac.agente_nombre}</td>
                      <td className="p-2.5">{ac.desarrollo_nombre || 'Global'}</td>
                      <td className="p-2.5">{ac.porcentaje_venta ?? '—'}%</td>
                      <td className="p-2.5">{ac.porcentaje_captacion ?? '—'}%</td>
                      <td className="p-2.5">{ac.porcentaje_red ?? '—'}%</td>
                      <td className="p-2.5 text-stone-500">{ac.notas}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* LEDGER DE COMISIONES */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-4">
        <h3 className="text-lg font-bold text-stone-900">
          {userRole === 'ASESOR' ? 'Mis Comisiones (Histórico Inmutable)' : 'Ledger de Comisiones en Cascada'}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
              <tr>
                <th className="p-3">Asesor</th>
                <th className="p-3">Tipo</th>
                <th className="p-3">Desarrollo / Lote</th>
                <th className="p-3">% Aplicado</th>
                <th className="p-3">Monto Comisión</th>
                <th className="p-3">Estatus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-6 text-center text-stone-400 text-xs">
                    Aún no hay movimientos registrados en el ledger de comisiones.
                  </td>
                </tr>
              ) : (
                ledger.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold">{c.agente_nombre}</td>
                    <td className="p-3 text-xs font-semibold">{c.tipo_comision}</td>
                    <td className="p-3 text-xs">{c.desarrollo_nombre} {c.lote_codigo ? `· ${c.lote_codigo}` : ''}</td>
                    <td className="p-3 font-bold">{c.porcentaje_aplicado}%</td>
                    <td className="p-3 font-bold text-emerald-700">${Number(c.monto_comision).toLocaleString('es-MX')}</td>
                    <td className="p-3">
                      {isAdmin ? (
                        <select
                          value={c.estatus}
                          onChange={(e) => handleStatusChange(c.id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-stone-200 text-xs font-bold"
                        >
                          <option value="PENDIENTE">PENDIENTE</option>
                          <option value="AUTORIZADA">AUTORIZADA</option>
                          <option value="PAGADA">PAGADA</option>
                          <option value="CANCELADA">CANCELADA</option>
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-stone-100 text-xs font-bold">{c.estatus}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
