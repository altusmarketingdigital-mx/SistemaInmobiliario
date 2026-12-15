import React from 'react';
import { buildWhatsAppUrl } from '../utils/referral';

export default function AppFooter() {
  const supportHref = buildWhatsAppUrl(
    null,
    'Hola equipo de soporte, necesito asistencia técnica con el Sistema de Gestión Multi-Desarrollo Invertickets SAPI.'
  );

  return (
    <footer className="py-3 px-4 sm:px-6 border-t border-slate-200 bg-white text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
      <span className="text-center sm:text-left">
        Invertickets SAPI &bull; Sistema de Gestión Multi-Desarrollo v2.0
      </span>
      <div className="flex items-center gap-3">
        <a
          href={supportHref}
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-slate-600 hover:text-amber-600 transition-colors"
        >
          Soporte Técnico
        </a>
        <span className="text-slate-300">&bull;</span>
        <a
          href="https://altusmkt.com.mx/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-slate-700 hover:text-amber-600 transition-colors"
        >
          Altus MKT Digital
        </a>
      </div>
    </footer>
  );
}
