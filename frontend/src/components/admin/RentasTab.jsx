import React, { useEffect, useState } from 'react';
import { FileText, Receipt, Plus, Printer, MessageCircle, CheckCircle2, X } from 'lucide-react';
import api from '../../api';
import { buildWhatsAppUrl } from '../../utils/referral';

function imprimirContratoRentaPDF(cr) {
  const win = window.open('', '_blank', 'width=850,height=900');
  if (!win) return;
  win.document.write(`
    <html>
      <head>
        <title>Contrato de Arrendamiento - ${cr.folio_contrato}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #0F172A; line-height: 1.6; font-size: 13px; }
          h1 { font-size: 18px; text-transform: uppercase; border-bottom: 2px solid #0F172A; padding-bottom: 8px; }
          .box { background: #F8FAFC; border: 1px solid #CBD5E1; padding: 14px; border-radius: 8px; margin: 14px 0; }
          .sigs { display: flex; justify-content: space-between; margin-top: 56px; gap: 16px; }
          .sig { flex: 1; border-top: 1px solid #0F172A; padding-top: 8px; text-align: center; font-size: 12px; }
        </style>
      </head>
      <body>
        <h1>Contrato de Arrendamiento Inmobiliario (${cr.folio_contrato})</h1>
        <div class="box">
          <strong>ARRENDADOR / ADMINISTRADOR:</strong> ${cr.propietario_nombre || 'Invertickets SAPI'}<br/>
          <strong>ARRENDATARIO:</strong> ${cr.arrendatario_nombre} (${cr.arrendatario_telefono})<br/>
          <strong>FIADOR / AVAL:</strong> ${cr.fiador_aval_nombre || 'Sin fiador'}<br/>
          <strong>INMUEBLE ARRENDADO:</strong> ${cr.propiedad_titulo} — ${cr.direccion_completa || ''}, ${cr.colonia_municipio_estado || ''}
        </div>
        <p><strong>PRIMERA (RENTA MENSUAL Y PAGO):</strong> El Arrendatario pagará mensualmente la cantidad de <strong>$${Number(cr.renta_mensual).toLocaleString('es-MX')} MXN</strong> por concepto de renta, más <strong>$${Number(cr.cuota_mantenimiento || 0).toLocaleString('es-MX')} MXN</strong> de cuota de mantenimiento, dentro de los primeros <strong>${cr.dia_pago_mensual} días</strong> de cada mes.</p>
        <p><strong>SEGUNDA (DEPÓSITO EN GARANTÍA):</strong> Al momento de la firma se entrega un depósito en garantía por <strong>$${Number(cr.deposito_garantia || 0).toLocaleString('es-MX')} MXN</strong>.</p>
        <p><strong>TERCERA (VIGENCIA E INCREMENTO):</strong> Vigencia del <strong>${new Date(cr.fecha_inicio).toLocaleDateString('es-MX')}</strong> al <strong>${new Date(cr.fecha_fin).toLocaleDateString('es-MX')}</strong>, con incremento anual pactado del <strong>${cr.incremento_anual_pct}%</strong> en caso de renovación.</p>
        <div class="sigs">
          <div class="sig"><strong>ARRENDADOR</strong><br/>${cr.propietario_nombre || 'Invertickets SAPI'}</div>
          <div class="sig"><strong>ARRENDATARIO</strong><br/>${cr.arrendatario_nombre}</div>
          <div class="sig"><strong>FIADOR / AVAL</strong><br/>${cr.fiador_aval_nombre || 'N/A'}</div>
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
}

function imprimirReciboRentaPDF(rec) {
  const win = window.open('', '_blank', 'width=760,height=780');
  if (!win) return;
  win.document.write(`
    <html>
      <head>
        <title>Recibo de Renta ${rec.folio_recibo}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 36px; color: #0F172A; font-size: 13px; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 20px; }
          .badge { padding: 4px 10px; border-radius: 6px; font-weight: bold; font-size: 11px; background: ${rec.estatus === 'PAGADO' ? '#DCFCE7' : '#FEF3C7'}; color: ${rec.estatus === 'PAGADO' ? '#166534' : '#92400E'}; }
          table { width: 100%; border-collapse: collapse; margin: 18px 0; }
          th, td { padding: 10px; border-bottom: 1px solid #E2E8F0; text-align: left; }
          .total { font-size: 16px; font-weight: bold; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <strong>INVERTICKETS SAPI · ADMINISTRACIÓN DE RENTAS</strong><br/>
            <span>Folio Recibo: <strong>${rec.folio_recibo}</strong></span>
          </div>
          <div><span class="badge">${rec.estatus}</span></div>
        </div>
        <p><strong>Arrendatario:</strong> ${rec.arrendatario_nombre} (${rec.arrendatario_telefono})</p>
        <p><strong>Inmueble:</strong> ${rec.propiedad_titulo} (${rec.folio_propiedad})</p>
        <p><strong>Contrato:</strong> ${rec.folio_contrato} | <strong>Periodo:</strong> ${rec.periodo_mes} | <strong>Vencimiento:</strong> ${new Date(rec.fecha_vencimiento).toLocaleDateString('es-MX')}</p>
        <table>
          <thead><tr><th>Concepto</th><th>Importe</th></tr></thead>
          <tbody>
            <tr><td>Renta Mensual (${rec.periodo_mes})</td><td>$${Number(rec.monto_renta).toLocaleString('es-MX')} MXN</td></tr>
            <tr><td>Cuota de Mantenimiento</td><td>$${Number(rec.monto_mantenimiento || 0).toLocaleString('es-MX')} MXN</td></tr>
            <tr><td>Recargos por Mora</td><td>$${Number(rec.recargos_mora || 0).toLocaleString('es-MX')} MXN</td></tr>
            <tr class="total"><td>TOTAL</td><td>$${Number(rec.monto_total).toLocaleString('es-MX')} MXN</td></tr>
          </tbody>
        </table>
        ${
          rec.estatus === 'PAGADO'
            ? `<p><strong>Pagado el:</strong> ${rec.fecha_pago ? new Date(rec.fecha_pago).toLocaleDateString('es-MX') : '-'} · <strong>Método:</strong> ${rec.metodo_pago || '-'} · <strong>Ref:</strong> ${rec.referencia_bancaria || '-'}</p>`
            : '<p><em>Documento pendiente de pago.</em></p>'
        }
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
}

export default function RentasTab({ propiedades = [], onRefreshProps }) {
  const [contratos, setContratos] = useState([]);
  const [recibos, setRecibos] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showContratoModal, setShowContratoModal] = useState(false);
  const [showReciboModal, setShowReciboModal] = useState(null);
  const [showPagarModal, setShowPagarModal] = useState(null);

  const [nuevoContrato, setNuevoContrato] = useState({
    propiedad_id: '',
    arrendatario_nombre: '',
    arrendatario_telefono: '',
    arrendatario_correo: '',
    fiador_aval_nombre: '',
    renta_mensual: '',
    cuota_mantenimiento: '0',
    deposito_garantia: '',
    dia_pago_mensual: 5,
    fecha_inicio: new Date().toISOString().slice(0, 10),
    fecha_fin: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    incremento_anual_pct: 5,
  });

  const [nuevoRecibo, setNuevoRecibo] = useState({
    periodo_mes: new Date().toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
    fecha_vencimiento: new Date().toISOString().slice(0, 10),
    recargos_mora: 0,
  });

  const [pagarForm, setPagarForm] = useState({
    fecha_pago: new Date().toISOString().slice(0, 10),
    metodo_pago: 'TRANSFERENCIA',
    referencia_bancaria: '',
    recargos_mora: 0,
  });

  const loadRentas = async () => {
    setLoading(true);
    try {
      const [cRes, rRes] = await Promise.all([
        api.get('/admin/rentas/contratos'),
        api.get('/admin/rentas/recibos'),
      ]);
      setContratos(cRes.data || []);
      setRecibos(rRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRentas();
  }, []);

  const propsRenta = propiedades.filter((p) => p.tipo_operacion === 'RENTA' || p.tipo_operacion === 'VENTA_Y_RENTA');

  const handleCrearContrato = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/rentas/contratos', nuevoContrato);
      setShowContratoModal(false);
      loadRentas();
      if (onRefreshProps) onRefreshProps();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al crear contrato de renta');
    }
  };

  const handleGenerarRecibo = async (e) => {
    e.preventDefault();
    if (!showReciboModal) return;
    try {
      await api.post('/admin/rentas/recibos', {
        contrato_renta_id: showReciboModal.id,
        ...nuevoRecibo,
      });
      setShowReciboModal(null);
      loadRentas();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al generar recibo');
    }
  };

  const handlePagarRecibo = async (e) => {
    e.preventDefault();
    if (!showPagarModal) return;
    try {
      await api.put(`/admin/rentas/recibos/${showPagarModal.id}/pagar`, pagarForm);
      setShowPagarModal(null);
      loadRentas();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar pago de renta');
    }
  };

  const totalRentaMensual = contratos
    .filter((c) => c.estatus === 'VIGENTE' || c.estatus === 'POR_VENCER')
    .reduce((acc, c) => acc + Number(c.renta_mensual || 0), 0);
  const recibosPagados = recibos.filter((r) => r.estatus === 'PAGADO').length;
  const recibosPendientes = recibos.filter((r) => r.estatus === 'PENDIENTE' || r.estatus === 'VENCIDO').length;

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Contratos Vigentes</span>
          <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{contratos.length}</span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Renta Mensual Activa</span>
          <span className="text-2xl font-bold text-[#059669] tabular-nums">
            ${totalRentaMensual.toLocaleString('es-MX')}
          </span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Recibos Cobrados</span>
          <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{recibosPagados}</span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Recibos por Cobrar</span>
          <span className="text-2xl font-bold text-amber-600 tabular-nums">{recibosPendientes}</span>
        </div>
      </div>

      {/* SECCIÓN 1: CONTRATOS DE ARRENDAMIENTO */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="font-bold text-base text-[#0F172A]">Contratos de Arrendamiento</h3>
              <p className="text-xs text-slate-500">Vigencias, arrendatarios, fiadores y machote imprimible en PDF.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowContratoModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-amber-600 text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" /> Nuevo Contrato de Renta
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[820px]">
            <thead className="bg-[#F8FAFC] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="p-4">Folio / Propiedad</th>
                <th className="p-4">Arrendatario / Fiador</th>
                <th className="p-4">Renta &amp; Mant.</th>
                <th className="p-4">Vigencia</th>
                <th className="p-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {loading ? (
                <tr><td colSpan="5" className="p-6 text-center text-slate-400">Cargando contratos...</td></tr>
              ) : contratos.length === 0 ? (
                <tr><td colSpan="5" className="p-6 text-center text-slate-400">No hay contratos de renta registrados.</td></tr>
              ) : (
                contratos.map((cr) => (
                  <tr key={cr.id} className="hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-mono font-bold text-amber-700">{cr.folio_contrato}</div>
                      <div className="font-bold text-[#0F172A]">{cr.propiedad_titulo}</div>
                      <div className="text-slate-500">{cr.folio_propiedad}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">{cr.arrendatario_nombre}</div>
                      <div className="text-slate-500">{cr.arrendatario_telefono}</div>
                      {cr.fiador_aval_nombre && <div className="text-slate-500">Fiador: {cr.fiador_aval_nombre}</div>}
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#059669]">${Number(cr.renta_mensual).toLocaleString('es-MX')}/mes</div>
                      <div className="text-slate-500">Mant: ${Number(cr.cuota_mantenimiento || 0).toLocaleString('es-MX')}</div>
                    </td>
                    <td className="p-4">
                      <div>
                        {new Date(cr.fecha_inicio).toLocaleDateString('es-MX')} al{' '}
                        {new Date(cr.fecha_fin).toLocaleDateString('es-MX')}
                      </div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] text-[#059669] text-[10px] font-bold">
                        {cr.estatus} · Día pago {cr.dia_pago_mensual}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => imprimirContratoRentaPDF(cr)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-white font-bold"
                        >
                          <Printer className="w-3.5 h-3.5 text-amber-400" /> Contrato PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowReciboModal(cr)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"
                        >
                          <Plus className="w-3.5 h-3.5" /> Generar Recibo
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECCIÓN 2: RECIBOS DE RENTA */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center gap-2.5">
          <Receipt className="w-5 h-5 text-[#059669]" />
          <div>
            <h3 className="font-bold text-base text-[#0F172A]">Recibos de Renta (Cobranza Mensual)</h3>
            <p className="text-xs text-slate-500">Emisión de recibos en PDF, registro de pagos y recordatorio por WhatsApp.</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[860px]">
            <thead className="bg-[#F8FAFC] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="p-4">Folio Recibo</th>
                <th className="p-4">Inmueble / Arrendatario</th>
                <th className="p-4">Periodo &amp; Vencimiento</th>
                <th className="p-4">Total</th>
                <th className="p-4">Estatus</th>
                <th className="p-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {recibos.length === 0 ? (
                <tr><td colSpan="6" className="p-6 text-center text-slate-400">No hay recibos generados.</td></tr>
              ) : (
                recibos.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="p-4 font-mono font-bold text-[#0F172A]">{r.folio_recibo}</td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">{r.propiedad_titulo}</div>
                      <div className="text-slate-500">{r.arrendatario_nombre} · {r.folio_contrato}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-[#0F172A] capitalize">{r.periodo_mes}</div>
                      <div className="text-slate-500">Vence: {new Date(r.fecha_vencimiento).toLocaleDateString('es-MX')}</div>
                    </td>
                    <td className="p-4 font-bold text-[#0F172A]">
                      ${Number(r.monto_total).toLocaleString('es-MX')} MXN
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          r.estatus === 'PAGADO'
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : r.estatus === 'VENCIDO'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.estatus}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        {r.estatus !== 'PAGADO' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowPagarModal(r);
                              setPagarForm({
                                fecha_pago: new Date().toISOString().slice(0, 10),
                                metodo_pago: 'TRANSFERENCIA',
                                referencia_bancaria: '',
                                recargos_mora: r.recargos_mora || 0,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white font-bold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Registrar Pago
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => imprimirReciboRentaPDF(r)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold"
                        >
                          <Printer className="w-3.5 h-3.5" /> Recibo PDF
                        </button>
                        <a
                          href={buildWhatsAppUrl(
                            r.arrendatario_telefono,
                            `Hola ${r.arrendatario_nombre}, te compartimos tu recibo de renta ${r.folio_recibo} (${r.periodo_mes}) por $${Number(r.monto_total).toLocaleString('es-MX')} MXN correspondiente a ${r.propiedad_titulo}.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#059669] text-white font-bold"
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
      </div>

      {/* MODAL NUEVO CONTRATO DE RENTA */}
      {showContratoModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">Nuevo Contrato de Arrendamiento</h3>
              <button type="button" onClick={() => setShowContratoModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCrearContrato} className="space-y-3 text-sm">
              <select
                required
                value={nuevoContrato.propiedad_id}
                onChange={(e) => {
                  const sel = propsRenta.find((p) => p.id === e.target.value);
                  setNuevoContrato({
                    ...nuevoContrato,
                    propiedad_id: e.target.value,
                    renta_mensual: sel?.precio_renta_mensual || '',
                    cuota_mantenimiento: sel?.cuota_mantenimiento || '0',
                    deposito_garantia: sel?.precio_renta_mensual || '',
                  });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold"
              >
                <option value="">Seleccionar propiedad en Renta *</option>
                {propsRenta.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.folio_propiedad} — {p.titulo}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Nombre completo del Arrendatario *"
                value={nuevoContrato.arrendatario_nombre}
                onChange={(e) => setNuevoContrato({ ...nuevoContrato, arrendatario_nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="Teléfono / WhatsApp *"
                  value={nuevoContrato.arrendatario_telefono}
                  onChange={(e) => setNuevoContrato({ ...nuevoContrato, arrendatario_telefono: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="Fiador / Aval"
                  value={nuevoContrato.fiador_aval_nombre}
                  onChange={(e) => setNuevoContrato({ ...nuevoContrato, fiador_aval_nombre: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Renta mensual $"
                  value={nuevoContrato.renta_mensual}
                  onChange={(e) => setNuevoContrato({ ...nuevoContrato, renta_mensual: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Mantenimiento $"
                  value={nuevoContrato.cuota_mantenimiento}
                  onChange={(e) => setNuevoContrato({ ...nuevoContrato, cuota_mantenimiento: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Depósito $"
                  value={nuevoContrato.deposito_garantia}
                  onChange={(e) => setNuevoContrato({ ...nuevoContrato, deposito_garantia: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Inicio</label>
                  <input
                    type="date"
                    value={nuevoContrato.fecha_inicio}
                    onChange={(e) => setNuevoContrato({ ...nuevoContrato, fecha_inicio: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Término</label>
                  <input
                    type="date"
                    value={nuevoContrato.fecha_fin}
                    onChange={(e) => setNuevoContrato({ ...nuevoContrato, fecha_fin: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowContratoModal(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Crear Contrato y 1er Recibo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL GENERAR RECIBO */}
      {showReciboModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Generar Recibo — {showReciboModal.folio_contrato}</h3>
            <form onSubmit={handleGenerarRecibo} className="space-y-3 text-sm">
              <input
                type="text"
                required
                placeholder="Periodo (ej. Enero 2027)"
                value={nuevoRecibo.periodo_mes}
                onChange={(e) => setNuevoRecibo({ ...nuevoRecibo, periodo_mes: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <input
                type="date"
                required
                value={nuevoRecibo.fecha_vencimiento}
                onChange={(e) => setNuevoRecibo({ ...nuevoRecibo, fecha_vencimiento: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowReciboModal(null)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Emitir Recibo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL REGISTRAR PAGO DE RENTA */}
      {showPagarModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Registrar Pago — {showPagarModal.folio_recibo}</h3>
            <form onSubmit={handlePagarRecibo} className="space-y-3 text-sm">
              <input
                type="date"
                value={pagarForm.fecha_pago}
                onChange={(e) => setPagarForm({ ...pagarForm, fecha_pago: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <select
                value={pagarForm.metodo_pago}
                onChange={(e) => setPagarForm({ ...pagarForm, metodo_pago: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              >
                <option value="TRANSFERENCIA">Transferencia</option>
                <option value="BBVA_SPEI">BBVA SPEI</option>
                <option value="EFECTIVO">Efectivo</option>
                <option value="DEPOSITO">Depósito</option>
                <option value="TARJETA">Tarjeta</option>
              </select>
              <input
                type="text"
                placeholder="Referencia bancaria / folio"
                value={pagarForm.referencia_bancaria}
                onChange={(e) => setPagarForm({ ...pagarForm, referencia_bancaria: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <input
                type="number"
                step="0.01"
                placeholder="Recargos mora ($)"
                value={pagarForm.recargos_mora}
                onChange={(e) => setPagarForm({ ...pagarForm, recargos_mora: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPagarModal(null)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#059669] text-white font-bold">
                  Confirmar Pago
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
