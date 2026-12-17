import React, { useEffect, useState } from 'react';
import { Building2, BedDouble, Bath, Car, Maximize2, MessageCircle, Calculator } from 'lucide-react';
import api from '../api';
import { buildWhatsAppUrl } from '../utils/referral';

export default function PropiedadesPublicas({ advisor, onSimularCredito }) {
  const [propiedades, setPropiedades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [operacion, setOperacion] = useState('TODOS');
  const [tipoInmueble, setTipoInmueble] = useState('TODOS');
  const [q, setQ] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (operacion !== 'TODOS') params.set('tipo_operacion', operacion);
    if (tipoInmueble !== 'TODOS') params.set('tipo_inmueble', tipoInmueble);
    if (q.trim()) params.set('q', q.trim());

    api
      .get(`/propiedades?${params.toString()}`)
      .then((res) => setPropiedades(Array.isArray(res.data) ? res.data : []))
      .catch(() => setPropiedades([]))
      .finally(() => setLoading(false));
  }, [operacion, tipoInmueble, q]);

  return (
    <section id="propiedades" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-slate-200 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-amber-600 block mb-2">
            Inmobiliaria &amp; Brokerage
          </span>
          <h2 className="font-['Plus_Jakarta_Sans'] text-3xl sm:text-4xl font-bold text-[#0F172A] tracking-tight">
            Propiedades en Venta y Renta
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar zona o propiedad..."
            className="px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0F172A]"
          />
          <select
            value={operacion}
            onChange={(e) => setOperacion(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A]"
          >
            <option value="TODOS">Venta y Renta</option>
            <option value="VENTA">Solo Venta</option>
            <option value="RENTA">Solo Renta</option>
          </select>
          <select
            value={tipoInmueble}
            onChange={(e) => setTipoInmueble(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A]"
          >
            <option value="TODOS">Todos los Inmuebles</option>
            <option value="CASA">Casas</option>
            <option value="DEPARTAMENTO">Departamentos</option>
            <option value="LOCAL_COMERCIAL">Locales</option>
            <option value="TERRENO_INDIVIDUAL">Terrenos</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-2xl bg-slate-200 animate-pulse" />
          ))}
        </div>
      ) : propiedades.length === 0 ? (
        <div className="p-10 rounded-2xl bg-white border border-slate-200 text-center text-sm text-slate-500">
          No hay propiedades disponibles con esos filtros.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {propiedades.map((p) => {
            const foto = Array.isArray(p.galeria_fotos_urls) && p.galeria_fotos_urls[0] ? p.galeria_fotos_urls[0] : null;
            const waTarget = advisor?.whatsapp_numero || p.asesor_whatsapp;
            const waMsg = `Hola${advisor ? ' ' + advisor.nombre : ''}, me interesa la propiedad ${p.folio_propiedad} (${p.titulo}) en ${p.colonia_municipio_estado}.`;

            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="h-52 bg-slate-900 relative overflow-hidden">
                    {foto ? (
                      <img src={foto} alt={p.titulo} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-500">
                        <Building2 className="w-10 h-10" />
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-[#0F172A]/90 text-white text-[10px] font-bold uppercase">
                        {p.tipo_operacion.replace(/_/g, ' ')}
                      </span>
                      {p.tipo_exclusividad === 'EXCLUSIVA' && (
                        <span className="px-2.5 py-1 rounded-full bg-amber-500 text-[#0F172A] text-[10px] font-bold uppercase">
                          Exclusiva
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div>
                      <span className="text-[11px] font-mono font-bold text-amber-600">{p.folio_propiedad}</span>
                      <h3 className="font-['Plus_Jakarta_Sans'] font-bold text-lg text-[#0F172A] leading-snug">
                        {p.titulo}
                      </h3>
                      <p className="text-xs text-slate-500">{p.colonia_municipio_estado}</p>
                    </div>

                    <div className="tabular-nums space-y-0.5">
                      {p.precio_venta && (
                        <div className="text-lg font-extrabold text-[#0F172A]">
                          ${Number(p.precio_venta).toLocaleString('es-MX')} <span className="text-xs font-medium text-slate-500">MXN</span>
                        </div>
                      )}
                      {p.precio_renta_mensual && (
                        <div className="text-sm font-bold text-[#059669]">
                          Renta: ${Number(p.precio_renta_mensual).toLocaleString('es-MX')} /mes
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
                      <span className="inline-flex items-center gap-1">
                        <Maximize2 className="w-3.5 h-3.5 text-slate-400" /> {p.superficie_terreno_m2} m²
                      </span>
                      {p.recamaras > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <BedDouble className="w-3.5 h-3.5 text-slate-400" /> {p.recamaras} rec.
                        </span>
                      )}
                      {Number(p.banos) > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Bath className="w-3.5 h-3.5 text-slate-400" /> {p.banos} baños
                        </span>
                      )}
                      {p.estacionamientos > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Car className="w-3.5 h-3.5 text-slate-400" /> {p.estacionamientos} est.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-5 pb-5 flex gap-2">
                  <a
                    href={buildWhatsAppUrl(waTarget, waMsg)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                  </a>
                  {p.acepta_credito_hipotecario && p.precio_venta && onSimularCredito && (
                    <button
                      type="button"
                      onClick={() => onSimularCredito(Number(p.precio_venta), p.id)}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0F172A] hover:bg-amber-600 text-white text-xs font-bold transition-colors"
                    >
                      <Calculator className="w-3.5 h-3.5 text-amber-400" /> Simular Crédito
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
