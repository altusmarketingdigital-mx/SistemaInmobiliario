import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import ProjectList from './components/ProjectList';
import PublicMap from './components/PublicMap';
import DesarrolloDetalle from './components/DesarrolloDetalle';
import Admin from './components/Admin';
import Login from './components/Login';
import ProtectedRoute from './components/ProtectedRoute';
import { resolveReferralAdvisor, buildWhatsAppUrl } from './utils/referral';

function App() {
  const location = useLocation();
  const isAdminRoute =
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/app') ||
    location.pathname === '/login';
  const [advisor, setAdvisor] = useState(null);

  useEffect(() => {
    resolveReferralAdvisor().then(setAdvisor);
  }, [location.search, location.hash]);

  return (
    <div className="min-h-screen bg-white font-['Plus_Jakarta_Sans'] text-stone-900 selection:bg-[#b91c1c] selection:text-white flex flex-col">
      {/* Ocultar Navbar genérico en las rutas de Admin/Login que tienen su propio layout */}
      {!isAdminRoute && (
        <nav className="fixed w-full z-50 transition-all duration-300 bg-white/85 backdrop-blur-xl border-b border-stone-200/70 shadow-[0_2px_20px_rgba(0,0,0,0.03)]">
          <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
            <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-3 group transition-transform hover:scale-[1.02]">
              <div className="relative flex flex-col items-center">
                {/* Techo rojo del logo */}
                <svg viewBox="0 0 100 40" className="w-14 h-4 text-[#b91c1c] fill-current relative z-10 translate-y-1">
                  <path d="M10 40 L50 5 L90 40 L75 40 L50 18 L25 40 Z" />
                </svg>
                {/* 1K6 */}
                <span className="text-3xl font-black text-stone-900 leading-none tracking-tighter">1K6</span>
              </div>
              <div className="flex flex-col justify-center translate-y-0.5">
                <span className="text-[#b91c1c] font-bold text-[0.65rem] leading-none tracking-[0.18em]">CONSTRUCTORA</span>
                <span className="text-stone-500 font-semibold text-[0.62rem] leading-none tracking-[0.18em] mt-1">E INMOBILIARIA</span>
              </div>
            </Link>
            
            <div className="flex items-center gap-4 md:gap-8">
              <Link to="/" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={`hidden sm:inline-block font-semibold text-sm transition-colors ${location.pathname === '/' ? 'text-[#b91c1c]' : 'text-stone-500 hover:text-stone-900'}`}>
                Desarrollos
              </Link>
              <Link
                to="/admin"
                aria-label="Administración"
                title="Administración"
                className={`p-2 rounded-full border border-stone-200/80 hover:border-stone-300 hover:bg-stone-100/80 transition-all ${location.pathname === '/admin' ? 'text-[#b91c1c] bg-red-50/50 border-red-200' : 'text-stone-500 hover:text-stone-900'}`}
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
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
                className="px-5 py-2.5 rounded-full bg-stone-900 text-white font-semibold text-xs md:text-sm hover:bg-[#b91c1c] transition-all shadow-sm active:scale-95">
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
          <Route path="/proyecto/:id" element={<PublicMap />} />
          <Route path="/login" element={<Login />} />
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
