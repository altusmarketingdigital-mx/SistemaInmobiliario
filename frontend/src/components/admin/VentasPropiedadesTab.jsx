import React, { useEffect, useState } from 'react';
import { Receipt, FileSignature, Plus, Printer, MessageCircle, ArrowRight, X } from 'lucide-react';
import api from '../../api';
import { buildWhatsAppUrl } from '../../utils/referral';

function imprimirReciboApartadoPDF(ap) {
  const win = window.open('', '_blank', 'width=760,height=780');
  if (!win) return;
  win.document.write(`
    <html>
      <head>
        <title>Recibo de Apartado ${ap.folio_apartado}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 36px; color: #0F172A; font-size: 13px; line-height: 1.6; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0F172A; padding-bottom: 12px; margin-bottom: 20px; }
          .box { background: #F8FAFC; border: 1px solid #CBD5E1; padding: 14px; border-radius: 8px; margin: 16px 0; }
          .sigs { display: flex; justify-content: space-between; margin-top: 56px; }
          .sig { width: 42%; border-top: 1px solid #0F172A; padding-top: 8px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <strong>INVERTICKETS SAPI · RECIBO OFICIAL DE APARTADO</strong><br/>
            <span>Folio: <strong>${ap.folio_apartado}</strong></span>
          </div>
          <div><strong>Estatus: ${ap.estatus}</strong></div>
        </div>
        <div class="box">
          <strong>COMPRADOR / PROSPECTO:</strong> ${ap.comprador_nombre} (${ap.comprador_telefono})<br/>
          <strong>INMUEBLE APARTADO:</strong> ${ap.propiedad_titulo} (${ap.folio_propiedad})<br/>
          <strong>UBICACIÓN:</strong> ${ap.direccion_completa || ''}, ${ap.colonia_municipio_estado || ''}<br/>
          <strong>MONTO RECIBIDO EN APARTADO:</strong> $${Number(ap.monto_apartado).toLocaleString('es-MX')} MXN<br/>
          <strong>MÉTODO / REFERENCIA:</strong> ${ap.metodo_pago} · ${ap.referencia_bancaria || 'N/A'}<br/>
          <strong>VIGENCIA DEL APARTADO:</strong> Del ${new Date(ap.fecha_apartado).toLocaleDateString('es-MX')} al ${new Date(ap.fecha_vencimiento_apartado).toLocaleDateString('es-MX')}
        </div>
        <p>El presente recibo garantiza el bloqueo comercial del inmueble descrito durante la vigencia señalada para la integración de expediente, aprobación de crédito o firma del contrato de compraventa. El monto será tomado a cuenta del precio pactado.</p>
        <div class="sigs">
          <div class="sig"><strong>RECIBIÓ (INVERTICKETS SAPI)</strong></div>
          <div class="sig"><strong>COMPRADOR</strong><br/>${ap.comprador_nombre}</div>
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
}

function imprimirContratoCompraventaPDF(cv) {
  const win = window.open('', '_blank', 'width=850,height=900');
  if (!win) return;
  win.document.write(`
    <html>
      <head>
        <title>Contrato de Compraventa ${cv.folio_contrato}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #0F172A; line-height: 1.6; font-size: 13px; }
          h1 { font-size: 18px; text-transform: uppercase; border-bottom: 2px solid #0F172A; padding-bottom: 8px; }
          .box { background: #F8FAFC; border: 1px solid #CBD5E1; padding: 14px; border-radius: 8px; margin: 14px 0; }
          table { width: 100%; border-collapse: collapse; margin: 14px 0; }
          th, td { padding: 8px 10px; border-bottom: 1px solid #E2E8F0; text-align: left; }
          .sigs { display: flex; justify-content: space-between; margin-top: 56px; gap: 16px; }
          .sig { flex: 1; border-top: 1px solid #0F172A; padding-top: 8px; text-align: center; font-size: 12px; }
        </style>
      </head>
      <body>
        <h1>Contrato de Promesa de Compraventa Inmobiliaria (${cv.folio_contrato})</h1>
        <div class="box">
          <strong>PARTE VENDEDORA:</strong> ${cv.propietario_nombre || 'Propietario'} (con intermediación de Invertickets SAPI)<br/>
          <strong>PARTE COMPRADORA:</strong> ${cv.comprador_nombre} · Tel: ${cv.comprador_telefono} · CURP/RFC: ${cv.comprador_curp_rfc || '________________'}<br/>
          <strong>INMUEBLE OBJETO:</strong> ${cv.propiedad_titulo} (${cv.folio_propiedad})<br/>
          <strong>UBICACIÓN:</strong> ${cv.direccion_completa || ''}, ${cv.colonia_municipio_estado || ''} (${cv.superficie_terreno_m2 || 0} m² terreno / ${cv.superficie_construccion_m2 || 0} m² const.)
        </div>
        <table>
          <thead><tr><th>Concepto Financiero</th><th>Monto (MXN)</th></tr></thead>
          <tbody>
            <tr><td>Precio Total Pactado de Compraventa</td><td><strong>$${Number(cv.precio_pactado).toLocaleString('es-MX')} MXN</strong></td></tr>
            <tr><td>Apartado Previo Aplicado (${cv.folio_apartado || 'Directo'})</td><td>$${Number(cv.monto_apartado_abonado || 0).toLocaleString('es-MX')} MXN</td></tr>
            <tr><td>Enganche a la Firma</td><td>$${Number(cv.monto_enganche || 0).toLocaleString('es-MX')} MXN</td></tr>
            <tr><td><strong>Saldo Contra Escrituración (${cv.forma_pago.replace(/_/g, ' ')})</strong></td><td><strong>$${Number(cv.saldo_contra_escritura).toLocaleString('es-MX')} MXN</strong></td></tr>
          </tbody>
        </table>
        <p><strong>ESCRITURACIÓN Y NOTARÍA:</strong> Las partes acuerdan formalizar la escritura pública ante <strong>${cv.notaria_nombre || 'Notaría Pública por designar'}</strong>, con fecha estimada de firma el <strong>${cv.fecha_escrituracion_estimada ? new Date(cv.fecha_escrituracion_estimada).toLocaleDateString('es-MX') : '____/__/__'}</strong>.</p>
        <div class="sigs">
          <div class="sig"><strong>LA PARTE VENDEDORA</strong><br/>${cv.propietario_nombre || ''}</div>
          <div class="sig"><strong>LA PARTE COMPRADORA</strong><br/>${cv.comprador_nombre}</div>
          <div class="sig"><strong>INVERTICKETS SAPI</strong><br/>Intermediario Comercial</div>
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
}

export default function VentasPropiedadesTab({ propiedades = [], userRole, onRefreshProps }) {
  const [apartados, setApartados] = useState([]);
  const [contratos, setContratos] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showApartadoModal, setShowApartadoModal] = useState(false);
  const [showCvModal, setShowCvModal] = useState(false);

  const [nuevoApartado, setNuevoApartado] = useState({
    propiedad_id: '',
    comprador_nombre: '',
    comprador_telefono: '',
    comprador_correo: '',
    monto_apartado: '50000',
    fecha_apartado: new Date().toISOString().slice(0, 10),
    fecha_vencimiento_apartado: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
    metodo_pago: 'BBVA_SPEI',
    referencia_bancaria: '',
    notas: '',
  });

  const [nuevoCv, setNuevoCv] = useState({
    propiedad_id: '',
    apartado_id: '',
    comprador_nombre: '',
    comprador_telefono: '',
    comprador_correo: '',
    comprador_curp_rfc: '',
    precio_pactado: '',
    monto_apartado_abonado: '0',
    monto_enganche: '0',
    forma_pago: 'CREDITO_HIPOTECARIO',
    fecha_firma: new Date().toISOString().slice(0, 10),
    fecha_escrituracion_estimada: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    notaria_nombre: '',
    estatus: 'FIRMADO',
  });

  const canManage = ['ADMIN', 'GERENTE', 'FINANZAS', 'DOCUMENTACION'].includes(userRole);

  const loadVentas = async () => {
    setLoading(true);
    try {
      const [aRes, cRes] = await Promise.all([
        api.get('/admin/ventas-propiedades/apartados'),
        api.get('/admin/ventas-propiedades/contratos'),
      ]);
      setApartados(aRes.data || []);
      setContratos(cRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVentas();
  }, []);

  const propsVenta = propiedades.filter((p) => p.tipo_operacion === 'VENTA' || p.tipo_operacion === 'VENTA_Y_RENTA');

  const handleCrearApartado = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/ventas-propiedades/apartados', nuevoApartado);
      setShowApartadoModal(false);
      loadVentas();
      if (onRefreshProps) onRefreshProps();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar recibo de apartado');
    }
  };

  const handleCrearCv = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/ventas-propiedades/contratos', nuevoCv);
      setShowCvModal(false);
      loadVentas();
      if (onRefreshProps) onRefreshProps();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al crear contrato de compraventa');
    }
  };

  const handleUpdateCvStatus = async (id, estatus) => {
    try {
      await api.put(`/admin/ventas-propiedades/contratos/${id}`, { estatus });
      loadVentas();
      if (onRefreshProps) onRefreshProps();
    } catch (err) {
      alert('Error al actualizar estatus del contrato');
    }
  };

  const totalApartadosVigentes = apartados.filter((a) => a.estatus === 'VIGENTE').length;
  const montoApartados = apartados
    .filter((a) => a.estatus === 'VIGENTE' || a.estatus === 'CONVERTIDO_A_VENTA')
    .reduce((acc, a) => acc + Number(a.monto_apartado || 0), 0);
  const valorContratado = contratos
    .filter((c) => c.estatus !== 'CANCELADO')
    .reduce((acc, c) => acc + Number(c.precio_pactado || 0), 0);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Apartados Vigentes</span>
          <span className="text-2xl font-bold text-amber-600 tabular-nums">{totalApartadosVigentes}</span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Monto en Apartados</span>
          <span className="text-2xl font-bold text-[#0F172A] tabular-nums">
            ${montoApartados.toLocaleString('es-MX')}
          </span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Contratos Compraventa</span>
          <span className="text-2xl font-bold text-[#0F172A] tabular-nums">{contratos.length}</span>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <span className="text-[11px] font-bold uppercase text-slate-400 block">Valor Contratado</span>
          <span className="text-2xl font-bold text-[#059669] tabular-nums">
            ${valorContratado.toLocaleString('es-MX')}
          </span>
        </div>
      </div>

      {/* SECCIÓN 1: RECIBOS DE APARTADO */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Receipt className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="font-bold text-base text-[#0F172A]">Recibos de Apartado (Propiedades en Venta)</h3>
              <p className="text-xs text-slate-500">Bloqueo comercial de inmuebles, recibos imprimibles y conversión a compraventa.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowApartadoModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-amber-600 text-white text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" /> Nuevo Recibo de Apartado
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[860px]">
            <thead className="bg-[#F8FAFC] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="p-4">Folio Apartado</th>
                <th className="p-4">Propiedad</th>
                <th className="p-4">Comprador</th>
                <th className="p-4">Monto &amp; Método</th>
                <th className="p-4">Vigencia / Estatus</th>
                <th className="p-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {loading ? (
                <tr><td colSpan="6" className="p-6 text-center text-slate-400">Cargando apartados...</td></tr>
              ) : apartados.length === 0 ? (
                <tr><td colSpan="6" className="p-6 text-center text-slate-400">No hay recibos de apartado registrados.</td></tr>
              ) : (
                apartados.map((ap) => (
                  <tr key={ap.id} className="hover:bg-slate-50">
                    <td className="p-4 font-mono font-bold text-amber-700">{ap.folio_apartado}</td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">{ap.propiedad_titulo}</div>
                      <div className="text-slate-500">{ap.folio_propiedad}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">{ap.comprador_nombre}</div>
                      <div className="text-slate-500">{ap.comprador_telefono}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#059669]">${Number(ap.monto_apartado).toLocaleString('es-MX')} MXN</div>
                      <div className="text-slate-500">{ap.metodo_pago} · {ap.referencia_bancaria || '-'}</div>
                    </td>
                    <td className="p-4">
                      <div>Vence: {new Date(ap.fecha_vencimiento_apartado).toLocaleDateString('es-MX')}</div>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        {ap.estatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => imprimirReciboApartadoPDF(ap)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold"
                        >
                          <Printer className="w-3.5 h-3.5" /> Recibo PDF
                        </button>
                        {canManage && ap.estatus === 'VIGENTE' && (
                          <button
                            type="button"
                            onClick={() => {
                              setNuevoCv({
                                ...nuevoCv,
                                propiedad_id: ap.propiedad_id,
                                apartado_id: ap.id,
                                comprador_nombre: ap.comprador_nombre,
                                comprador_telefono: ap.comprador_telefono,
                                comprador_correo: ap.comprador_correo || '',
                                precio_pactado: ap.precio_venta || '',
                                monto_apartado_abonado: ap.monto_apartado || '0',
                              });
                              setShowCvModal(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-amber-300 font-bold"
                          >
                            <ArrowRight className="w-3.5 h-3.5" /> Pasar a Compraventa
                          </button>
                        )}
                        <a
                          href={buildWhatsAppUrl(
                            ap.comprador_telefono,
                            `Hola ${ap.comprador_nombre}, te compartimos tu recibo de apartado ${ap.folio_apartado} por $${Number(ap.monto_apartado).toLocaleString('es-MX')} MXN para ${ap.propiedad_titulo}.`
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

      {/* SECCIÓN 2: CONTRATOS DE COMPRAVENTA */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileSignature className="w-5 h-5 text-[#059669]" />
            <div>
              <h3 className="font-bold text-base text-[#0F172A]">Contratos de Compraventa</h3>
              <p className="text-xs text-slate-500">Promesas de compraventa, desglose de enganche/crédito, notaría y formato PDF.</p>
            </div>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCvModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
            >
              <Plus className="w-4 h-4" /> Nuevo Contrato Compraventa
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[900px]">
            <thead className="bg-[#F8FAFC] text-slate-500 uppercase border-b border-slate-200">
              <tr>
                <th className="p-4">Folio / Inmueble</th>
                <th className="p-4">Comprador</th>
                <th className="p-4">Precio &amp; Desglose</th>
                <th className="p-4">Notaría / Escritura</th>
                <th className="p-4">Estatus</th>
                <th className="p-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {contratos.length === 0 ? (
                <tr><td colSpan="6" className="p-6 text-center text-slate-400">No hay contratos de compraventa registrados.</td></tr>
              ) : (
                contratos.map((cv) => (
                  <tr key={cv.id} className="hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-mono font-bold text-[#059669]">{cv.folio_contrato}</div>
                      <div className="font-bold text-[#0F172A]">{cv.propiedad_titulo}</div>
                      <div className="text-slate-500">{cv.folio_propiedad}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">{cv.comprador_nombre}</div>
                      <div className="text-slate-500">{cv.comprador_telefono}</div>
                      {cv.comprador_curp_rfc && <div className="text-slate-500 font-mono">{cv.comprador_curp_rfc}</div>}
                    </td>
                    <td className="p-4">
                      <div className="font-bold text-[#0F172A]">${Number(cv.precio_pactado).toLocaleString('es-MX')} MXN</div>
                      <div className="text-slate-500">
                        Apartado+Enganche: ${(Number(cv.monto_apartado_abonado || 0) + Number(cv.monto_enganche || 0)).toLocaleString('es-MX')}
                      </div>
                      <div className="text-[#059669] font-semibold">
                        Saldo: ${Number(cv.saldo_contra_escritura).toLocaleString('es-MX')}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="font-semibold text-[#0F172A]">{cv.notaria_nombre || 'Por designar'}</div>
                      <div className="text-slate-500">
                        Est.: {cv.fecha_escrituracion_estimada ? new Date(cv.fecha_escrituracion_estimada).toLocaleDateString('es-MX') : '-'}
                      </div>
                    </td>
                    <td className="p-4">
                      {canManage ? (
                        <select
                          value={cv.estatus}
                          onChange={(e) => handleUpdateCvStatus(cv.id, e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 font-bold text-xs bg-white"
                        >
                          <option value="BORRADOR">BORRADOR</option>
                          <option value="FIRMADO">FIRMADO</option>
                          <option value="EN_ESCRITURACION">EN ESCRITURACIÓN</option>
                          <option value="ESCRITURADO">ESCRITURADO</option>
                          <option value="CANCELADO">CANCELADO</option>
                        </select>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 font-bold">{cv.estatus}</span>
                      )}
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => imprimirContratoCompraventaPDF(cv)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0F172A] text-white font-bold"
                      >
                        <Printer className="w-3.5 h-3.5 text-amber-400" /> Contrato PDF
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL NUEVO RECIBO DE APARTADO */}
      {showApartadoModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">Nuevo Recibo de Apartado</h3>
              <button type="button" onClick={() => setShowApartadoModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCrearApartado} className="space-y-3 text-sm">
              <select
                required
                value={nuevoApartado.propiedad_id}
                onChange={(e) => setNuevoApartado({ ...nuevoApartado, propiedad_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold"
              >
                <option value="">Seleccionar propiedad en Venta *</option>
                {propsVenta.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.folio_propiedad} — {p.titulo}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Nombre completo del Comprador *"
                value={nuevoApartado.comprador_nombre}
                onChange={(e) => setNuevoApartado({ ...nuevoApartado, comprador_nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="Teléfono / WhatsApp *"
                  value={nuevoApartado.comprador_telefono}
                  onChange={(e) => setNuevoApartado({ ...nuevoApartado, comprador_telefono: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  required
                  placeholder="Monto Apartado $"
                  value={nuevoApartado.monto_apartado}
                  onChange={(e) => setNuevoApartado({ ...nuevoApartado, monto_apartado: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={nuevoApartado.metodo_pago}
                  onChange={(e) => setNuevoApartado({ ...nuevoApartado, metodo_pago: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value="BBVA_SPEI">BBVA SPEI</option>
                  <option value="TRANSFERENCIA">Transferencia</option>
                  <option value="TARJETA">Tarjeta</option>
                  <option value="EFECTIVO">Efectivo</option>
                </select>
                <input
                  type="text"
                  placeholder="Referencia bancaria"
                  value={nuevoApartado.referencia_bancaria}
                  onChange={(e) => setNuevoApartado({ ...nuevoApartado, referencia_bancaria: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Vigencia del apartado hasta:</label>
                <input
                  type="date"
                  required
                  value={nuevoApartado.fecha_vencimiento_apartado}
                  onChange={(e) => setNuevoApartado({ ...nuevoApartado, fecha_vencimiento_apartado: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowApartadoModal(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Emitir Recibo de Apartado
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL NUEVO CONTRATO DE COMPRAVENTA */}
      {showCvModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">Nuevo Contrato de Compraventa</h3>
              <button type="button" onClick={() => setShowCvModal(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCrearCv} className="space-y-3 text-sm">
              <select
                required
                value={nuevoCv.propiedad_id}
                onChange={(e) => {
                  const sel = propsVenta.find((p) => p.id === e.target.value);
                  setNuevoCv({ ...nuevoCv, propiedad_id: e.target.value, precio_pactado: sel?.precio_venta || '' });
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-semibold"
              >
                <option value="">Seleccionar propiedad en Venta *</option>
                {propsVenta.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.folio_propiedad} — {p.titulo}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                placeholder="Nombre completo del Comprador *"
                value={nuevoCv.comprador_nombre}
                onChange={(e) => setNuevoCv({ ...nuevoCv, comprador_nombre: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  required
                  placeholder="Teléfono / WhatsApp *"
                  value={nuevoCv.comprador_telefono}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, comprador_telefono: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  placeholder="CURP o RFC Comprador"
                  value={nuevoCv.comprador_curp_rfc}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, comprador_curp_rfc: e.target.value.toUpperCase() })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono uppercase"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="number"
                  required
                  placeholder="Precio pactado $"
                  value={nuevoCv.precio_pactado}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, precio_pactado: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Apartado $"
                  value={nuevoCv.monto_apartado_abonado}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, monto_apartado_abonado: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Enganche $"
                  value={nuevoCv.monto_enganche}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, monto_enganche: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={nuevoCv.forma_pago}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, forma_pago: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value="CREDITO_HIPOTECARIO">Crédito Hipotecario</option>
                  <option value="CONTADO">Contado</option>
                  <option value="FINANCIAMIENTO_DIRECTO">Financiamiento Directo</option>
                  <option value="MIXTO">Mixto</option>
                </select>
                <input
                  type="text"
                  placeholder="Notaría Pública"
                  value={nuevoCv.notaria_nombre}
                  onChange={(e) => setNuevoCv({ ...nuevoCv, notaria_nombre: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCvModal(false)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#059669] text-white font-bold">
                  Guardar Contrato Compraventa
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
