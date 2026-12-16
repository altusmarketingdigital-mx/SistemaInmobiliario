import React, { useEffect, useState } from 'react';
import {
  X,
  CreditCard,
  Landmark,
  ShieldCheck,
  CheckCircle2,
  Copy,
  AlertCircle,
  Loader2,
  Sparkles,
} from 'lucide-react';
import api from '../api';

export default function PagoBBVAModal({ isOpen, onClose, onSuccess, pagoContext }) {
  const [config, setConfig] = useState({ isSandbox: true, configured: false, simulationEnabled: true });
  const [metodo, setMetodo] = useState('TARJETA');
  const [monto, setMonto] = useState('');
  const [cliente, setCliente] = useState({ nombre: '', email: '', telefono: '' });
  const [card, setCard] = useState({ holder: '', number: '', expMonth: '12', expYear: '28', cvv: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [speiData, setSpeiData] = useState(null);
  const [successData, setSuccessData] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setSpeiData(null);
    setSuccessData(null);
    setMonto(pagoContext?.monto_sugerido ? String(pagoContext.monto_sugerido) : '5000');
    setCliente({
      nombre: pagoContext?.cliente_nombre || '',
      email: pagoContext?.cliente_email || '',
      telefono: pagoContext?.cliente_telefono || '',
    });
    setCard({
      holder: pagoContext?.cliente_nombre || '',
      number: '',
      expMonth: '12',
      expYear: '28',
      cvv: '',
    });
    api
      .get('/pagos-bbva/config')
      .then((res) => setConfig(res.data))
      .catch(() => {});
  }, [isOpen, pagoContext]);

  if (!isOpen || !pagoContext) return null;

  const handleCopy = (text) => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleCardSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const amount = Number(monto || 0);
    if (amount <= 0) {
      setError('Ingresa un monto válido mayor a $0.');
      return;
    }

    setLoading(true);
    try {
      const cleanNum = card.number.replace(/\s+/g, '');
      const last4 = cleanNum.slice(-4) || '4242';

      let source_id = null;
      let device_session_id = null;

      if (config.configured && window.Openpay && config.merchantId && config.publicKey) {
        window.Openpay.setId(config.merchantId);
        window.Openpay.setApiKey(config.publicKey);
        window.Openpay.setSandboxMode(Boolean(config.isSandbox));
        device_session_id = window.Openpay.deviceData.setup();

        source_id = await new Promise((resolve, reject) => {
          window.Openpay.token.create(
            {
              card_number: cleanNum,
              holder_name: card.holder || cliente.nombre || 'Cliente Invertickets',
              expiration_year: card.expYear.slice(-2),
              expiration_month: card.expMonth.padStart(2, '0'),
              cvv2: card.cvv,
            },
            (resp) => resolve(resp.data.id),
            (err) => reject(new Error(err?.data?.description || 'Error al tokenizar tarjeta con Openpay'))
          );
        });
      }

      const res = await api.post('/pagos-bbva/cargo-tarjeta', {
        desarrollo_id: pagoContext.desarrollo_id,
        lote_id: pagoContext.lote_id || null,
        plan_pago_id: pagoContext.plan_pago_id || null,
        amortizacion_id: pagoContext.amortizacion_id || null,
        cliente_id: pagoContext.cliente_id || null,
        cliente_nombre: cliente.nombre || card.holder || 'Cliente',
        cliente_email: cliente.email || 'pagos@invertickets.com',
        cliente_telefono: cliente.telefono || '3312345678',
        monto: amount,
        tipo_operacion: pagoContext.tipo_operacion || 'ABONO',
        source_id,
        device_session_id,
        card_last4: last4,
      });

      if (res.data?.requires_3ds && res.data?.url_3ds) {
        window.open(res.data.url_3ds, '_blank', 'noopener,noreferrer');
      }

      setSuccessData(res.data);
      if (onSuccess) onSuccess(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message || 'No se pudo procesar el pago.');
    } finally {
      setLoading(false);
    }
  };

  const handleGenerarSpei = async (e) => {
    e.preventDefault();
    setError('');
    const amount = Number(monto || 0);
    if (amount <= 0) {
      setError('Ingresa un monto válido mayor a $0.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/pagos-bbva/referencia-spei', {
        desarrollo_id: pagoContext.desarrollo_id,
        lote_id: pagoContext.lote_id || null,
        plan_pago_id: pagoContext.plan_pago_id || null,
        amortizacion_id: pagoContext.amortizacion_id || null,
        cliente_id: pagoContext.cliente_id || null,
        cliente_nombre: cliente.nombre || 'Cliente',
        cliente_email: cliente.email || 'pagos@invertickets.com',
        cliente_telefono: cliente.telefono || '3312345678',
        monto: amount,
        tipo_operacion: pagoContext.tipo_operacion || 'ABONO',
      });
      setSpeiData(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al generar referencia SPEI BBVA.');
    } finally {
      setLoading(false);
    }
  };

  const handleSimularSpei = async () => {
    if (!speiData?.intencion?.order_id) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/pagos-bbva/simular-confirmacion', {
        order_id: speiData.intencion.order_id,
      });
      setSuccessData(res.data);
      if (onSuccess) onSuccess(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Error al simular confirmación SPEI.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/25 border border-blue-400/40 flex items-center justify-center text-blue-300 font-bold text-xs">
              BBVA
            </div>
            <div>
              <h3 className="font-['Plus_Jakarta_Sans'] font-bold text-base leading-tight">
                Pago en Línea BBVA / Openpay
              </h3>
              <p className="text-xs text-slate-300">
                {pagoContext.desarrollo_nombre || 'Invertickets SAPI'}
                {pagoContext.lote_codigo ? ` · Lote ${pagoContext.lote_codigo}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Mode Banner */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-amber-800">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              {config.isSandbox ? 'Ambiente Sandbox (Pruebas)' : 'Ambiente Producción BBVA'}
            </span>
            <span className="text-amber-700 font-medium">
              {config.configured ? 'Llaves Openpay activas' : 'Simulación local activa'}
            </span>
          </div>

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successData ? (
            <div className="p-5 rounded-2xl bg-[#ECFDF5] border border-emerald-200 space-y-3 text-center">
              <div className="w-12 h-12 rounded-full bg-[#059669] text-white mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h4 className="font-['Plus_Jakarta_Sans'] font-bold text-lg text-[#0F172A]">
                ¡Pago Confirmado en BBVA / Openpay!
              </h4>
              <p className="text-xs text-slate-600">
                El movimiento quedó registrado y conciliado automáticamente en la base de datos.
              </p>
              <div className="bg-white rounded-xl p-3.5 border border-emerald-100 text-left text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Orden:</span>
                  <span className="font-mono font-bold text-[#0F172A]">{successData.intencion?.order_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ID Transacción BBVA:</span>
                  <span className="font-mono font-semibold text-slate-700">
                    {successData.intencion?.openpay_charge_id}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Monto:</span>
                  <span className="font-bold text-[#059669] tabular-nums">
                    ${Number(successData.intencion?.monto || monto).toLocaleString('es-MX')} MXN
                  </span>
                </div>
                {successData.movimiento?.folio_recibo && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Folio Recibo:</span>
                    <span className="font-bold text-[#0F172A]">{successData.movimiento.folio_recibo}</span>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold text-sm transition-colors"
              >
                Listo, cerrar
              </button>
            </div>
          ) : (
            <>
              {/* Monto & Datos cliente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Monto a pagar (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="1"
                    value={monto}
                    onChange={(e) => setMonto(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-bold text-[#0F172A] tabular-nums focus:outline-none focus:border-[#0F172A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Nombre del Titular / Cliente
                  </label>
                  <input
                    type="text"
                    value={cliente.nombre}
                    onChange={(e) => setCliente({ ...cliente, nombre: e.target.value })}
                    placeholder="Nombre completo"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    value={cliente.email}
                    onChange={(e) => setCliente({ ...cliente, email: e.target.value })}
                    placeholder="cliente@correo.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={cliente.telefono}
                    onChange={(e) => setCliente({ ...cliente, telefono: e.target.value })}
                    placeholder="3312345678"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                  />
                </div>
              </div>

              {/* Selector Método */}
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setMetodo('TARJETA');
                    setSpeiData(null);
                  }}
                  className={`flex items-center justify-center gap-2 min-h-[44px] rounded-lg text-xs font-bold transition-all ${
                    metodo === 'TARJETA' ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  Tarjeta BBVA / Visa / MC
                </button>
                <button
                  type="button"
                  onClick={() => setMetodo('SPEI')}
                  className={`flex items-center justify-center gap-2 min-h-[44px] rounded-lg text-xs font-bold transition-all ${
                    metodo === 'SPEI' ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  <Landmark className="w-4 h-4" />
                  Transferencia SPEI BBVA
                </button>
              </div>

              {metodo === 'TARJETA' ? (
                <form onSubmit={handleCardSubmit} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                      Número de Tarjeta
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={19}
                      value={card.number}
                      onChange={(e) => setCard({ ...card, number: e.target.value })}
                      placeholder={config.isSandbox ? '4242 4242 4242 4242 (Prueba)' : '0000 0000 0000 0000'}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-[#0F172A]"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Mes (MM)
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        value={card.expMonth}
                        onChange={(e) => setCard({ ...card, expMonth: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-center font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Año (AA)
                      </label>
                      <input
                        type="text"
                        maxLength={2}
                        value={card.expYear}
                        onChange={(e) => setCard({ ...card, expYear: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-center font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                        CVV
                      </label>
                      <input
                        type="password"
                        maxLength={4}
                        value={card.cvv}
                        onChange={(e) => setCard({ ...card, cvv: e.target.value })}
                        placeholder="123"
                        className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-center font-mono"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    {loading ? 'Procesando en BBVA...' : `Pagar $${Number(monto || 0).toLocaleString('es-MX')} MXN`}
                  </button>
                </form>
              ) : speiData ? (
                <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                      Ficha de Transferencia SPEI BBVA
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      PENDIENTE DE TRANSFERENCIA
                    </span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border border-slate-200 space-y-2 text-xs">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Banco destino:</span>
                      <span className="font-bold text-[#0F172A]">{speiData.banco_destino}</span>
                    </div>
                    <div className="flex justify-between items-center gap-2">
                      <span className="text-slate-500">CLABE Interbancaria:</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(speiData.clabe_spei)}
                        className="inline-flex items-center gap-1.5 font-mono font-bold text-blue-700 hover:text-blue-900"
                      >
                        {speiData.clabe_spei}
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Referencia:</span>
                      <span className="font-mono font-semibold text-[#0F172A]">{speiData.referencia_spei}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-500">Monto exacto:</span>
                      <span className="font-bold text-[#059669] tabular-nums">
                        ${Number(speiData.monto).toLocaleString('es-MX')} MXN
                      </span>
                    </div>
                  </div>
                  {copied && <p className="text-[11px] font-semibold text-[#059669]">CLABE copiada al portapapeles.</p>}

                  {config.simulationEnabled && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={handleSimularSpei}
                      className="w-full min-h-[44px] py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Simular Confirmación SPEI (Sandbox)
                    </button>
                  )}
                </div>
              ) : (
                <form onSubmit={handleGenerarSpei} className="space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed bg-[#F8FAFC] p-3.5 rounded-xl border border-slate-200">
                    Genera una <strong>CLABE interbancaria única de BBVA</strong> para realizar la transferencia desde cualquier banco sin comisiones altas de tarjeta. Al acreditarse el SPEI, el pago se concilia automáticamente.
                  </p>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] py-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Landmark className="w-4 h-4 text-amber-400" />}
                    {loading ? 'Generando CLABE BBVA...' : 'Generar CLABE SPEI BBVA'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
