import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import ProjectList from './components/ProjectList';
import { Settings, MessageCircle } from 'lucide-react';
import PublicMap from './components/PublicMap';
import DesarrolloDetalle from './components/DesarrolloDetalle';
import HipotecariosPublico from './components/HipotecariosPublico';
import Admin from './components/Admin';
import Login from './components/Login';
import RegistroAgente from './components/RegistroAgente';
import ProtectedRoute from './components/ProtectedRoute';
import { resolveReferralAdvisor, buildWhatsAppUrl } from './utils/referral';

function App() {
  const location = useLocation();
  const isAdminRoute =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/app') ||
    location.pathname === '/login' ||
    location.pathname === '/registro-agente';
  const [advisor, setAdvisor] = useState(null);

  useEffect(() => {
    resolveReferralAdvisor().then(setAdvisor);
  }, [location.search, location.hash]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] font-['Inter'] text-[#0F172A] selection:bg-amber-500/20 selection:text-[#0F172A] flex flex-col">
      {/* Ocultar Navbar genérico en las rutas de Admin/Login que tienen su propio layout */}
      {!isAdminRoute && (
        <nav className="fixed w-full z-50 transition-all duration-300 bg-white/90 backdrop-blur-xl border-b border-slate-200/80 shadow-xs">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
            <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-xl bg-[#0F172A] flex items-center justify-center shadow-sm group-hover:bg-[#1E293B] transition-colors">
                <span className="font-['Plus_Jakarta_Sans'] font-extrabold text-amber-400 text-sm tracking-tight">1K6</span>
              </div>
              <div className="flex flex-col justify-center">
                <span className="font-['Plus_Jakarta_Sans'] text-[#0F172A] font-bold text-sm leading-none tracking-tight">
                  INVERTICKETS <span className="text-amber-600">SAPI</span>
                </span>
                <span className="text-slate-500 font-medium text-[10px] leading-none tracking-[0.16em] mt-1 uppercase">
                  1K6 Constructora &amp; Real Estate
                </span>
              </div>
            </Link>
            
            <div className="flex items-center gap-3 md:gap-6">
              <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={`hidden sm:inline-block font-semibold text-sm transition-colors ${location.pathname === '/' ? 'text-[#0F172A]' : 'text-slate-500 hover:text-[#0F172A]'}`}>
                Desarrollos
              </Link>
              <button
                type="button"
                onClick={() => {
                  if (location.pathname !== '/') {
                    window.location.href = '/#/';
                    setTimeout(() => document.getElementById('propiedades')?.scrollIntoView({ behavior: 'smooth' }), 400);
                  } else {
                    document.getElementById('propiedades')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="hidden md:inline-block font-semibold text-sm text-slate-500 hover:text-[#0F172A] transition-colors"
              >
                Propiedades
              </button>
              <Link
                to="/hipotecarios"
                className={`hidden md:inline-block font-semibold text-sm transition-colors ${location.pathname === '/hipotecarios' ? 'text-[#0F172A]' : 'text-slate-500 hover:text-[#0F172A]'}`}
              >
                Créditos Hipotecarios
              </Link>
              <Link
                to="/admin"
                aria-label="Administración"
                title="Panel Administrativo"
                className={`p-2.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-all ${location.pathname.startsWith('/admin') ? 'text-amber-600 bg-amber-50 border-amber-200' : 'text-slate-600 hover:text-[#0F172A]'}`}
              >
                <Settings className="w-4 h-4" />
              </Link>
              <button 
                onClick={() => {
                  if (location.pathname !== '/') {
                    window.location.href = '/#/';
                    setTimeout(() => {
                      document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
                    }, 500);
                  } else {
                    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-semibold text-xs md:text-sm hover:bg-amber-600 transition-all shadow-sm active:scale-95">
                Contacto
              </button>
            </div>
          </div>
        </nav>
      )}

      <main className={`flex-1 flex flex-col ${!isAdminRoute ? 'pt-20' : ''}`}>
        <Routes>
          <Route path="/" element={<ProjectList />} />
          <Route path="/desarrollos/:slug" element={<DesarrolloDetalle />} />
          <Route path="/hipotecarios" element={<HipotecariosPublico />} />
          <Route path="/proyecto/:id" element={<PublicMap />} />
          <Route path="/login" element={<Login />} />
          <Route path="/registro-agente" element={<RegistroAgente />} />
          <Route path="/admin/*" element={
            <ProtectedRoute>
              <Admin />
            </ProtectedRoute>
          } />
          <Route path="/app/*" element={
            <ProtectedRoute>
              <Admin />
            </ProtectedRoute>
          } />
        </Routes>
      </main>

      {/* FLOATING WHATSAPP BUTTON */}
      {!isAdminRoute && (
        <a 
          href={buildWhatsAppUrl(advisor?.whatsapp_numero, `Hola${advisor ? ' ' + advisor.nombre : ''}, me interesa información de los desarrollos de Invertickets SAPI.`)} 
          target="_blank" 
          rel="noopener noreferrer" 
          className="fixed bottom-8 right-8 z-50 flex items-center justify-center w-16 h-16 bg-green-500 text-white rounded-full shadow-[0_10px_25px_rgba(34,197,94,0.5)] hover:scale-110 hover:-translate-y-2 transition-all duration-300 group"
        >
          <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.527 1.059 3.597l-.966 3.12 3.177-.962c1.033.667 2.214 1.022 3.504 1.022h.004c3.181 0 5.767-2.586 5.768-5.766-.003-3.18-2.588-5.777-5.778-5.777zm2.784 8.281c-.135.378-.795.73-1.125.767-.315.035-.745.061-1.282-.113-.335-.108-.826-.296-1.464-.567-1.354-.574-2.227-1.455-2.921-2.47-.07-.101-.137-.205-.2-.312-.663-.996-.648-1.927-.174-2.551.242-.321.614-.492.936-.492.148 0 .274.004.385.011.168.01.27.025.39.308.152.356.518 1.266.564 1.358.046.091.077.199.015.321-.061.122-.092.198-.184.305-.091.107-.193.228-.276.305-.092.084-.191.176-.084.361.107.184.475.782 1.018 1.265.7.625 1.291.821 1.476.904.184.084.292.076.4-.046.107-.122.46-.535.583-.718.122-.184.245-.153.414-.092.168.061 1.066.504 1.25.596.184.092.306.138.352.214.046.076.046.444-.092.822z"/>
          </svg>
          <span className="absolute right-20 px-4 py-2 bg-stone-900 text-white text-sm font-bold rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
            Chatea con nosotros
          </span>
        </a>
      )}

    </div>
  );
}

export default App;
