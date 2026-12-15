import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { resolveReferralAdvisor, buildWhatsAppUrl, getStoredReferralCode } from '../utils/referral';

export default function ProjectList() {
  const [desarrollos, setDesarrollos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('TODOS');
  const [advisor, setAdvisor] = useState(null);
  const [leadTab, setLeadTab] = useState('INVERSIONISTA'); // INVERSIONISTA | APORTANTE | ASESOR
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

  const filtered = desarrollos.filter((d) => {
    if (filtro === 'TODOS') return true;
    return d.estatus === filtro;
  });

  const featured = desarrollos[0] || null;

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.post('/desarrollos/leads', {
        ...leadForm,
        tipo_lead: leadTab,
        codigo_referido_usado: getStoredReferralCode(),
      });
      setLeadSent('¡Registro enviado! Un asesor se pondrá en contacto contigo.');
      setLeadForm({ nombre: '', telefono: '', email: '', mensaje: '', desarrollo_id: '' });
    } catch (err) {
      alert(err.response?.data?.error || 'Error al enviar solicitud.');
    }
  };

  return (
    <div className="w-full min-h-screen bg-white text-stone-900 font-['Plus_Jakarta_Sans'] selection:bg-[#b91c1c]/15">
      {/* HERO INSTITUCIONAL INVERTICKETS SAPI */}
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-white via-[#FAFAFA] to-white border-b border-stone-200/70">
        <div className="absolute top-0 right-0 w-[45%] h-[80%] bg-red-50/40 blur-[120px] rounded-full pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-6 py-14 lg:py-20 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-stone-200 bg-white shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#b91c1c] animate-pulse"></span>
              <span className="text-stone-700 text-[11px] font-bold tracking-[0.18em] uppercase">
                Invertickets SAPI · Ecosistema Inmobiliario
              </span>
            </div>

            {advisor && (
              <div className="inline-flex items-center gap-2 ml-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                Atendido por: <strong>{advisor.nombre}</strong>
              </div>
            )}

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-['Outfit'] font-black text-stone-900 tracking-tight leading-[1.06]">
              Inversión inteligente y{' '}
              <span className="text-[#b91c1c]">desarrollos</span> de alto valor.
            </h1>

            <p className="text-stone-500 text-base sm:text-lg max-w-xl leading-relaxed font-medium">
              Comercializamos desarrollos inmobiliarios estratégicos y estructuramos alianzas de aportación de tierra con trazabilidad digital en tiempo real.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#desarrollos"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('desarrollos')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-7 py-3.5 rounded-full bg-stone-900 hover:bg-[#b91c1c] text-white font-bold text-sm transition-all shadow-md"
              >
                Explorar Desarrollos
              </a>
              <a
                href="#contacto"
                onClick={(e) => {
                  e.preventDefault();
                  setLeadTab('APORTANTE');
                  document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-6 py-3.5 rounded-full bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 font-bold text-sm transition-all shadow-xs"
              >
                Aporta tu Terreno
              </a>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-stone-200/80 max-w-lg">
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-stone-900">
                  {desarrollos.length}
                </span>
                <span className="text-xs font-medium text-stone-500">Desarrollos activos</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-stone-900">
                  {desarrollos.reduce((acc, d) => acc + (d.total_lotes || 0), 0)}+
                </span>
                <span className="text-xs font-medium text-stone-500">Lotes trazados</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-[#b91c1c]">100%</span>
                <span className="text-xs font-medium text-stone-500">Digital &amp; KML</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative rounded-[2rem] bg-white p-4 sm:p-5 border border-stone-200/90 shadow-[0_20px_50px_rgba(0,0,0,0.06)]">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#FAFAFA] border border-stone-200/60 relative">
                <img
                  src="/planos/barra-navidad.png"
                  alt="Masterplan Invertickets SAPI"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute top-3.5 left-3.5 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-stone-200/80 shadow-xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[11px] font-bold text-stone-800 uppercase tracking-wider">
                    Visor Dual SVG + KML Satelital
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between px-2">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-widest text-[#b91c1c]">
                    {featured?.municipio_estado || 'Jalisco, México'}
                  </span>
                  <h2 className="text-lg font-['Outfit'] font-extrabold text-stone-900">
                    {featured?.nombre || 'Bosques del Águila'}
                  </h2>
                </div>
                {featured && (
                  <Link
                    to={`/desarrollos/${featured.slug}`}
                    className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-[#b91c1c] text-white text-xs font-bold transition-colors"
                  >
                    Explorar Mapa
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CATÁLOGO DINÁMICO DE DESARROLLOS */}
      <section className="max-w-7xl mx-auto px-6 py-20" id="desarrollos">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b91c1c] block mb-2">
              Portafolio Invertickets SAPI
            </span>
            <h2 className="text-3xl md:text-5xl font-['Outfit'] font-black text-stone-900 tracking-tight mb-3">
              Desarrollos en Comercialización
            </h2>
            <p className="text-stone-500 text-base md:text-lg max-w-2xl font-medium">
              Consulta amenidades, planos interactivos por etapas, capas georreferenciadas KML y disponibilidad en vivo.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#FAFAFA] p-1.5 rounded-2xl border border-stone-200 self-start">
            {['TODOS', 'ACTIVO', 'PREVENTA'].map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFiltro(tab)}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                  filtro === tab
                    ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                    : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                {tab === 'TODOS' ? 'Todos' : tab === 'ACTIVO' ? 'Activos' : 'Preventa'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-24">
            <div className="w-12 h-12 border-4 border-stone-200 border-t-[#b91c1c] rounded-full animate-spin"></div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filtered.map((dev) => {
              const dispPct =
                dev.total_lotes > 0 ? Math.round((dev.disponibles * 100) / dev.total_lotes) : 100;
              return (
                <Link
                  to={`/desarrollos/${dev.slug}`}
                  key={dev.id}
                  className="group block bg-white rounded-[2rem] overflow-hidden border border-stone-200/90 hover:border-stone-300 shadow-[0_6px_24px_rgba(0,0,0,0.04)] hover:shadow-[0_20px_44px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1"
                >
                  <div className="h-60 overflow-hidden relative bg-[#F5F5F4] border-b border-stone-100">
                    <img
                      src={dev.imagen_portada_url || '/planos/barra-navidad.png'}
                      alt={dev.nombre}
                      className="w-full h-full object-cover transform transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute top-4 left-4 flex gap-2">
                      <span className="bg-white/95 backdrop-blur-md border border-stone-200 px-3 py-1 rounded-full text-[11px] font-bold text-stone-800 uppercase">
                        {dev.estatus}
                      </span>
                      <span className="bg-stone-900/90 text-white px-3 py-1 rounded-full text-[11px] font-bold uppercase">
                        {dev.tipo_esquema}
                      </span>
                    </div>
                    <div className="absolute top-4 right-4 bg-white/95 px-3.5 py-1.5 rounded-full border border-stone-200 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                      <span className="text-[11px] font-bold text-stone-800">
                        {dispPct}% Disponible
                      </span>
                    </div>
                  </div>

                  <div className="p-7 space-y-4">
                    <div>
                      <p className="text-[#b91c1c] font-bold text-[11px] tracking-[0.16em] uppercase mb-1">
                        {dev.municipio_estado || dev.ubicacion}
                      </p>
                      <h3 className="text-2xl font-['Outfit'] font-extrabold text-stone-900 group-hover:text-[#b91c1c] transition-colors">
                        {dev.nombre}
                      </h3>
                    </div>

                    <p className="text-stone-500 text-sm leading-relaxed line-clamp-2 font-medium">
                      {dev.descripcion_corta}
                    </p>

                    {Array.isArray(dev.amenidades) && dev.amenidades.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {dev.amenidades.slice(0, 3).map((am, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-lg bg-[#FAFAFA] border border-stone-200 text-[11px] font-semibold text-stone-600"
                          >
                            {am.split('(')[0].trim()}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-500">
                        {dev.total_lotes > 0
                          ? `${dev.disponibles} de ${dev.total_lotes} lotes disponibles`
                          : `${dev.superficie_total_has || 70} hectáreas · Preventa`}
                      </span>
                      <span className="text-stone-900 font-bold text-sm group-hover:text-[#b91c1c]">
                        Ver Desarrollo →
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* SECCIÓN CRM: INVERSIONISTAS, APORTA TU TERRENO Y ÚNETE COMO ASESOR */}
      <section className="bg-[#FAFAFA] py-20 border-t border-stone-200/80" id="contacto">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 space-y-5">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b91c1c] block">
              Alianzas &amp; Comercialización
            </span>
            <h2 className="text-4xl font-['Outfit'] font-black text-stone-900 tracking-tight leading-tight">
              Inversión, Aportación de Tierra o Red Comercial
            </h2>
            <p className="text-stone-500 text-base leading-relaxed font-medium">
              Selecciona tu perfil para recibir atención directa de nuestro equipo o de tu asesor asignado.
            </p>
            <div className="space-y-3 pt-2">
              <a
                href={buildWhatsAppUrl(
                  advisor?.whatsapp_numero,
                  `Hola${advisor ? ' ' + advisor.nombre : ''}, solicito información sobre los desarrollos de Invertickets SAPI.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-colors shadow-sm"
              >
                Chatear por WhatsApp {advisor ? `con ${advisor.nombre}` : 'Directo'}
              </a>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.05)] p-8 border border-stone-200/80">
            <div className="flex flex-wrap gap-2 mb-6 bg-[#FAFAFA] p-1.5 rounded-2xl border border-stone-200">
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
                  className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all ${
                    leadTab === t.id ? 'bg-stone-900 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {leadSent && (
              <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold">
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
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#b91c1c]"
                  required
                />
                <input
                  type="tel"
                  value={leadForm.telefono}
                  onChange={(e) => setLeadForm({ ...leadForm, telefono: e.target.value })}
                  placeholder="Teléfono / WhatsApp"
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#b91c1c]"
                  required
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="email"
                  value={leadForm.email}
                  onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
                  placeholder="Correo Electrónico"
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#b91c1c]"
                  required
                />
                <select
                  value={leadForm.desarrollo_id}
                  onChange={(e) => setLeadForm({ ...leadForm, desarrollo_id: e.target.value })}
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#b91c1c]"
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
                placeholder={
                  leadTab === 'APORTANTE'
                    ? 'Ubicación, hectáreas aproximadas y estatus legal de tu predio...'
                    : leadTab === 'ASESOR'
                    ? 'Cuéntanos tu experiencia comercial inmobiliaria...'
                    : 'Me interesa conocer disponibilidad y financiamiento...'
                }
                className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#b91c1c] resize-none"
              ></textarea>
              <button
                type="submit"
                className="w-full bg-[#b91c1c] hover:bg-red-800 text-white font-bold text-sm py-3.5 rounded-xl transition-colors"
              >
                Enviar Solicitud ({leadTab === 'APORTANTE' ? 'Aportación' : leadTab === 'ASESOR' ? 'Red de Asesores' : 'Información'})
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-stone-200 py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-stone-500 md:pr-24">
          <p>&copy; {new Date().getFullYear()} Invertickets SAPI · 1K6 Constructora e Inmobiliaria.</p>
          <div className="flex items-center gap-6">
            <Link to="/proyecto/1" className="hover:text-[#b91c1c]">Demo Barra de Navidad</Link>
            <Link to="/admin" className="font-bold text-stone-800 hover:text-[#b91c1c]">Portal Administrativo</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
