import React, { useEffect, useState } from 'react';
import api from '../../api';
import PagoBBVAModal from '../PagoBBVAModal';

export default function PagosCobranzaPanel({ activeDesarrollo, userRole }) {
  const [kpis, setKpis] = useState({
    total_contratado: 0,
    ingresos_mes: 0,
    ingresos_acumulado: 0,
    saldo_por_cobrar: 0,
    cartera_vencida_monto: 0,
    cartera_vencida_clientes: 0,
  });
  const [cuentas, setCuentas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [estatusFilter, setEstatusFilter] = useState('TODOS');
  const [etapaFilter, setEtapaFilter] = useState('TODAS');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modales
  const [pagoModalPlan, setPagoModalPlan] = useState(null);
  const [bbvaModalContext, setBbvaModalContext] = useState(null);
  const [pagoAmorts, setPagoAmorts] = useState([]);
  const [pagoForm, setPagoForm] = useState({
    amortizacion_id: '',
    monto_abonado: '',
    metodo_pago: 'TRANSFERENCIA',
    referencia_bancaria: '',
    fecha_pago: new Date().toISOString().slice(0, 10),
    comprobante_url: '',
    notas: '',
  });
  const [reciboPreview, setReciboPreview] = useState(null);
  const [estadoCuentaData, setEstadoCuentaData] = useState(null);
  const [showNewPlanModal, setShowNewPlanModal] = useState(false);
  const [lotesDisp, setLotesDisp] = useState([]);
  const [clientesList, setClientesList] = useState([]);
  const [agentesList, setAgentesList] = useState([]);
  const [newPlanForm, setNewPlanForm] = useState({
    lote_id: '',
    cliente_id: '',
    asesor_id: '',
    precio_lista: '',
    descuento_autorizado: 0,
    monto_apartado: 0,
    monto_enganche: '',
    numero_mensualidades: 24,
    tasa_interes_anual: 0,
    dia_corte_mensual: 15,
  });

  const canWrite = userRole === 'ADMIN' || userRole === 'FINANZAS';

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeDesarrollo) params.set('desarrollo_id', activeDesarrollo.id);
      if (estatusFilter !== 'TODOS') params.set('estatus', estatusFilter);
      if (etapaFilter !== 'TODAS') params.set('etapa', etapaFilter);
      const res = await api.get(`/admin/pagos-cobranza/dashboard?${params.toString()}`);
      setKpis(res.data.kpis || {});
      setCuentas(res.data.cuentas || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [activeDesarrollo?.id, estatusFilter, etapaFilter]);

  const openPagoModal = async (cuenta) => {
    setPagoModalPlan(cuenta);
    try {
      const res = await api.get(`/admin/pagos-cobranza/planes/${cuenta.id}`);
      const pendientes = (res.data.amortizaciones || []).filter((a) => Number(a.saldo_parcialidad) > 0);
      setPagoAmorts(pendientes);
      setPagoForm({
        amortizacion_id: pendientes[0]?.id || '',
        monto_abonado: pendientes[0]?.saldo_parcialidad || '',
        metodo_pago: 'TRANSFERENCIA',
        referencia_bancaria: '',
        fecha_pago: new Date().toISOString().slice(0, 10),
        comprobante_url: '',
        notas: '',
      });
    } catch (e) {
      console.error(e);
    }
  };

  const handleRegistrarPago = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const res = await api.post('/admin/pagos-cobranza/movimientos', {
        plan_pago_id: pagoModalPlan.id,
        ...pagoForm,
      });
      setReciboPreview({
        movimiento: res.data,
        cuenta: pagoModalPlan,
      });
      setPagoModalPlan(null);
      loadDashboard();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar pago');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEstadoCuenta = async (cuenta) => {
    try {
      const res = await api.get(`/admin/pagos-cobranza/planes/${cuenta.id}`);
      setEstadoCuentaData(res.data);
    } catch (err) {
      alert(err.response?.data?.error || 'Error al cargar estado de cuenta');
    }
  };

  const openNewPlanModal = async () => {
    setShowNewPlanModal(true);
    try {
      const devQ = activeDesarrollo ? `?desarrollo_id=${activeDesarrollo.id}` : '';
      const [lRes, cRes, aRes] = await Promise.all([
        api.get(`/admin/lotes${devQ}`),
        api.get('/admin/compradores'),
        api.get('/admin/jerarquias/agentes'),
      ]);
      setLotesDisp((lRes.data || []).filter((l) => l.estado === 'Disponible' || l.estado === 'Apartado'));
      setClientesList(cRes.data || []);
      setAgentesList(aRes.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    if (!activeDesarrollo) {
      alert('Selecciona un Desarrollo Activo en la barra superior.');
      return;
    }
    try {
      await api.post('/admin/pagos-cobranza/planes', {
        ...newPlanForm,
        desarrollo_id: activeDesarrollo.id,
      });
      setShowNewPlanModal(false);
      loadDashboard();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al crear plan de financiamiento');
    }
  };

  const buildReminderUrl = (c) => {
    const phone = String(c.cliente_telefono || '').replace(/\D/g, '') || '523312345678';
    const monto = Number(c.monto_vencido > 0 ? c.monto_vencido : c.saldo_pendiente).toLocaleString('es-MX');
    const vence = c.proximo_vencimiento ? new Date(c.proximo_vencimiento).toLocaleDateString('es-MX') : 'próximo corte';
    const msg = `Hola ${c.cliente_nombre}, te saludamos de Invertickets SAPI respecto a tu lote ${c.lote_codigo || ''} en ${c.desarrollo_nombre}. Tienes un pago programado con vencimiento ${vence} por $${monto} MXN. Datos bancarios: BBVA Cuenta 0123456789 · CLABE 012320001234567890 a nombre de Invertickets SAPI de CV.`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-6">
      {/* KPIs SUPERIORES */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Total Contratado</span>
          <p className="text-2xl font-['Outfit'] font-black text-stone-900 mt-1">
            ${Number(kpis.total_contratado || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs text-stone-500">Ventas activas</span>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Ingresos Cobrados</span>
          <p className="text-2xl font-['Outfit'] font-black text-emerald-700 mt-1">
            ${Number(kpis.ingresos_acumulado || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs text-stone-500">
            Este mes: ${Number(kpis.ingresos_mes || 0).toLocaleString('es-MX')}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Saldo por Cobrar</span>
          <p className="text-2xl font-['Outfit'] font-black text-stone-900 mt-1">
            ${Number(kpis.saldo_por_cobrar || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs text-stone-500">Cartera vigente</span>
        </div>

        <div className="bg-rose-50 rounded-2xl border border-rose-200 p-5 shadow-xs">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700">Cartera Vencida</span>
          <p className="text-2xl font-['Outfit'] font-black text-rose-700 mt-1">
            ${Number(kpis.cartera_vencida_monto || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs font-bold text-rose-600">
            {kpis.cartera_vencida_clientes || 0} cliente(s) con atraso
          </span>
        </div>
      </div>

      {/* FILTROS Y ACCIÓN PRINCIPAL */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={estatusFilter}
            onChange={(e) => setEstatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold bg-stone-50"
          >
            <option value="TODOS">Todos los Estatus</option>
            <option value="AL_CORRIENTE">Al Corriente</option>
            <option value="ATRASADO">Atrasado</option>
            <option value="LIQUIDADO">Liquidado</option>
          </select>
          <select
            value={etapaFilter}
            onChange={(e) => setEtapaFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold bg-stone-50"
          >
            <option value="TODAS">Todas las Etapas</option>
            <option value="Etapa 1">Etapa 1</option>
            <option value="Etapa 2">Etapa 2</option>
            <option value="Etapa 3">Etapa 3</option>
            <option value="Etapa 4">Etapa 4</option>
            <option value="Etapa 5">Etapa 5</option>
          </select>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openNewPlanModal}
            className="px-4 py-2.5 rounded-xl bg-[#b91c1c] hover:bg-red-800 text-white text-xs font-bold shadow-sm"
          >
            + Nuevo Plan de Financiamiento
          </button>
        )}
      </div>

      {/* LISTADO DE CUENTAS POR COBRAR */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
            <tr>
              <th className="p-4">Lote / Etapa</th>
              <th className="p-4">Cliente</th>
              <th className="p-4">Asesor</th>
              <th className="p-4">Precio Total</th>
              <th className="p-4">Pagado</th>
              <th className="p-4">Saldo</th>
              <th className="p-4">Próx. Venc.</th>
              <th className="p-4">Estatus</th>
              <th className="p-4">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              <tr>
                <td colSpan="9" className="p-8 text-center text-stone-400">Cargando cartera...</td>
              </tr>
            ) : cuentas.length === 0 ? (
              <tr>
                <td colSpan="9" className="p-8 text-center text-stone-400">No hay planes de pago en este desarrollo.</td>
              </tr>
            ) : (
              cuentas.map((c) => (
                <tr key={c.id} className="hover:bg-stone-50">
                  <td className="p-4">
                    <div className="font-bold text-stone-900">{c.lote_codigo || 'Sin lote'}</div>
                    <div className="text-xs text-stone-500">{c.lote_etapa || c.desarrollo_nombre}</div>
                  </td>
                  <td className="p-4">
                    <div className="font-semibold text-stone-900">{c.cliente_nombre}</div>
                    <div className="text-xs text-stone-500">{c.cliente_telefono}</div>
                  </td>
                  <td className="p-4 text-xs text-stone-600">{c.asesor_nombre || 'Directo'}</td>
                  <td className="p-4 font-semibold">${Number(c.precio_final).toLocaleString('es-MX')}</td>
                  <td className="p-4 font-bold text-emerald-700">${Number(c.total_pagado).toLocaleString('es-MX')}</td>
                  <td className="p-4 font-bold text-stone-900">${Number(c.saldo_pendiente).toLocaleString('es-MX')}</td>
                  <td className="p-4 text-xs text-stone-600">
                    {c.proximo_vencimiento ? new Date(c.proximo_vencimiento).toLocaleDateString('es-MX') : 'Liquidado'}
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                        c.estatus_financiero === 'AL_CORRIENTE'
                          ? 'bg-emerald-100 text-emerald-700'
                          : c.estatus_financiero === 'ATRASADO'
                          ? 'bg-rose-100 text-rose-700'
                          : c.estatus_financiero === 'LIQUIDADO'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-stone-100 text-stone-600'
                      }`}
                    >
                      {c.estatus_financiero.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-1.5">
                      {canWrite && c.estatus_financiero !== 'LIQUIDADO' && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPagoModal(c)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#b91c1c] text-white text-xs font-bold hover:bg-red-800"
                          >
                            Registrar Pago
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setBbvaModalContext({
                                desarrollo_id: c.desarrollo_id,
                                desarrollo_nombre: c.desarrollo_nombre,
                                lote_id: c.lote_id,
                                lote_codigo: c.lote_codigo,
                                plan_pago_id: c.id,
                                cliente_id: c.cliente_id,
                                cliente_nombre: c.cliente_nombre,
                                cliente_email: c.cliente_email || '',
                                cliente_telefono: c.cliente_telefono || '',
                                monto_sugerido: Number(c.saldo_pendiente || 0),
                                tipo_operacion: 'ABONO',
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-amber-300 text-xs font-bold hover:bg-[#1E293B]"
                          >
                            Cobrar BBVA
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEstadoCuenta(c)}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-stone-700"
                      >
                        Estado Cuenta
                      </button>
                      <a
                        href={buildReminderUrl(c)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL REGISTRAR PAGO */}
      {pagoModalPlan && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-900">
                Registrar Pago — {pagoModalPlan.lote_codigo}
              </h3>
              <button type="button" onClick={() => setPagoModalPlan(null)} className="text-stone-400 hover:text-stone-900">✕</button>
            </div>
            <form onSubmit={handleRegistrarPago} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">Parcialidad a Aplicar</label>
                <select
                  value={pagoForm.amortizacion_id}
                  onChange={(e) => {
                    const sel = pagoAmorts.find((a) => a.id === e.target.value);
                    setPagoForm({
                      ...pagoForm,
                      amortizacion_id: e.target.value,
                      monto_abonado: sel ? sel.saldo_parcialidad : pagoForm.monto_abonado,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                >
                  <option value="">Aplicación en cascada / Abono a capital</option>
                  {pagoAmorts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.concepto} — Saldo: ${Number(a.saldo_parcialidad).toLocaleString('es-MX')} ({a.estatus})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Monto Abonado</label>
                  <input
                    type="number"
                    step="0.01"
                    value={pagoForm.monto_abonado}
                    onChange={(e) => setPagoForm({ ...pagoForm, monto_abonado: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Fecha de Pago</label>
                  <input
                    type="date"
                    value={pagoForm.fecha_pago}
                    onChange={(e) => setPagoForm({ ...pagoForm, fecha_pago: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Método de Pago</label>
                  <select
                    value={pagoForm.metodo_pago}
                    onChange={(e) => setPagoForm({ ...pagoForm, metodo_pago: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  >
                    <option value="TRANSFERENCIA">Transferencia</option>
                    <option value="EFECTIVO">Efectivo</option>
                    <option value="DEPOSITO">Depósito</option>
                    <option value="TARJETA">Tarjeta</option>
                    <option value="CHEQUE">Cheque</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Referencia Bancaria</label>
                  <input
                    type="text"
                    value={pagoForm.referencia_bancaria}
                    onChange={(e) => setPagoForm({ ...pagoForm, referencia_bancaria: e.target.value })}
                    placeholder="SPEI / Folio"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  />
                </div>
              </div>
              <input
                type="url"
                value={pagoForm.comprobante_url}
                onChange={(e) => setPagoForm({ ...pagoForm, comprobante_url: e.target.value })}
                placeholder="URL de Comprobante (PDF/JPG/PNG)"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              />
              <textarea
                rows="2"
                value={pagoForm.notas}
                onChange={(e) => setPagoForm({ ...pagoForm, notas: e.target.value })}
                placeholder="Notas adicionales"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
              ></textarea>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 min-h-[44px] rounded-xl bg-[#b91c1c] text-white font-bold text-sm hover:bg-red-800 disabled:opacity-50"
              >
                {isSubmitting ? 'Procesando...' : 'Guardar Abono y Generar Recibo'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RECIBO INTERNO DE PAGO */}
      {reciboPreview && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl border border-stone-200 space-y-4">
            <div className="text-center border-b border-stone-200 pb-4">
              <span className="text-xs font-bold uppercase tracking-widest text-[#b91c1c]">Invertickets SAPI</span>
              <h3 className="text-2xl font-['Outfit'] font-black text-stone-900">Recibo Interno de Pago</h3>
              <p className="text-xs font-mono text-stone-500 mt-1">{reciboPreview.movimiento.folio_recibo}</p>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-stone-500">Desarrollo:</span><strong>{reciboPreview.cuenta.desarrollo_nombre}</strong></div>
              <div className="flex justify-between"><span className="text-stone-500">Lote:</span><strong>{reciboPreview.cuenta.lote_codigo}</strong></div>
              <div className="flex justify-between"><span className="text-stone-500">Cliente:</span><strong>{reciboPreview.cuenta.cliente_nombre}</strong></div>
              <div className="flex justify-between"><span className="text-stone-500">Fecha:</span><strong>{new Date(reciboPreview.movimiento.fecha_pago).toLocaleDateString('es-MX')}</strong></div>
              <div className="flex justify-between"><span className="text-stone-500">Método:</span><strong>{reciboPreview.movimiento.metodo_pago}</strong></div>
              <div className="flex justify-between pt-2 border-t border-stone-200 text-lg">
                <span className="font-bold">Monto Abonado:</span>
                <strong className="text-emerald-700">${Number(reciboPreview.movimiento.monto_abonado).toLocaleString('es-MX')} MXN</strong>
              </div>
            </div>
            <div className="flex gap-2 pt-3">
              <button type="button" onClick={() => window.print()} className="flex-1 py-2.5 rounded-xl bg-stone-900 text-white text-xs font-bold">
                Imprimir / Guardar PDF
              </button>
              <button type="button" onClick={() => setReciboPreview(null)} className="px-4 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-xs font-bold">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ESTADO DE CUENTA INDIVIDUAL */}
      {estadoCuentaData && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-6">
            <div className="flex justify-between items-start border-b border-stone-200 pb-4">
              <div>
                <span className="text-xs font-bold uppercase text-[#b91c1c]">{estadoCuentaData.plan.desarrollo_nombre}</span>
                <h3 className="text-2xl font-['Outfit'] font-black text-stone-900">
                  Estado de Cuenta — Lote {estadoCuentaData.plan.lote_codigo}
                </h3>
                <p className="text-xs text-stone-500">
                  Cliente: <strong>{estadoCuentaData.plan.cliente_nombre}</strong> · Asesor: {estadoCuentaData.plan.asesor_nombre || 'Directo'}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold">
                  Exportar PDF
                </button>
                <button type="button" onClick={() => setEstadoCuentaData(null)} className="px-3 py-2 rounded-xl bg-stone-100 text-xs font-bold">✕</button>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-sm text-stone-800 mb-2">Calendario de Amortizaciones</h4>
              <div className="overflow-x-auto border border-stone-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="p-2.5">Concepto</th>
                      <th className="p-2.5">Vencimiento</th>
                      <th className="p-2.5">Programado</th>
                      <th className="p-2.5">Pagado</th>
                      <th className="p-2.5">Saldo</th>
                      <th className="p-2.5">Estatus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {estadoCuentaData.amortizaciones.map((a) => (
                      <tr key={a.id}>
                        <td className="p-2.5 font-bold">{a.concepto}</td>
                        <td className="p-2.5">{new Date(a.fecha_vencimiento).toLocaleDateString('es-MX')}</td>
                        <td className="p-2.5">${Number(a.monto_programado).toLocaleString('es-MX')}</td>
                        <td className="p-2.5 text-emerald-700 font-semibold">${Number(a.monto_pagado).toLocaleString('es-MX')}</td>
                        <td className="p-2.5 font-bold">${Number(a.saldo_parcialidad).toLocaleString('es-MX')}</td>
                        <td className="p-2.5 font-bold">{a.estatus}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-sm text-stone-800 mb-2">Historial de Recibos Emitidos</h4>
              <div className="overflow-x-auto border border-stone-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-stone-50 border-b border-stone-200">
                    <tr>
                      <th className="p-2.5">Folio</th>
                      <th className="p-2.5">Fecha</th>
                      <th className="p-2.5">Método</th>
                      <th className="p-2.5">Referencia</th>
                      <th className="p-2.5">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {estadoCuentaData.movimientos.map((m) => (
                      <tr key={m.id}>
                        <td className="p-2.5 font-mono font-bold">{m.folio_recibo}</td>
                        <td className="p-2.5">{new Date(m.fecha_pago).toLocaleDateString('es-MX')}</td>
                        <td className="p-2.5">{m.metodo_pago}</td>
                        <td className="p-2.5">{m.referencia_bancaria || '—'}</td>
                        <td className="p-2.5 font-bold text-emerald-700">${Number(m.monto_abonado).toLocaleString('es-MX')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL NUEVO PLAN DE FINANCIAMIENTO */}
      {showNewPlanModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-stone-900">Nuevo Plan de Financiamiento</h3>
              <button type="button" onClick={() => setShowNewPlanModal(false)}>✕</button>
            </div>
            <form onSubmit={handleCreatePlan} className="space-y-3">
              <select
                value={newPlanForm.lote_id}
                onChange={(e) => {
                  const sel = lotesDisp.find((l) => String(l.id) === e.target.value);
                  const total = sel ? Number(sel.superficie_m2) * Number(sel.precio_m2 || 0) : '';
                  setNewPlanForm({
                    ...newPlanForm,
                    lote_id: e.target.value,
                    precio_lista: total,
                    monto_enganche: total ? +(total * 0.2).toFixed(2) : '',
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm"
                required
              >
                <option value="">Seleccionar Lote...</option>
                {lotesDisp.slice(0, 150).map((l) => (
                  <option key={l.id} value={l.id}>{l.codigo} ({l.superficie_m2} m²)</option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={newPlanForm.cliente_id}
                  onChange={(e) => setNewPlanForm({ ...newPlanForm, cliente_id: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  required
                >
                  <option value="">Cliente...</option>
                  {clientesList.map((c) => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>
                <select
                  value={newPlanForm.asesor_id}
                  onChange={(e) => setNewPlanForm({ ...newPlanForm, asesor_id: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
                >
                  <option value="">Asesor...</option>
                  {agentesList.map((a) => (
                    <option key={a.id} value={a.id}>{a.nombre}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  placeholder="Precio Lista"
                  value={newPlanForm.precio_lista}
                  onChange={(e) => setNewPlanForm({ ...newPlanForm, precio_lista: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  required
                />
                <input
                  type="number"
                  placeholder="Enganche"
                  value={newPlanForm.monto_enganche}
                  onChange={(e) => setNewPlanForm({ ...newPlanForm, monto_enganche: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
                  required
                />
                <input
                  type="number"
                  placeholder="Meses (ej. 24)"
                  value={newPlanForm.numero_mensualidades}
                  onChange={(e) => setNewPlanForm({ ...newPlanForm, numero_mensualidades: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
                />
              </div>
              <button type="submit" className="w-full py-3 rounded-xl bg-[#b91c1c] text-white font-bold text-sm">
                Generar Plan y Calendario
              </button>
            </form>
          </div>
        </div>
      )}
      <PagoBBVAModal
        isOpen={Boolean(bbvaModalContext)}
        onClose={() => setBbvaModalContext(null)}
        pagoContext={bbvaModalContext}
        onSuccess={() => {
          loadDashboard();
        }}
      />
    </div>
  );
}
