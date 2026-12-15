import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function ProjectList() {
  const [proyectos, setProyectos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('todos');

  useEffect(() => {
    const fetchProyectos = async () => {
      try {
        const response = await api.get('/proyectos');
        setProyectos(Array.isArray(response.data) ? response.data : []);
      } catch (error) {
        console.error('Error al cargar los proyectos:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchProyectos();
  }, []);

  const featuredProject = proyectos[0] || null;

  return (
    <div className="w-full min-h-screen bg-white text-stone-900 font-['Plus_Jakarta_Sans'] selection:bg-[#b91c1c]/15">
      {/* EDITORIAL LUXURY HERO */}
      <section className="relative w-full overflow-hidden bg-gradient-to-b from-white via-[#FAFAFA] to-white border-b border-stone-200/70">
        <div className="absolute top-0 right-0 w-[45%] h-[80%] bg-red-50/40 blur-[120px] rounded-full pointer-events-none"></div>

        <div className="max-w-7xl mx-auto px-6 py-16 lg:py-24 relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          {/* LEFT COPY */}
          <div className="lg:col-span-6 space-y-7">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-stone-200 bg-white shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#b91c1c] animate-pulse"></span>
              <span className="text-stone-700 text-[11px] font-bold tracking-[0.18em] uppercase">
                Arquitectura &amp; Inversión Patrimonial
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-['Outfit'] font-black text-stone-900 tracking-tight leading-[1.06]">
              Construye tu futuro con{' '}
              <span className="text-[#b91c1c]">precisión</span> y plusvalía.
            </h1>

            <p className="text-stone-500 text-base sm:text-lg max-w-xl leading-relaxed font-medium">
              Explora nuestros desarrollos exclusivos, consulta disponibilidad en tiempo real sobre planos interactivos y elige el lote ideal con total certeza jurídica.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#desarrollos"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('desarrollos')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="px-7 py-3.5 rounded-full bg-stone-900 hover:bg-[#b91c1c] text-white font-bold text-sm transition-all shadow-md active:scale-95"
              >
                Explorar Desarrollos
              </a>
              {featuredProject && (
                <Link
                  to={`/proyecto/${featuredProject.id}`}
                  className="px-6 py-3.5 rounded-full bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 font-bold text-sm transition-all shadow-xs"
                >
                  Ver Plano Interactivo →
                </Link>
              )}
            </div>

            {/* MINIMAL STATS */}
            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-stone-200/80 max-w-lg">
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-stone-900">615+</span>
                <span className="text-xs font-medium text-stone-500">Lotes disponibles</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-stone-900">34</span>
                <span className="text-xs font-medium text-stone-500">Manzanas trazadas</span>
              </div>
              <div>
                <span className="block text-2xl sm:text-3xl font-['Outfit'] font-black text-[#b91c1c]">100%</span>
                <span className="text-xs font-medium text-stone-500">Certeza jurídica</span>
              </div>
            </div>
          </div>

          {/* RIGHT SHOWCASE CARD */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[2rem] bg-white p-4 sm:p-5 border border-stone-200/90 shadow-[0_20px_50px_rgba(0,0,0,0.06)]">
              <div className="aspect-[16/10] rounded-2xl overflow-hidden bg-[#FAFAFA] border border-stone-200/60 relative">
                <img
                  src="/planos/barra-navidad.png"
                  alt="Planta de Lotificación Barra de Navidad"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-stone-900/20 via-transparent to-transparent pointer-events-none"></div>
                <div className="absolute top-3.5 left-3.5 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-stone-200/80 shadow-xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-[11px] font-bold text-stone-800 uppercase tracking-wider">
                    Masterplan Interactivo
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between px-2">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-widest text-[#b91c1c]">
                    {featuredProject?.ubicacion || 'Barra de Navidad, Jalisco'}
                  </span>
                  <h2 className="text-lg font-['Outfit'] font-extrabold text-stone-900">
                    {featuredProject?.nombre || 'Barra de Navidad'}
                  </h2>
                </div>
                {featuredProject && (
                  <Link
                    to={`/proyecto/${featuredProject.id}`}
                    className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-[#b91c1c] text-white text-xs font-bold transition-colors"
                  >
                    Abrir Mapa
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* VALUE PILLARS */}
      <section className="bg-[#FAFAFA] border-b border-stone-200/70 py-14">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b91c1c] flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
            </div>
            <h3 className="font-['Outfit'] font-bold text-stone-900 text-lg mb-1.5">Planos en Tiempo Real</h3>
            <p className="text-stone-500 text-sm leading-relaxed">
              Consulta medidas exactas, colindancias, superficie en m² y disponibilidad al instante desde cualquier dispositivo.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b91c1c] flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
              </svg>
            </div>
            <h3 className="font-['Outfit'] font-bold text-stone-900 text-lg mb-1.5">Plusvalía Estratégica</h3>
            <p className="text-stone-500 text-sm leading-relaxed">
              Desarrollos planeados en zonas de alto crecimiento costero y urbano para maximizar el retorno de tu inversión.
            </p>
          </div>
          <div className="bg-white rounded-2xl p-6 border border-stone-200/80 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b91c1c] flex items-center justify-center mb-4">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
            </div>
            <h3 className="font-['Outfit'] font-bold text-stone-900 text-lg mb-1.5">Respaldo y Asesoría</h3>
            <p className="text-stone-500 text-sm leading-relaxed">
              Acompañamiento personalizado desde la elección de tu lote hasta la escrituración y entrega.
            </p>
          </div>
        </div>
      </section>

      {/* PROJECTS SECTION */}
      <section className="max-w-7xl mx-auto px-6 py-20" id="desarrollos">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b91c1c] block mb-2">
              Portafolio Exclusivo
            </span>
            <h2 className="text-3xl md:text-5xl font-['Outfit'] font-black text-stone-900 tracking-tight mb-3">
              Desarrollos Activos
            </h2>
            <p className="text-stone-500 text-base md:text-lg max-w-xl font-medium">
              Selecciona el proyecto de tu interés para explorar la distribución de lotes, medidas y disponibilidad.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-[#FAFAFA] p-1.5 rounded-2xl border border-stone-200 self-start">
            <button
              type="button"
              onClick={() => setFiltro('todos')}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                filtro === 'todos'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => setFiltro('preventa')}
              className={`px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                filtro === 'preventa'
                  ? 'bg-white text-stone-900 shadow-xs border border-stone-200/80'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Preventa
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-28">
            <div className="w-12 h-12 border-4 border-stone-200 border-t-[#b91c1c] rounded-full animate-spin"></div>
          </div>
        ) : proyectos.length === 0 ? (
          <div className="text-center py-24 bg-[#FAFAFA] rounded-3xl border border-stone-200/80">
            <h3 className="text-2xl font-bold text-stone-900 mb-2">Próximamente</h3>
            <p className="text-stone-500 font-medium">Nuevos desarrollos están siendo configurados. Vuelve pronto.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {proyectos.map((proyecto) => (
              <Link
                to={`/proyecto/${proyecto.id}`}
                key={proyecto.id}
                className="group block bg-white rounded-[2rem] overflow-hidden border border-stone-200/90 hover:border-stone-300 shadow-[0_6px_24px_rgba(0,0,0,0.04)] hover:shadow-[0_20px_44px_rgba(0,0,0,0.08)] transition-all duration-300 hover:-translate-y-1.5"
              >
                <div className="h-60 overflow-hidden relative bg-[#F5F5F4] border-b border-stone-100">
                  <img
                    src={proyecto.logotipo_url || '/planos/barra-navidad.png'}
                    alt={proyecto.nombre}
                    className="w-full h-full object-cover transform transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-stone-900/25 via-transparent to-transparent"></div>
                  <div className="absolute top-4 right-4 bg-white/95 backdrop-blur-md border border-stone-200/80 px-3.5 py-1.5 rounded-full flex items-center gap-2 shadow-xs">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[11px] font-bold text-stone-800 tracking-wide uppercase">Disponible</span>
                  </div>
                </div>

                <div className="p-7">
                  <p className="text-[#b91c1c] font-bold text-[11px] tracking-[0.16em] uppercase mb-2">
                    {proyecto.ubicacion}
                  </p>
                  <h3 className="text-2xl font-['Outfit'] font-extrabold text-stone-900 mb-2.5 group-hover:text-[#b91c1c] transition-colors">
                    {proyecto.nombre}
                  </h3>
                  <p className="text-stone-500 text-sm leading-relaxed mb-6 line-clamp-3 font-medium">
                    {proyecto.descripcion}
                  </p>

                  <div className="pt-5 border-t border-stone-100 flex items-center justify-between">
                    <span className="text-stone-900 font-bold text-sm">Explorar Plano Interactivo</span>
                    <span className="w-8 h-8 rounded-full bg-stone-100 group-hover:bg-[#b91c1c] text-stone-700 group-hover:text-white flex items-center justify-center transition-colors text-sm font-bold">
                      →
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* CONTACT SECTION */}
      <section className="bg-[#FAFAFA] py-20 border-t border-stone-200/80" id="contacto">
        <div className="max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5 space-y-6">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#b91c1c] block">
              Atención Personalizada
            </span>
            <h2 className="text-4xl font-['Outfit'] font-black text-stone-900 tracking-tight leading-tight">
              ¿Listo para invertir en tu próximo patrimonio?
            </h2>
            <p className="text-stone-500 text-base leading-relaxed font-medium">
              Déjanos tus datos y un asesor especializado te compartirá disponibilidad actualizada, planes de financiamiento y fichas técnicas.
            </p>
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-stone-200/80">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b91c1c] flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <span className="block text-xs font-bold text-stone-900">Oficinas Corporativas</span>
                  <span className="text-xs text-stone-500">Av. Américas 1500, Punto Sao Paulo, Piso 15, Guadalajara, Jal.</span>
                </div>
              </div>
              <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-white border border-stone-200/80">
                <div className="w-10 h-10 rounded-xl bg-red-50 text-[#b91c1c] flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <span className="block text-xs font-bold text-stone-900">Contacto Directo</span>
                  <span className="text-xs text-stone-500">contacto@1k6.com · +52 (33) 1234 5678</span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-3xl shadow-[0_12px_40px_rgba(0,0,0,0.05)] p-8 md:p-10 border border-stone-200/80">
            <form
              className="space-y-5"
              onSubmit={(e) => {
                e.preventDefault();
                alert('¡Mensaje enviado con éxito! Un asesor te contactará pronto.');
              }}
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">Nombre Completo</label>
                  <input
                    type="text"
                    placeholder="Ej. Juan Pérez"
                    className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#b91c1c] focus:bg-white transition-all"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-600">Teléfono (WhatsApp)</label>
                  <input
                    type="tel"
                    placeholder="Ej. 33 1234 5678"
                    className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#b91c1c] focus:bg-white transition-all"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-600">Correo Electrónico</label>
                <input
                  type="email"
                  placeholder="tu@correo.com"
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#b91c1c] focus:bg-white transition-all"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-stone-600">Mensaje (Opcional)</label>
                <textarea
                  rows="4"
                  placeholder="Me interesa conocer disponibilidad y precios..."
                  className="w-full bg-[#FAFAFA] border border-stone-200 rounded-xl px-4 py-3 text-sm text-stone-900 focus:outline-none focus:border-[#b91c1c] focus:bg-white transition-all resize-none"
                ></textarea>
              </div>
              <button
                type="submit"
                className="w-full bg-[#b91c1c] hover:bg-red-800 text-white font-bold text-sm py-4 rounded-xl active:scale-[0.99] transition-all shadow-md"
              >
                Enviar Mensaje
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-white border-t border-stone-200 pt-14 pb-8">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="text-3xl font-['Outfit'] font-black text-stone-900 tracking-tighter">1K6</span>
                <div className="flex flex-col leading-tight">
                  <span className="text-[10px] font-bold text-[#b91c1c] tracking-widest uppercase">Constructora</span>
                  <span className="text-[10px] font-bold text-stone-500 tracking-widest uppercase">&amp; Inmobiliaria</span>
                </div>
              </div>
              <p className="text-stone-500 text-sm leading-relaxed">
                Desarrollamos espacios exclusivos que garantizan plusvalía, diseño arquitectónico y certeza patrimonial.
              </p>
            </div>

            <div>
              <h4 className="font-['Outfit'] font-bold text-stone-900 mb-4 uppercase tracking-wider text-xs">Explorar</h4>
              <ul className="space-y-3 text-sm">
                <li><a href="#desarrollos" className="text-stone-500 hover:text-[#b91c1c] transition-colors">Todos los Proyectos</a></li>
                {featuredProject && (
                  <li><Link to={`/proyecto/${featuredProject.id}`} className="text-stone-500 hover:text-[#b91c1c] transition-colors">Mapa Interactivo</Link></li>
                )}
                <li><a href="#contacto" className="text-stone-500 hover:text-[#b91c1c] transition-colors">Agendar Asesoría</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-['Outfit'] font-bold text-stone-900 mb-4 uppercase tracking-wider text-xs">Contacto</h4>
              <ul className="space-y-3 text-sm text-stone-500">
                <li>Av. Américas 1500, Punto Sao Paulo, Piso 15, Guadalajara, Jal.</li>
                <li>+52 (33) 1234 5678</li>
                <li>contacto@1k6.com</li>
              </ul>
            </div>

            <div>
              <h4 className="font-['Outfit'] font-bold text-stone-900 mb-4 uppercase tracking-wider text-xs">Administración</h4>
              <p className="text-stone-500 text-sm leading-relaxed mb-4">
                Acceso exclusivo para el personal corporativo y asesores inmobiliarios.
              </p>
              <Link
                to="/admin"
                className="inline-flex items-center justify-center gap-2 w-full bg-stone-900 hover:bg-[#b91c1c] text-white font-bold text-xs py-3 px-5 rounded-xl transition-colors"
              >
                Entrar al Backoffice
              </Link>
            </div>
          </div>

          <div className="pt-6 border-t border-stone-200 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-stone-400 md:pr-24">
            <p>&copy; {new Date().getFullYear()} 1K6 Constructora e Inmobiliaria. Todos los derechos reservados.</p>
            <div className="flex items-center gap-6">
              <a href="#" className="hover:text-[#b91c1c] transition-colors">Aviso de Privacidad</a>
              <a href="#" className="hover:text-[#b91c1c] transition-colors">Términos y Condiciones</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
