import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, MessageCircle, CheckCircle2, Landmark, ShieldCheck } from 'lucide-react';
import api from '../api';
import { buildWhatsAppUrl, getStoredReferralCode, resolveReferralAdvisor } from '../utils/referral';
import CorporateFooter from './CorporateFooter';

export function SimuladorHipotecarioSection({ initialValor = 3500000, initialPropiedadId = null, advisor: propAdvisor = null }) {
  const [valorPropiedad, setValorPropiedad] = useState(initialValor);
  const [enganche, setEnganche] = useState(Math.round(initialValor * 0.2));
  const [plazoAnos, setPlazoAnos] = useState(20);
  const [tipoCredito, setTipoCredito] = useState('BANCARIO');
  const [tasaAnual, setTasaAnual] = useState(10.5);
  const [advisor, setAdvisor] = useState(propAdvisor);

  const [solForm, setSolForm] = useState({
    nombre_solicitante: '',
    telefono_whatsapp: '',
    correo: '',
    ingreso_mensual_comprobable: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [sentResult, setSentResult] = useState(null);

  useEffect(() => {
    if (initialValor && initialValor > 0) {
      setValorPropiedad(initialValor);
      setEnganche(Math.round(initialValor * 0.2));
    }
  }, [initialValor]);

  useEffect(() => {
    api
      .get('/hipotecarios/config')
      .then((res) => {
        if (res.data?.tasa_estimada_anual) setTasaAnual(Number(res.data.tasa_estimada_anual));
      })
      .catch(() => {});
    if (!propAdvisor) {
      resolveReferralAdvisor().then(setAdvisor);
    }
  }, [propAdvisor]);

  const { montoPrestamo, mensualidad, ingresoSugerido } = useMemo(() => {
    const P = Math.max(0, Number(valorPropiedad || 0) - Number(enganche || 0));
    const n = Number(plazoAnos || 20) * 12;
    const i = Number(tasaAnual || 0) / 100 / 12;
    const m = P <= 0 || n <= 0 ? 0 : i > 0 ? (P * i) / (1 - Math.pow(1 + i, -n)) : P / n;
    return {
      montoPrestamo: P,
      mensualidad: Math.round(m),
      ingresoSugerido: Math.round(m * 3),
    };
  }, [valorPropiedad, enganche, plazoAnos, tasaAnual]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await api.post('/hipotecarios/solicitudes', {
        propiedad_id: initialPropiedadId || null,
        nombre_solicitante: solForm.nombre_solicitante,
        telefono_whatsapp: solForm.telefono_whatsapp,
        correo: solForm.correo,
        tipo_credito: tipoCredito,
        valor_propiedad: valorPropiedad,
        enganche_disponible: enganche,
        plazo_anos: plazoAnos,
        ingreso_mensual_comprobable: solForm.ingreso_mensual_comprobable || ingresoSugerido,
        tasa_estimada_anual: tasaAnual,
        codigo_referido: getStoredReferralCode(),
      });
      setSentResult(res.data);
    } catch (err) {
      alert(err.response?.data?.error || 'Error al enviar solicitud hipotecaria');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappHref = buildWhatsAppUrl(
    sentResult?.asesor?.whatsapp_numero || advisor?.whatsapp_numero,
    `Hola${advisor ? ' ' + advisor.nombre : ''}, acabo de simular un crédito ${tipoCredito} por $${montoPrestamo.toLocaleString('es-MX')} MXN a ${plazoAnos} años (mensualidad aprox. $${mensualidad.toLocaleString('es-MX')} MXN) y solicito precalificación.`
  );

  return (
    <section id="hipotecarios" className="bg-[#0F172A] text-white py-16 lg:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
        <div className="max-w-2xl space-y-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-400">
            <Landmark className="w-4 h-4" /> Préstamos Hipotecarios
          </span>
          <h2 className="font-['Plus_Jakarta_Sans'] text-3xl sm:text-4xl font-bold tracking-tight">
            Simulador y Precalificación Hipotecaria
          </h2>
          <p className="text-sm text-slate-300">
            Calcula tu mensualidad estimada (Bancario, Infonavit, Fovissste o Cofinavit) y recibe asesoría sin costo.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Simulador */}
          <div className="lg:col-span-7 bg-[#1E293B] border border-slate-700/80 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
                  Valor de la Propiedad (MXN)
                </label>
                <input
                  type="number"
                  min="300000"
                  step="50000"
                  value={valorPropiedad}
                  onChange={(e) => setValorPropiedad(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-[#0F172A] border border-slate-700 text-white font-bold tabular-nums focus:outline-none focus:border-amber-400"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1.5">
                  Enganche Disponible (MXN)
                </label>
                <input
                  type="number"
                  min="0"
                  step="25000"
                  value={enganche}
                  onChange={(e) => setEnganche(Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl bg-[#0F172A] border border-slate-700 text-white font-bold tabular-nums focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1.5">Tipo de Crédito</label>
                <select
                  value={tipoCredito}
                  onChange={(e) => setTipoCredito(e.target.value)}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#0F172A] border border-slate-700 text-white text-sm font-semibold"
                >
                  <option value="BANCARIO">Bancario</option>
                  <option value="INVERSIONISTA">Inversionista Privado (Persona Física)</option>
                  <option value="INFONAVIT">Infonavit</option>
                  <option value="FOVISSSTE">Fovissste</option>
                  <option value="COFINAVIT">Cofinavit</option>
                  <option value="APOYO_INFONAVIT">Apoyo Infonavit</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1.5">Plazo</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 10, 15, 20].map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => setPlazoAnos(yr)}
                      className={`py-3 rounded-xl text-xs font-bold transition-all ${
                        plazoAnos === yr
                          ? 'bg-amber-500 text-[#0F172A]'
                          : 'bg-[#0F172A] text-slate-300 border border-slate-700'
                      }`}
                    >
                      {yr}a
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-slate-300 mb-1.5">Tasa Anual (%)</label>
                <input
                  type="number"
                  step="0.1"
                  value={tasaAnual}
                  onChange={(e) => setTasaAnual(Number(e.target.value))}
                  className="w-full px-3.5 py-3 rounded-xl bg-[#0F172A] border border-slate-700 text-white font-bold tabular-nums"
                />
              </div>
            </div>

            {/* Resultados en tiempo real */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-700">
              <div className="p-4 rounded-xl bg-[#0F172A] border border-slate-700">
                <span className="text-[11px] uppercase text-slate-400 font-bold block">Monto del Préstamo</span>
                <span className="text-xl font-bold text-white tabular-nums">
                  ${montoPrestamo.toLocaleString('es-MX')}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-500/40">
                <span className="text-[11px] uppercase text-emerald-300 font-bold block">Mensualidad Estimada</span>
                <span className="text-xl font-bold text-emerald-400 tabular-nums">
                  ${mensualidad.toLocaleString('es-MX')}
                </span>
              </div>
              <div className="p-4 rounded-xl bg-[#0F172A] border border-slate-700">
                <span className="text-[11px] uppercase text-slate-400 font-bold block">Ingreso Sugerido</span>
                <span className="text-xl font-bold text-amber-400 tabular-nums">
                  ${ingresoSugerido.toLocaleString('es-MX')}
                </span>
              </div>
            </div>
          </div>

          {/* Formulario Precalificación */}
          <div className="lg:col-span-5 bg-white text-[#0F172A] rounded-2xl p-6 sm:p-8 shadow-xl space-y-4">
            <h3 className="font-['Plus_Jakarta_Sans'] text-xl font-bold flex items-center gap-2">
              <Calculator className="w-5 h-5 text-amber-600" />
              Solicitar Precalificación
            </h3>

            {sentResult ? (
              <div className="p-5 rounded-2xl bg-[#ECFDF5] border border-emerald-200 space-y-3">
                <div className="flex items-center gap-2 text-[#059669] font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  <span>Solicitud {sentResult.solicitud?.folio_credito} registrada</span>
                </div>
                <p className="text-xs text-slate-600">
                  Un especialista hipotecario revisará tu perfilamiento. También puedes enviar tu simulación por WhatsApp ahora mismo.
                </p>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm"
                >
                  <MessageCircle className="w-4 h-4" /> Enviar Simulación por WhatsApp
                </a>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 text-sm">
                <input
                  type="text"
                  required
                  placeholder="Nombre completo *"
                  value={solForm.nombre_solicitante}
                  onChange={(e) => setSolForm({ ...solForm, nombre_solicitante: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
                <input
                  type="tel"
                  required
                  placeholder="Teléfono / WhatsApp *"
                  value={solForm.telefono_whatsapp}
                  onChange={(e) => setSolForm({ ...solForm, telefono_whatsapp: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
                <input
                  type="email"
                  required
                  placeholder="Correo electrónico *"
                  value={solForm.correo}
                  onChange={(e) => setSolForm({ ...solForm, correo: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
                <input
                  type="number"
                  placeholder="Ingreso mensual comprobable (MXN)"
                  value={solForm.ingreso_mensual_comprobable}
                  onChange={(e) => setSolForm({ ...solForm, ingreso_mensual_comprobable: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[44px] py-3.5 rounded-xl bg-[#0F172A] hover:bg-amber-600 text-white font-bold text-sm transition-colors"
                >
                  {submitting ? 'Enviando solicitud...' : 'Solicitar Precalificación / Asesoría'}
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full min-h-[44px] py-3 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm"
                >
                  <MessageCircle className="w-4 h-4" /> Hablar por WhatsApp
                </a>
                <p className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#059669]" />
                  Cálculo informativo sujeto a evaluación de la institución financiera.
                </p>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export default function HipotecariosPublico() {
  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col">
      <div className="flex-1">
        <SimuladorHipotecarioSection />
      </div>
      <CorporateFooter />
    </div>
  );
}
