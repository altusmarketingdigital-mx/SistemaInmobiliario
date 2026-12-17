import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  ArrowRight,
  Trees,
  ShieldCheck,
  Sparkles,
  MessageCircle,
  Building2,
  Compass,
  CheckCircle2,
} from 'lucide-react';
import api from '../api';
import { resolveReferralAdvisor, buildWhatsAppUrl, getStoredReferralCode } from '../utils/referral';
import CorporateFooter from './CorporateFooter';
import PropiedadesPublicas from './PropiedadesPublicas';
import { SimuladorHipotecarioSection } from './HipotecariosPublico';

export default function ProjectList() {
  const [desarrollos, setDesarrollos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('TODOS');
  const [advisor, setAdvisor] = useState(null);
  const [leadTab, setLeadTab] = useState('INVERSIONISTA');
  const [simValor, setSimValor] = useState(3500000);
  const [simPropId, setSimPropId] = useState(null);
  const [leadForm, setLeadForm] = useState({ nombre: '', telefono: '', email: '', mensaje: '', desarrollo_id: '' });
  const [leadSent, setLeadSent] = useState('');

  useEffect(() => {
    resolveReferralAdvisor().then(setAdvisor);
    const fetchDesarrollos = async () => {
      try {
        const response = await api.get('/desarrollos');
        setDesarrollos(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error al cargar desarrollos:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchDesarrollos();
  }, []);

  const filtered = desarrollos.filter((d) => (filtro === 'TODOS' ? true : d.estatus === filtro));
  const featured = desarrollos[0] || null;

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/desarrollos/leads', {
        ...leadForm,
        tipo_lead: leadTab,
        codigo_referido_usado: getStoredReferralCode(),
      });
      setLeadSent('¡Solicitud registrada! Nuestro equipo o tu asesor asignado te contactará pronto.');
      setLeadForm({ nombre: '', telefono: '', email: '', mensaje: '', desarrollo_id: '' });
    } catch (err) {
      alert(err.response?.data?.error || 'Error al enviar solicitud.');
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#F8FAFC] text-[#0F172A] font-['Inter'] selection:bg-amber-500/20">
      {/* HERO SECTION DE IMPACTO VISUAL (MIDNIGHT NAVY + CHAMPAGNE GOLD) */}
      <section className="relative w-full overflow-hidden bg-[#0F172A] text-white">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-20"
          style={{ backgroundImage: "url('/planos/barra-navidad.png')" }}
        ></div>
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#0F172A]/95 to-[#1E293B]/90"></div>
        <div className="absolute -top-32 -right-32 w-96 h-96 bg-amber-500/15 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-semibold tracking-wider uppercase">
                <Sparkles className="w-3.5 h-3.5" /> Invertickets SAPI · Real Estate
              </span>
              {advisor && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Asesor: {advisor.nombre}
                </span>
              )}
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-['Plus_Jakarta_Sans'] font-bold tracking-tight leading-[1.08] text-white">
              Patrimonio inmobiliario con{' '}
              <span className="text-amber-400">precisión financiera</span> y plusvalía real.
            </h1>

            <p className="text-slate-300 text-base sm:text-lg max-w-2xl leading-relaxed">
              Explora nuestros desarrollos estratégicos, visualiza lotes disponibles en planos interactivos con capas satelitales KML y estructura alianzas de aportación de tierra.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#desarrollos"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('desarrollos')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-7 py-3.5 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0F172A] font-bold text-sm transition-all shadow-md"
              >
                Explorar Desarrollos <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#contacto"
                onClick={(e) => {
                  e.preventDefault();
                  setLeadTab('APORTANTE');
                  document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-2 px-6 py-3.5 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold text-sm transition-all"
              >
                Aporta tu Propiedad
              </a>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/10 max-w-lg tabular-nums">
              <div>
                <span className="block text-2xl sm:text-3xl font-['Plus_Jakarta_Sans'] font-bold text-white">
                  {desarrollos.length}
                </span>
                <span className="text-xs text-slate-400">Desarrollos activos</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Plus_Jakarta_Sans'] font-bold text-emerald-400">
                  {desarrollos.reduce((acc, d) => acc + (d.total_lotes || 0), 0)}+
                </span>
                <span className="text-xs text-slate-400">Lotes trazados</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Plus_Jakarta_Sans'] font-bold text-amber-400">
                  100%
                </span>
                <span className="text-xs text-slate-400">Digital &amp; KML</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md p-4 border border-white/15 shadow-2xl">
              <div className="aspect-[16/10] rounded-xl overflow-hidden bg-slate-900 relative">
                <img
                  src="/planos/barra-navidad.png"
                  alt="Masterplan Invertickets SAPI"
                  className="w-full h-full object-cover opacity-90"
                />
                <div className="absolute top-3 left-3 bg-[#0F172A]/90 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/15 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span className="text-[11px] font-semibold text-white uppercase tracking-wider">
                    Visor Dual SVG + KML
                  </span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between px-1">
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                    {featured?.municipio_estado || 'Ameca, Jalisco'}
                  </span>
                  <h2 className="text-lg font-['Plus_Jakarta_Sans'] font-bold text-white">
                    {featured?.nombre || 'Bosques del Águila'}
                  </h2>
                </div>
                {featured && (
                  <Link
                    to={`/desarrollos/${featured.slug}`}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0F172A] text-xs font-bold transition-colors"
                  >
                    Abrir Mapa
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATÁLOGO DE LUJO DE DESARROLLOS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-20" id="desarrollos">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600 block mb-2">
              Portafolio Exclusivo
            </span>
            <h2 className="text-3xl md:text-4xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A] tracking-tight mb-2">
              Desarrollos en Comercialización
            </h2>
            <p className="text-slate-500 text-base max-w-2xl">
              Disponibilidad en tiempo real, amenidades premium y planos lotificados listos para cotizar.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200 shadow-xs self-start">
            {['TODOS', 'ACTIVO', 'PREVENTA'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFiltro(tab)}
                className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                  filtro === tab ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
                }`}
              >
                {tab === 'TODOS' ? 'Todos' : tab === 'ACTIVO' ? 'Activos' : 'Preventa'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[1, 2].map((s) => (
              <div key={s} className="bg-white rounded-2xl border border-slate-200 p-6 h-96 animate-pulse">
                <div className="h-48 bg-slate-200 rounded-xl mb-4"></div>
                <div className="h-6 bg-slate-200 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-slate-100 rounded w-3/4"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((dev) => {
              const dispPct =
                dev.total_lotes > 0 ? Math.round((dev.disponibles * 100) / dev.total_lotes) : 100;
              return (
                <div
                  key={dev.id}
                  className="bg-white rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className="h-56 overflow-hidden relative bg-slate-100 border-b border-slate-200">
                      <img
                        src={dev.imagen_portada_url || '/planos/barra-navidad.png'}
                        alt={dev.nombre}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-4 left-4 flex gap-2">
                        <span className="bg-[#0F172A]/90 text-white px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wide">
                          {dev.estatus}
                        </span>
                        <span className="bg-amber-500 text-[#0F172A] px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide">
                          {dev.tipo_esquema}
                        </span>
                      </div>
                      <div className="absolute top-4 right-4 bg-[#ECFDF5] border border-emerald-200 px-3 py-1 rounded-full flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#059669]"></span>
                        <span className="text-[11px] font-bold text-[#059669] tabular-nums">
                          {dispPct}% Disponible
                        </span>
                      </div>
                    </div>

                    <div className="p-6 space-y-4">
                      <div>
                        <p className="inline-flex items-center gap-1.5 text-amber-600 font-semibold text-xs uppercase tracking-wider mb-1">
                          <MapPin className="w-3.5 h-3.5" /> {dev.municipio_estado || dev.ubicacion}
                        </p>
                        <h3 className="text-2xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
                          {dev.nombre}
                        </h3>
                      </div>

                      <p className="text-slate-600 text-sm leading-relaxed line-clamp-2">
                        {dev.descripcion_corta}
                      </p>

                      {Array.isArray(dev.amenidades) && dev.amenidades.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {dev.amenidades.slice(0, 3).map((am, i) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs font-medium text-slate-700"
                            >
                              <Trees className="w-3 h-3 text-[#059669]" /> {am.split('(')[0].trim()}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-600 tabular-nums">
                      {dev.total_lotes > 0
                        ? `${dev.disponibles} de ${dev.total_lotes} lotes disponibles`
                        : `${dev.superficie_total_has || 70} hectáreas · Preventa`}
                    </span>
                    <div className="flex items-center gap-2">
                      <a
                        href={buildWhatsAppUrl(
                          advisor?.whatsapp_numero,
                          `Hola${advisor ? ' ' + advisor.nombre : ''}, me interesa información de ${dev.nombre}.`
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                      </a>
                      <Link
                        to={`/desarrollos/${dev.slug}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
                      >
                        Ver Plano <Compass className="w-3.5 h-3.5 text-amber-400" />
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* PROPIEDADES EN VENTA Y RENTA */}
      <PropiedadesPublicas
        advisor={advisor}
        onSimularCredito={(valor, propId) => {
          setSimValor(valor);
          setSimPropId(propId);
          document.getElementById('hipotecarios')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      {/* SIMULADOR Y PRECALIFICACIÓN HIPOTECARIA */}
      <SimuladorHipotecarioSection initialValor={simValor} initialPropiedadId={simPropId} advisor={advisor} />

      {/* SECCIÓN CRM & CONVERSIÓN DIRECTA */}
      <section className="bg-white py-16 lg:py-20 border-t border-slate-200" id="contacto">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600 block">
              Invertickets SAPI
            </span>
            <h2 className="text-3xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A] tracking-tight leading-tight">
              Invierte, aporta tu tierra o únete a nuestra red comercial
            </h2>
            <p className="text-slate-600 text-sm leading-relaxed">
              Atención directa por WhatsApp o registro inmediato en nuestro CRM con seguimiento personalizado.
            </p>
            <div className="space-y-3 pt-2">
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-[#059669] shrink-0" />
                <span className="text-xs font-semibold text-slate-700">Certeza jurídica y contratos auditados</span>
              </div>
              <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center gap-3">
                <Building2 className="w-5 h-5 text-amber-600 shrink-0" />
                <span className="text-xs font-semibold text-slate-700">Esquemas propios, solo venta y aportación</span>
              </div>
              <a
                href={buildWhatsAppUrl(
                  advisor?.whatsapp_numero,
                  `Hola${advisor ? ' ' + advisor.nombre : ''}, solicito información sobre Invertickets SAPI.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3.5 min-h-[44px] rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp Directo {advisor ? `(${advisor.nombre})` : ''}
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#F8FAFC] rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-sm">
            <div className="flex flex-wrap gap-2 mb-6 bg-white p-1.5 rounded-xl border border-slate-200">
              {[
                { id: 'INVERSIONISTA', label: 'Quiero Invertir' },
                { id: 'APORTANTE', label: 'Aporta tu Terreno' },
                { id: 'ASESOR', label: 'Únete como Asesor' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setLeadTab(t.id);
                    setLeadSent('');
                  }}
                  className={`flex-1 py-2.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                    leadTab === t.id ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {leadSent && (
              <div className="mb-5 p-4 rounded-xl bg-[#ECFDF5] border border-emerald-200 text-[#059669] text-sm font-semibold">
                {leadSent}
              </div>
            )}

            <form className="space-y-4" onSubmit={handleLeadSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={leadForm.nombre}
                  onChange={(e) => setLeadForm({ ...leadForm, nombre: e.target.value })}
                  placeholder="Nombre Completo"
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
                <input
                  type="tel"
                  value={leadForm.telefono}
                  onChange={(e) => setLeadForm({ ...leadForm, telefono: e.target.value })}
                  placeholder="Teléfono / WhatsApp"
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="email"
                  value={leadForm.email}
                  onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                  placeholder="Correo Electrónico"
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
                <select
                  value={leadForm.desarrollo_id}
                  onChange={(e) => setLeadForm({ ...leadForm, desarrollo_id: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0F172A]"
                >
                  <option value="">Desarrollo de interés (Opcional)</option>
                  {desarrollos.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows="3"
                value={leadForm.mensaje}
                onChange={(e) => setLeadForm({ ...leadForm, mensaje: e.target.value })}
                placeholder="Cuéntanos qué buscas o los detalles de tu predio..."
                className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#0F172A] resize-none"
              ></textarea>
              <button
                type="submit"
                className="w-full min-h-[44px] bg-[#0F172A] hover:bg-amber-600 text-white font-bold text-sm py-3.5 rounded-xl transition-colors shadow-sm"
              >
                Enviar Solicitud
              </button>
            </form>
          </div>
        </div>
      </section>

      <CorporateFooter
        desarrollos={desarrollos}
        advisor={advisor}
        onSelectLeadTab={(tab) => {
          setLeadTab(tab);
          setLeadSent('');
        }}
      />
    </div>
  );
}
