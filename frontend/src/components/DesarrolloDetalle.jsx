import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, MapPin, Layers, Compass, ZoomIn, ZoomOut, RotateCcw, MessageCircle, X, Calculator, CreditCard } from 'lucide-react';
import api from '../api';
import { resolveReferralAdvisor, buildWhatsAppUrl } from '../utils/referral';
import CorporateFooter from './CorporateFooter';
import PagoBBVAModal from './PagoBBVAModal';

export default function DesarrolloDetalle() {
  const { slug } = useParams();
  const [data, setData] = useState({ desarrollo: null, plano: null, lotes: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('plano');
  const [selectedEtapa, setSelectedEtapa] = useState('Todas');
  const [selectedEstado, setSelectedEstado] = useState('Todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedLote, setSelectedLote] = useState(null);
  const [enganchePct, setEnganchePct] = useState(20);
  const [plazoMeses, setPlazoMeses] = useState(36);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [advisor, setAdvisor] = useState(null);
  const [showBbvaApartado, setShowBbvaApartado] = useState(false);

  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  const svgContainerRef = useRef(null);
  const mapContainerRef = useRef(null);
  const leafletMapRef = useRef(null);

  useEffect(() => {
    resolveReferralAdvisor().then(setAdvisor);
  }, []);

  useEffect(() => {
    const fetchDetalle = async () => {
      setLoading(true);
      try {
        const res = await api.get(`/desarrollos/${slug}`);
        setData(res.data);
      } catch (err) {
        console.error('Error cargando desarrollo:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetalle();
  }, [slug]);

  const { desarrollo, plano, lotes } = data;
  const svgMarkup = useMemo(() => ({ __html: plano?.archivo_svg || '' }), [plano?.archivo_svg]);

  const etapas = useMemo(() => {
    const set = new Set(lotes.map((l) => l.etapa).filter(Boolean));
    return ['Todas', ...Array.from(set)];
  }, [lotes]);

  const stats = useMemo(() => {
    const c = { Disponible: 0, Apartado: 0, Vendido: 0, Bloqueado: 0 };
    lotes.forEach((l) => {
      if (c[l.estado] !== undefined) c[l.estado] += 1;
    });
    return c;
  }, [lotes]);

  const filteredLotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return lotes.filter((l) => {
      if (selectedEtapa !== 'Todas' && l.etapa !== selectedEtapa) return false;
      if (selectedEstado !== 'Todos' && l.estado !== selectedEstado) return false;
      if (q) {
        return (
          String(l.codigo || '').toLowerCase().includes(q) ||
          String(l.numero_lote || '').toLowerCase().includes(q) ||
          String(l.manzana || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [lotes, selectedEtapa, selectedEstado, searchTerm]);

  useEffect(() => {
    if (activeTab !== 'plano' || !svgContainerRef.current || !lotes.length) return;
    const svgEl = svgContainerRef.current.querySelector('svg');
    if (!svgEl) return;

    const mapByCode = new Map(lotes.map((l) => [String(l.codigo).trim(), l]));
    const selectedCode = selectedLote ? String(selectedLote.codigo).trim() : null;

    svgEl.querySelectorAll('[data-etapa-group]').forEach((grp) => {
      const grpEtapa = grp.getAttribute('data-etapa-group');
      grp.style.opacity = selectedEtapa === 'Todas' || grpEtapa === selectedEtapa ? '1' : '0.16';
    });

    svgEl.querySelectorAll('[id]').forEach((el) => {
      const code = String(el.id).trim();
      const lote = mapByCode.get(code);
      if (!lote) return;

      const isCircle = el.tagName?.toLowerCase() === 'circle';
      const isSelected = selectedCode && code === selectedCode;
      el.setAttribute('stroke-width', isSelected ? (isCircle ? '0.9' : '2') : (isCircle ? '0.6' : '0.8'));

      if (isSelected) {
        el.setAttribute('fill', isCircle ? 'rgba(220, 38, 38, 0.78)' : 'rgba(217, 119, 6, 0.85)');
        el.setAttribute('stroke', isCircle ? '#dc2626' : '#0F172A');
        return;
      }

      if (lote.estado === 'Disponible') {
        el.setAttribute('fill', 'rgba(5, 150, 105, 0.30)');
        el.setAttribute('stroke', '#059669');
      } else if (lote.estado === 'Apartado') {
        el.setAttribute('fill', 'rgba(217, 119, 6, 0.45)');
        el.setAttribute('stroke', '#D97706');
      } else if (lote.estado === 'Vendido') {
        el.setAttribute('fill', 'rgba(220, 38, 38, 0.50)');
        el.setAttribute('stroke', '#DC2626');
      } else {
        el.setAttribute('fill', 'rgba(100, 116, 139, 0.45)');
        el.setAttribute('stroke', '#64748B');
      }
    });
  }, [activeTab, lotes, plano, selectedLote, selectedEtapa]);

  useEffect(() => {
    if (activeTab !== 'satelital' || !desarrollo || !mapContainerRef.current || !window.L) return;

    if (leafletMapRef.current) {
      leafletMapRef.current.remove();
      leafletMapRef.current = null;
    }

    const center = desarrollo.coordenadas_centro || { lat: 20.5475, lng: -104.0445 };
    const map = window.L.map(mapContainerRef.current).setView([center.lat, center.lng], 15);
    leafletMapRef.current = map;

    window.L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { attribution: 'Esri World Imagery' }
    ).addTo(map);

    const layers = Array.isArray(desarrollo.capas_kml) ? desarrollo.capas_kml : [];
    const bounds = [];

    layers.forEach((layer) => {
      if (!Array.isArray(layer.coordinates) || !layer.coordinates.length) return;
      layer.coordinates.forEach((pt) => bounds.push(pt));
      if (layer.type === 'polyline') {
        window.L.polyline(layer.coordinates, { color: layer.color || '#059669', weight: 4 })
          .bindPopup(`<strong>${layer.name}</strong>`)
          .addTo(map);
      } else {
        window.L.polygon(layer.coordinates, {
          color: layer.color || '#D97706',
          fillColor: layer.color || '#D97706',
          fillOpacity: 0.25,
          weight: 2.5,
        })
          .bindPopup(`<strong>${layer.name}</strong>`)
          .addTo(map);
      }
    });

    if (bounds.length > 0) map.fitBounds(bounds, { padding: [30, 30] });
    else window.L.marker([center.lat, center.lng]).addTo(map).bindPopup(desarrollo.nombre).openPopup();

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [activeTab, desarrollo]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center font-['Inter']">
        <div className="w-12 h-12 border-4 border-slate-200 border-t-[#0F172A] rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-500 text-sm font-medium">Cargando masterplan interactivo...</p>
      </div>
    );
  }

  if (!desarrollo) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4 text-slate-600">
        <p className="text-lg font-bold">Desarrollo no encontrado</p>
        <Link to="/" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold">
          Volver al Inicio
        </Link>
      </div>
    );
  }

  const precioTotal = selectedLote ? Number(selectedLote.superficie) * Number(selectedLote.precio_m2 || 0) : 0;
  const engancheMonto = (precioTotal * enganchePct) / 100;
  const saldoFinanciar = Math.max(0, precioTotal - engancheMonto);
  const mensualidad = plazoMeses > 0 ? saldoFinanciar / plazoMeses : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-['Inter'] pb-10">
      {/* HEADER DE CONTEXTO */}
      <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-4 sticky top-20 z-30 shadow-xs">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Catálogo
            </Link>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg sm:text-2xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
                  {desarrollo.nombre}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ECFDF5] border border-emerald-200 text-[#059669] text-[11px] font-bold uppercase">
                  {desarrollo.estatus}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[11px] font-bold uppercase">
                  {desarrollo.tipo_esquema}
                </span>
              </div>
              <p className="inline-flex items-center gap-1 text-xs text-slate-500 mt-0.5">
                <MapPin className="w-3 h-3 text-amber-600" /> {desarrollo.ubicacion}
              </p>
            </div>
          </div>

          {/* TOGGLE INSTANTÁNEO SVG vs SATELITAL KML */}
          <div className="flex items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setActiveTab('plano')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'plano' ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Plano SVG
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('satelital')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                activeTab === 'satelital' ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-amber-400" /> Vista Satelital KML
            </button>
          </div>
        </div>
      </header>

      {/* BARRA DE ETAPAS RÁPIDAS + SEMÁFORO */}
      <div className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
          {etapas.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {etapas.map((et) => (
                <button
                  key={et}
                  type="button"
                  onClick={() => setSelectedEtapa(et)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    selectedEtapa === et
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-[#F8FAFC] text-slate-600 border border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {et}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {Array.isArray(desarrollo.amenidades) &&
                desarrollo.amenidades.slice(0, 4).map((am, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-slate-700 font-medium">
                    {am.split('(')[0].trim()}
                  </span>
                ))}
            </div>
          )}

          {lotes.length > 0 && (
            <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#059669]">
                <span className="w-2 h-2 rounded-full bg-[#059669]"></span> {stats.Disponible} Disp.
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFBEB] text-[#D97706]">
                <span className="w-2 h-2 rounded-full bg-[#D97706]"></span> {stats.Apartado} Apart.
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FEF2F2] text-[#DC2626]">
                <span className="w-2 h-2 rounded-full bg-[#DC2626]"></span> {stats.Vendido} Vend.
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F1F5F9] text-[#64748B]">
                <span className="w-2 h-2 rounded-full bg-[#64748B]"></span> {stats.Bloqueado} Bloq.
              </span>
            </div>
          )}
        </div>
      </div>

      {activeTab === 'satelital' ? (
        <div className="max-w-[1600px] mx-auto p-4 lg:p-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A] text-base">
                  Mapa Georreferenciado / Capas KML
                </h2>
                <p className="text-xs text-slate-500">Polígono principal, accesos y áreas naturales protegidas.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(desarrollo.capas_kml) &&
                  desarrollo.capas_kml.map((c, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-700"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }}></span>
                      {c.name}
                    </span>
                  ))}
              </div>
            </div>
            <div ref={mapContainerRef} className="w-full h-[560px] bg-slate-100 z-10"></div>
          </div>
        </div>
      ) : (
        <div className="max-w-[1600px] mx-auto p-4 lg:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LISTADO LATERAL COMPACTO */}
          <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col max-h-[380px] lg:max-h-[calc(100vh-14rem)] overflow-hidden">
            <div className="p-4 border-b border-slate-200 space-y-2.5">
              <div className="flex justify-between items-center">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                  Explorador de Lotes
                </h2>
                <span className="text-xs font-semibold text-slate-400 tabular-nums">
                  {filteredLotes.length} / {lotes.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar lote..."
                  className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs focus:outline-none focus:border-[#0F172A]"
                />
                <select
                  value={selectedEstado}
                  onChange={(e) => setSelectedEstado(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  <option value="Todos">Todos</option>
                  <option value="Disponible">Disponible</option>
                  <option value="Apartado">Apartado</option>
                  <option value="Vendido">Vendido</option>
                  <option value="Bloqueado">Bloqueado</option>
                </select>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#F8FAFC]">
              {filteredLotes.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">
                  {lotes.length === 0
                    ? 'Masterplan en etapa de preventa. Contáctanos por WhatsApp.'
                    : 'Sin resultados para los filtros actuales.'}
                </p>
              ) : (
                filteredLotes.slice(0, 120).map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLote(l)}
                    className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between ${
                      selectedLote?.id === l.id
                        ? 'bg-[#0F172A] text-white border-[#0F172A]'
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-[#0F172A]'
                    }`}
                  >
                    <div>
                      <span className="font-bold text-sm">Lote {l.numero_lote || l.codigo}</span>
                      <span
                        className={`ml-2 text-[11px] font-semibold px-2 py-0.5 rounded ${
                          selectedLote?.id === l.id ? 'bg-white/15 text-amber-300' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {l.etapa || l.manzana}
                      </span>
                      <p className={`text-xs tabular-nums ${selectedLote?.id === l.id ? 'text-slate-300' : 'text-slate-500'}`}>
                        {l.superficie} m² {l.medidas_frente_fondo ? `· ${l.medidas_frente_fondo}` : ''}
                      </p>
                    </div>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        l.estado === 'Disponible'
                          ? 'bg-[#059669]'
                          : l.estado === 'Apartado'
                          ? 'bg-[#D97706]'
                          : l.estado === 'Vendido'
                          ? 'bg-[#DC2626]'
                          : 'bg-[#64748B]'
                      }`}
                    ></span>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* LIENZO INTERACTIVO SVG */}
          <section className="lg:col-span-8 min-h-[500px] lg:min-h-[calc(100vh-14rem)] bg-white rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden flex items-center justify-center">
            {plano && plano.archivo_svg ? (
              <>
                <div className="absolute top-4 right-4 z-20 flex items-center gap-1 bg-white/95 backdrop-blur-md p-1.5 rounded-xl shadow-md border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(5, +(z + 0.5).toFixed(2)))}
                    className="w-9 h-9 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 flex items-center justify-center text-[#0F172A]"
                    title="Acercar"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                    className="w-9 h-9 rounded-lg bg-[#F8FAFC] hover:bg-slate-100 flex items-center justify-center text-[#0F172A]"
                    title="Alejar"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-[#0F172A] text-white text-xs font-semibold"
                    title="Centrar Plano"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Centrar
                  </button>
                </div>

                <div
                  className={`w-full h-full min-h-[500px] overflow-hidden flex items-center justify-center ${
                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                  onWheel={(e) => {
                    e.preventDefault();
                    const d = e.deltaY < 0 ? 0.35 : -0.35;
                    setZoom((z) => Math.min(5, Math.max(1, +(z + d).toFixed(2))));
                  }}
                  onMouseDown={(e) => {
                    setIsDragging(true);
                    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y, moved: false };
                  }}
                  onMouseMove={(e) => {
                    if (!isDragging) return;
                    const dx = e.clientX - dragStartRef.current.x;
                    const dy = e.clientY - dragStartRef.current.y;
                    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragStartRef.current.moved = true;
                    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
                  }}
                  onMouseUp={() => setIsDragging(false)}
                  onMouseLeave={() => setIsDragging(false)}
                  onTouchStart={(e) => {
                    if (e.touches.length === 1) {
                      setIsDragging(true);
                      dragStartRef.current = {
                        x: e.touches[0].clientX,
                        y: e.touches[0].clientY,
                        panX: pan.x,
                        panY: pan.y,
                        moved: false,
                      };
                    }
                  }}
                  onTouchMove={(e) => {
                    if (!isDragging || e.touches.length !== 1) return;
                    const dx = e.touches[0].clientX - dragStartRef.current.x;
                    const dy = e.touches[0].clientY - dragStartRef.current.y;
                    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragStartRef.current.moved = true;
                    setPan({ x: dragStartRef.current.panX + dx, y: dragStartRef.current.panY + dy });
                  }}
                  onTouchEnd={() => setIsDragging(false)}
                >
                  <div
                    ref={svgContainerRef}
                    style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center' }}
                    className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-[calc(100vh-15rem)] [&>svg]:object-contain"
                    dangerouslySetInnerHTML={svgMarkup}
                    onClick={(e) => {
                      if (dragStartRef.current.moved) return;
                      let t = e.target;
                      while (t && t !== e.currentTarget) {
                        if (t.id) {
                          const found = lotes.find((l) => String(l.codigo).trim() === String(t.id).trim());
                          if (found) {
                            setSelectedLote(found);
                            return;
                          }
                        }
                        t = t.parentNode;
                      }
                    }}
                  />
                </div>
              </>
            ) : (
              <div className="p-10 text-center max-w-md space-y-4">
                <h3 className="text-xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
                  Masterplan en Preventa Exclusiva
                </h3>
                <p className="text-sm text-slate-500">{desarrollo.descripcion_corta}</p>
                <a
                  href={buildWhatsAppUrl(advisor?.whatsapp_numero, `Hola, me interesa información de ${desarrollo.nombre}.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#059669] text-white text-sm font-bold"
                >
                  <MessageCircle className="w-4 h-4" /> Solicitar Brochure por WhatsApp
                </a>
              </div>
            )}
          </section>
        </div>
      )}

      {/* DRAWER LATERAL EN PC / BOTTOM SHEET EN MÓVIL AL TOCAR UN LOTE */}
      {selectedLote && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-end md:items-stretch md:justify-end">
          <div className="bg-white w-full md:w-[420px] rounded-t-3xl md:rounded-t-none md:rounded-l-3xl shadow-2xl border-t md:border-l border-slate-200 p-6 max-h-[85vh] md:max-h-screen overflow-y-auto flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        selectedLote.estado === 'Disponible'
                          ? 'bg-[#ECFDF5] text-[#059669]'
                          : selectedLote.estado === 'Apartado'
                          ? 'bg-[#FFFBEB] text-[#D97706]'
                          : selectedLote.estado === 'Vendido'
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {selectedLote.estado}
                    </span>
                    {selectedLote.etapa && (
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold uppercase">
                        {selectedLote.etapa}
                      </span>
                    )}
                  </div>
                  <h3 className="text-2xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
                    Lote {selectedLote.numero_lote || selectedLote.codigo}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Código {selectedLote.codigo} {selectedLote.manzana ? `· ${selectedLote.manzana}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLote(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase">Superficie</span>
                  <span className="text-xl font-bold text-[#0F172A]">
                    {Number(selectedLote.superficie).toLocaleString('es-MX')} m²
                  </span>
                </div>
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase">Medidas</span>
                  <span className="text-sm font-bold text-[#0F172A]">
                    {selectedLote.medidas_frente_fondo || 'Ver ficha'}
                  </span>
                </div>
              </div>

              {precioTotal > 0 && (
                <div className="p-4 rounded-2xl bg-[#0F172A] text-white space-y-3 tabular-nums">
                  <div className="flex justify-between items-center">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 uppercase">
                      <Calculator className="w-3.5 h-3.5" /> Cotizador Rápido
                    </span>
                    <span className="text-base font-bold text-white">
                      ${precioTotal.toLocaleString('es-MX')} MXN
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[11px] text-slate-300 block">Enganche ({enganchePct}%)</label>
                      <input
                        type="range"
                        min="10"
                        max="50"
                        step="5"
                        value={enganchePct}
                        onChange={(e) => setEnganchePct(Number(e.target.value))}
                        className="w-full accent-amber-500"
                      />
                      <span className="text-xs font-bold text-amber-300">
                        ${engancheMonto.toLocaleString('es-MX', { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                    <div>
                      <label className="text-[11px] text-slate-300 block">Plazo</label>
                      <select
                        value={plazoMeses}
                        onChange={(e) => setPlazoMeses(Number(e.target.value))}
                        className="w-full mt-1 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold text-white"
                      >
                        <option value={12}>12 meses</option>
                        <option value={24}>24 meses</option>
                        <option value={36}>36 meses</option>
                        <option value={48}>48 meses</option>
                        <option value={60}>60 meses</option>
                      </select>
                      <span className="text-xs font-bold text-emerald-400 block mt-1">
                        ${mensualidad.toLocaleString('es-MX', { maximumFractionDigits: 0 })}/mes
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {selectedLote.descripcion && (
                <div className="p-3.5 rounded-2xl bg-[#F8FAFC] border border-slate-200 text-xs text-slate-600 space-y-1">
                  <span className="block font-bold uppercase text-slate-500 mb-1">Medidas y Colindancias</span>
                  {selectedLote.descripcion.split('\n').map((ln, idx) => (
                    <p key={idx}>{ln}</p>
                  ))}
                </div>
              )}
            </div>

            {selectedLote.estado === 'Disponible' && (
              <button
                type="button"
                onClick={() => setShowBbvaApartado(true)}
                className="flex items-center justify-center gap-2 w-full py-3.5 min-h-[44px] rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-amber-300 font-bold text-sm shadow-sm transition-colors"
              >
                <CreditCard className="w-4 h-4" /> Apartar en línea (BBVA)
              </button>
            )}

            <a
              href={buildWhatsAppUrl(
                advisor?.whatsapp_numero,
                `Hola${advisor ? ' ' + advisor.nombre : ''}, te comparto la ficha del Lote ${selectedLote.codigo} (${selectedLote.etapa || ''}, ${selectedLote.superficie} m2${precioTotal > 0 ? ', $' + precioTotal.toLocaleString('es-MX') + ' MXN' : ''}) en ${desarrollo.nombre}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full py-3.5 min-h-[44px] rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold text-sm shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" /> Compartir ficha por WhatsApp
            </a>
          </div>
        </div>
      )}

      <PagoBBVAModal
        isOpen={showBbvaApartado && Boolean(selectedLote)}
        onClose={() => setShowBbvaApartado(false)}
        pagoContext={
          selectedLote
            ? {
                desarrollo_id: desarrollo.id,
                desarrollo_nombre: desarrollo.nombre,
                lote_id: selectedLote.id,
                lote_codigo: selectedLote.codigo,
                monto_sugerido: Number(selectedLote.apartado_minimo || 5000),
                tipo_operacion: 'APARTADO',
              }
            : null
        }
        onSuccess={() => {
          setData((prev) => ({
            ...prev,
            lotes: prev.lotes.map((l) => (l.id === selectedLote?.id ? { ...l, estado: 'Apartado' } : l)),
          }));
          setSelectedLote((prev) => (prev ? { ...prev, estado: 'Apartado' } : prev));
        }}
      />

      <CorporateFooter advisor={advisor} />
    </div>
  );
}
