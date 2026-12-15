import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  MessageCircle,
  ArrowRight,
  Lock,
  ShieldCheck,
  MapPin,
  Phone,
  Mail,
  Clock,
  X,
} from 'lucide-react';
import api from '../api';
import { buildWhatsAppUrl, resolveReferralAdvisor } from '../utils/referral';

const LEGAL_CONTENT = {
  privacidad: {
    title: 'Aviso de Privacidad',
    body: [
      'Invertickets SAPI de C.V. (en adelante "Invertickets SAPI"), con domicilio en Guadalajara, Jalisco, México, es responsable del tratamiento y protección de sus datos personales conforme a la Ley Federal de Protección de Datos Personales en Posesión de los Particulares.',
      'Los datos recabados a través de nuestros formularios de contacto, registro de aportación de predios, postulación de asesores o atención por WhatsApp (nombre, teléfono, correo electrónico e información de interés inmobiliario) serán utilizados exclusivamente para brindar asesoría comercial, elaborar cotizaciones, gestionar apartados/contratos y dar seguimiento en nuestro CRM.',
      'Usted puede ejercer sus derechos ARCO (Acceso, Rectificación, Cancelación u Oposición) enviando una solicitud al correo contacto@invertickets.com.',
    ],
  },
  terminos: {
    title: 'Términos y Condiciones',
    body: [
      'La información, superficies, disponibilidad en tiempo real, amenidades y renders mostrados en esta plataforma tienen carácter informativo y comercial, y están sujetos a verificación documental al momento de formalizar cualquier apartado o contrato de compraventa.',
      'Los esquemas de aportación de tierra y comisiones comerciales se rigen estrictamente por los convenios individuales celebrados por escrito con Invertickets SAPI.',
      'Queda prohibida la reproducción total o parcial de los planos interactivos, material publicitario y contenidos digitales sin autorización previa.',
    ],
  },
};

export default function CorporateFooter({ desarrollos: initialDesarrollos, advisor: initialAdvisor, onSelectLeadTab }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [desarrollos, setDesarrollos] = useState(Array.isArray(initialDesarrollos) ? initialDesarrollos : []);
  const [advisor, setAdvisor] = useState(initialAdvisor || null);
  const [legalModal, setLegalModal] = useState(null);

  useEffect(() => {
    if (Array.isArray(initialDesarrollos) && initialDesarrollos.length > 0) {
      setDesarrollos(initialDesarrollos);
    } else {
      api
        .get('/desarrollos')
        .then((res) => setDesarrollos(Array.isArray(res.data) ? res.data : []))
        .catch(() => {});
    }
  }, [initialDesarrollos]);

  useEffect(() => {
    if (initialAdvisor) {
      setAdvisor(initialAdvisor);
    } else {
      resolveReferralAdvisor().then(setAdvisor);
    }
  }, [initialAdvisor]);

  const activeDesarrollos = desarrollos.filter((d) => d.estatus !== 'DEMO');

  const handleLeadAction = (tab) => {
    if (onSelectLeadTab && location.pathname === '/') {
      onSelectLeadTab(tab);
      document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    navigate('/');
    setTimeout(() => {
      document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' });
    }, 350);
  };

  const handleGoCatalog = () => {
    if (location.pathname === '/') {
      const el = document.getElementById('desarrollos') || document.querySelector('section');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate('/');
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 200);
  };

  const getStatusLabel = (estatus) => {
    if (estatus === 'PREVENTA') return 'Preventa / Inversión';
    if (estatus === 'AGOTADO') return 'Agotado';
    return 'En Comercialización';
  };

  const getStatusBadgeClass = (estatus) => {
    if (estatus === 'PREVENTA') return 'bg-amber-500/15 text-amber-300 border-amber-400/30';
    if (estatus === 'AGOTADO') return 'bg-slate-700/60 text-slate-300 border-slate-600';
    return 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30';
  };

  const whatsappHref = buildWhatsAppUrl(
    advisor?.whatsapp_numero,
    `Hola${advisor ? ' ' + advisor.nombre : ''}, me gustaría recibir asesoría personalizada sobre inversión o aportación de tierra con Invertickets SAPI.`
  );

  return (
    <footer className="relative bg-[#0F172A] text-slate-300 border-t border-amber-500/30 overflow-hidden">
      {/* Sutil línea superior en degradado dorado / pizarra */}
      <div className="h-[2px] w-full bg-gradient-to-r from-slate-800 via-amber-500/70 to-slate-800" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 sm:pt-16 pb-24 md:pb-10">
        {/* BLOQUE A: BANNER SUPERIOR DE CONVERSIÓN (PRE-FOOTER CARD) */}
        <div className="rounded-2xl bg-gradient-to-br from-[#1E293B] via-[#1E293B] to-[#0F172A] border border-amber-500/25 p-6 sm:p-8 lg:p-10 shadow-xl mb-14">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-amber-400">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                Asesoría Patrimonial Certificada
              </span>
              <h2 className="font-['Plus_Jakarta_Sans'] text-xl sm:text-2xl lg:text-3xl font-bold text-white leading-snug tracking-tight">
                ¿Buscas invertir con certeza o aportar tu tierra para un gran desarrollo?
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Conecta con un asesor certificado de Invertickets SAPI y recibe asesoría personalizada hoy mismo.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2.5 min-h-[44px] px-6 py-3 rounded-xl bg-[#059669] hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg shadow-emerald-950/40 transition-all duration-200 hover:-translate-y-0.5"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>Hablar por WhatsApp{advisor ? ` (${advisor.nombre.split(' ')[0]})` : ''}</span>
              </a>
              <button
                type="button"
                onClick={() => handleLeadAction('APORTANTE')}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl border border-amber-400/60 text-amber-300 hover:bg-amber-500/10 hover:border-amber-400 hover:text-white font-semibold text-sm transition-all duration-200"
              >
                <span>Aportar mi Propiedad</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>

        {/* BLOQUE B: REJILLA PRINCIPAL DE 4 COLUMNAS */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10 pb-12">
          {/* Columna 1: Marca e Identidad Corporativa */}
          <div className="space-y-5">
            <Link
              to="/"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-3 group"
            >
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-amber-400/30 flex items-center justify-center shadow-sm group-hover:border-amber-400 transition-colors">
                <span className="font-['Plus_Jakarta_Sans'] font-extrabold text-amber-400 text-sm tracking-tight">
                  1K6
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-['Plus_Jakarta_Sans'] text-white font-bold text-base leading-none tracking-tight">
                  INVERTICKETS <span className="text-amber-400">SAPI</span>
                </span>
                <span className="text-slate-400 font-medium text-[10px] tracking-[0.16em] uppercase mt-1">
                  Constructora &amp; Real Estate
                </span>
              </div>
            </Link>

            <p className="text-sm text-slate-400 leading-relaxed">
              Plataforma integral de inversión, comercialización y desarrollo inmobiliario sustentable con transparencia en tiempo real.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              {[
                {
                  label: 'Facebook',
                  href: 'https://facebook.com',
                  svg: (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M13.5 9H16l-.5 3h-2v9h-3v-9H9V9h1.5V7.2c0-2.1 1.2-3.7 3.6-3.7H16v2.9h-1.3c-.9 0-1.2.4-1.2 1.1V9z" />
                    </svg>
                  ),
                },
                {
                  label: 'Instagram',
                  href: 'https://instagram.com',
                  svg: (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                      <rect x="3" y="3" width="18" height="18" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                    </svg>
                  ),
                },
                {
                  label: 'LinkedIn',
                  href: 'https://linkedin.com',
                  svg: (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.21 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
                    </svg>
                  ),
                },
                {
                  label: 'YouTube',
                  href: 'https://youtube.com',
                  svg: (
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M21.58 7.19C21.35 6.33 20.67 5.65 19.81 5.42C18.25 5 12 5 12 5C12 5 5.75 5 4.19 5.42C3.33 5.65 2.65 6.33 2.42 7.19C2 8.75 2 12 2 12C2 12 2 15.25 2.42 16.81C2.65 17.67 3.33 18.35 4.19 18.58C5.75 19 12 19 12 19C12 19 18.25 19 19.81 18.58C20.67 18.35 21.35 17.67 21.58 16.81C22 15.25 22 12 22 12C22 12 22 8.75 21.58 7.19ZM10 15V9L15.2 12L10 15Z" />
                    </svg>
                  ),
                },
              ].map(({ label, href, svg }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-10 h-10 rounded-xl bg-slate-800/70 border border-slate-700/80 flex items-center justify-center text-slate-400 hover:text-amber-400 hover:border-amber-500/50 hover:bg-slate-800 transition-all duration-200"
                >
                  {svg}
                </a>
              ))}
            </div>
          </div>

          {/* Columna 2: Desarrollos Activos (Dinámico desde BD) */}
          <div className="space-y-4">
            <h3 className="font-['Plus_Jakarta_Sans'] text-xs font-bold uppercase tracking-[0.18em] text-amber-400">
              Desarrollos Activos
            </h3>
            <ul className="space-y-3">
              {activeDesarrollos.length > 0 ? (
                activeDesarrollos.map((dev) => (
                  <li key={dev.id}>
                    <Link
                      to={`/desarrollos/${dev.slug}`}
                      className="group block rounded-xl p-2.5 -mx-2.5 hover:bg-slate-800/60 transition-all duration-200"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-white group-hover:text-amber-400 transition-colors">
                          {dev.nombre}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${getStatusBadgeClass(
                            dev.estatus
                          )}`}
                        >
                          {getStatusLabel(dev.estatus)}
                        </span>
                      </div>
                      <span className="block text-xs text-slate-400 mt-0.5">
                        {dev.municipio_estado || dev.ubicacion || 'Jalisco, México'}
                        {dev.superficie_total_has ? ` · ${dev.superficie_total_has} ha` : ''}
                      </span>
                    </Link>
                  </li>
                ))
              ) : (
                <li className="text-xs text-slate-400">Cargando desarrollos activos...</li>
              )}
            </ul>
            <button
              type="button"
              onClick={handleGoCatalog}
              className="inline-flex items-center gap-1.5 min-h-[44px] text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors group"
            >
              <span>Ver catálogo completo de proyectos</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-200" />
            </button>
          </div>

          {/* Columna 3: Ecosistema y Accesos Rápidos */}
          <div className="space-y-4">
            <h3 className="font-['Plus_Jakarta_Sans'] text-xs font-bold uppercase tracking-[0.18em] text-amber-400">
              Ecosistema y Accesos
            </h3>
            <ul className="space-y-1">
              <li>
                <Link
                  to="/"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                  className="flex items-center gap-2 min-h-[44px] text-sm text-slate-300 hover:text-amber-400 hover:translate-x-1 transition-all duration-200"
                >
                  Inicio
                </Link>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLeadAction('APORTANTE')}
                  className="w-full text-left flex items-center gap-2 min-h-[44px] text-sm text-slate-300 hover:text-amber-400 hover:translate-x-1 transition-all duration-200"
                >
                  Aporta tu Terreno (Propietarios)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleLeadAction('ASESOR')}
                  className="w-full text-left flex items-center gap-2 min-h-[44px] text-sm text-slate-300 hover:text-amber-400 hover:translate-x-1 transition-all duration-200"
                >
                  Únete como Asesor Comercial
                </button>
              </li>
              <li>
                <Link
                  to="/login"
                  className="flex items-center gap-2 min-h-[44px] text-sm font-medium text-white hover:text-amber-400 hover:translate-x-1 transition-all duration-200"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Portal Administrativo / Backoffice</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/login"
                  className="flex items-center gap-2 min-h-[44px] text-sm text-slate-300 hover:text-amber-400 hover:translate-x-1 transition-all duration-200"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Portal de Propietarios Aportantes</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Columna 4: Contacto Corporativo y Ubicación */}
          <div className="space-y-4">
            <h3 className="font-['Plus_Jakarta_Sans'] text-xs font-bold uppercase tracking-[0.18em] text-amber-400">
              Contacto Corporativo
            </h3>
            <ul className="space-y-3.5 text-sm">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span className="text-slate-300 leading-relaxed">
                  Guadalajara, Jalisco, México
                  <span className="block text-xs text-slate-400">Operación en Jalisco y Costa Alegre</span>
                </span>
              </li>
              <li>
                <a
                  href="tel:+523312345678"
                  className="flex items-center gap-3 min-h-[44px] text-slate-300 hover:text-amber-400 transition-colors"
                >
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span className="tabular-nums">+52 (33) 1234 5678</span>
                </a>
              </li>
              <li>
                <a
                  href="mailto:contacto@invertickets.com"
                  className="flex items-center gap-3 min-h-[44px] text-slate-300 hover:text-amber-400 transition-colors break-all"
                >
                  <Mail className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="break-words">contacto@invertickets.com</span>
                </a>
              </li>
              <li className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <span className="text-xs text-slate-400 leading-relaxed">
                  Lunes a Viernes: 9:00 AM – 6:00 PM
                  <br />
                  Sábados: 9:00 AM – 2:00 PM
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* BLOQUE C: BARRA LEGAL INFERIOR (BOTTOM BAR) */}
        <div className="border-t border-slate-800 pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-400 md:pr-20">
          <p className="text-center md:text-left">
            &copy; 2026 Invertickets SAPI. Todos los derechos reservados.
          </p>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setLegalModal('privacidad')}
              className="hover:text-amber-400 transition-colors py-1"
            >
              Aviso de Privacidad
            </button>
            <span className="text-slate-700">|</span>
            <button
              type="button"
              onClick={() => setLegalModal('terminos')}
              className="hover:text-amber-400 transition-colors py-1"
            >
              Términos y Condiciones
            </button>
          </div>

          <p className="text-center md:text-right">
            Desarrollado por{' '}
            <a
              href="https://altusmkt.com.mx/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-slate-200 hover:text-amber-400 transition-colors"
            >
              Altus MKT Digital
            </a>
          </p>
        </div>
      </div>

      {/* MODAL LEGAL (AVISO DE PRIVACIDAD / TÉRMINOS) */}
      {legalModal && LEGAL_CONTENT[legalModal] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/75 backdrop-blur-sm p-4">
          <div className="bg-white text-[#0F172A] rounded-2xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
              <h3 className="font-['Plus_Jakarta_Sans'] text-lg font-bold">
                {LEGAL_CONTENT[legalModal].title}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                aria-label="Cerrar"
                className="p-2 rounded-xl text-slate-400 hover:text-[#0F172A] hover:bg-slate-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-sm text-slate-600 leading-relaxed max-h-[60vh] overflow-y-auto pr-1">
              {LEGAL_CONTENT[legalModal].body.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}
