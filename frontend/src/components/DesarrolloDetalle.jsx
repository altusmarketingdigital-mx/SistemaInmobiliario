import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';
import { resolveReferralAdvisor, buildWhatsAppUrl } from '../utils/referral';

export default function DesarrolloDetalle() {
  const { slug } = useParams();
  const [data, setData] = useState({ desarrollo: null, plano: null, lotes: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('plano'); // 'plano' | 'satelital'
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

  // Sincronizar colores SVG (Verde/Amarillo/Rojo/Gris) + filtro de Etapa
  useEffect(() => {
    if (activeTab !== 'plano' || !svgContainerRef.current || !lotes.length) return;
    const svgEl = svgContainerRef.current.querySelector('svg');
    if (!svgEl) return;

    const mapByCode = new Map(lotes.map((l) => [String(l.codigo).trim(), l]));
    const selectedCode = selectedLote ? String(selectedLote.codigo).trim() : null;

    svgEl.querySelectorAll('[data-etapa-group]').forEach((grp) => {
      const grpEtapa = grp.getAttribute('data-etapa-group');
      grp.style.opacity = selectedEtapa === 'Todas' || grpEtapa === selectedEtapa ? '1' : '0.18';
    });

    svgEl.querySelectorAll('[id]').forEach((el) => {
      const code = String(el.id).trim();
      const lote = mapByCode.get(code);
      if (!lote) return;

      const isSelected = selectedCode && code === selectedCode;
      el.setAttribute('stroke-width', isSelected ? '2' : '0.8');

      if (isSelected) {
        el.setAttribute('fill', 'rgba(185, 28, 28, 0.85)');
        el.setAttribute('stroke', '#7f1d1d');
        return;
      }

      if (lote.estado === 'Disponible') {
        el.setAttribute('fill', 'rgba(16, 185, 129, 0.30)');
        el.setAttribute('stroke', '#059669');
      } else if (lote.estado === 'Apartado') {
        el.setAttribute('fill', 'rgba(245, 158, 11, 0.45)');
        el.setAttribute('stroke', '#d97706');
      } else if (lote.estado === 'Vendido') {
        el.setAttribute('fill', 'rgba(244, 63, 94, 0.50)');
        el.setAttribute('stroke', '#e11d48');
      } else {
        el.setAttribute('fill', 'rgba(120, 113, 108, 0.45)');
        el.setAttribute('stroke', '#57534e');
      }
    });
  }, [activeTab, lotes, plano, selectedLote, selectedEtapa]);

  // Inicializar mapa satelital Leaflet con capas KML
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
        window.L.polyline(layer.coordinates, {
          color: layer.color || '#059669',
          weight: 4,
        })
          .bindPopup(`<strong>${layer.name}</strong>`)
          .addTo(map);
      } else {
        window.L.polygon(layer.coordinates, {
          color: layer.color || '#b91c1c',
          fillColor: layer.color || '#b91c1c',
          fillOpacity: 0.25,
          weight: 2.5,
        })
          .bindPopup(`<strong>${layer.name}</strong>`)
          .addTo(map);
      }
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [30, 30] });
    } else {
      window.L.marker([center.lat, center.lng]).addTo(map).bindPopup(desarrollo.nombre).openPopup();
    }

    return () => {
      if (leafletMapRef.current) {
        leafletMapRef.current.remove();
        leafletMapRef.current = null;
      }
    };
  }, [activeTab, desarrollo]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-stone-200 border-t-[#b91c1c] rounded-full animate-spin"></div>
        <p className="mt-4 text-stone-500 text-sm font-medium">Cargando desarrollo...</p>
      </div>
    );
  }

  if (!desarrollo) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center gap-4 text-stone-600">
        <p className="text-lg font-bold">Desarrollo no encontrado</p>
        <Link to="/" className="px-5 py-2.5 rounded-full bg-stone-900 text-white text-sm font-bold">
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
    <div className="min-h-screen bg-[#F7F7F5] text-stone-900 font-['Plus_Jakarta_Sans']">
      {/* TOP BAR */}
      <header className="bg-white/95 backdrop-blur-xl border-b border-stone-200/80 px-4 lg:px-8 py-4 sticky top-20 z-30">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors"
            >
              ← Catálogo
            </Link>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl lg:text-2xl font-['Outfit'] font-black text-stone-900">{desarrollo.nombre}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase">
                  {desarrollo.estatus}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-700 text-[11px] font-bold uppercase">
                  Esquema: {desarrollo.tipo_esquema}
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium">{desarrollo.ubicacion}</p>
            </div>
          </div>

          {/* TABS: PLANO SVG vs MAPA SATELITAL KML */}
          <div className="flex items-center gap-2 bg-stone-100 p-1 rounded-2xl border border-stone-200">
            <button
              type="button"
              onClick={() => setActiveTab('plano')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'plano' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Plano Lotificado SVG
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('satelital')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === 'satelital' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Mapa Satelital KML
            </button>
          </div>
        </div>
      </header>

      {/* AMENIDADES RESUMEN */}
      <div className="bg-white border-b border-stone-200/70 px-4 lg:px-8 py-4">
        <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {Array.isArray(desarrollo.amenidades) &&
              desarrollo.amenidades.map((am, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-full bg-[#FAFAFA] border border-stone-200 text-stone-700 text-xs font-semibold"
                >
                  • {am}
                </span>
              ))}
          </div>
          {lotes.length > 0 && (
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="text-emerald-700">{stats.Disponible} Disp.</span>
              <span className="text-amber-600">{stats.Apartado} Apart.</span>
              <span className="text-rose-600">{stats.Vendido} Vend.</span>
              <span className="text-stone-500">{stats.Bloqueado} Bloq.</span>
            </div>
          )}
        </div>
      </div>

      {/* MAIN DUAL VIEWER */}
      {activeTab === 'satelital' ? (
        <div className="max-w-[1600px] mx-auto p-4 lg:p-6">
          <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-['Outfit'] font-bold text-stone-900 text-lg">
                  Mapa Georreferenciado / Vista Satelital
                </h2>
                <p className="text-xs text-stone-500">
                  Polígonos y rutas KML integradas sobre imagen satelital.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {Array.isArray(desarrollo.capas_kml) &&
                  desarrollo.capas_kml.map((c, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-50 border border-stone-200 text-xs font-semibold text-stone-700"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c.color }}></span>
                      {c.name}
                    </span>
                  ))}
              </div>
            </div>
            <div ref={mapContainerRef} className="w-full h-[560px] bg-stone-100 z-10"></div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row max-w-[1600px] mx-auto">
          {/* LEFT EXPLORER + INSPECTOR + COTIZADOR */}
          <aside className="w-full lg:w-[410px] shrink-0 bg-white border-r border-stone-200/80 flex flex-col lg:max-h-[calc(100vh-11rem)] overflow-hidden">
            {selectedLote ? (
              <div className="flex-1 overflow-y-auto p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold uppercase">
                        {selectedLote.estado}
                      </span>
                      {selectedLote.etapa && (
                        <span className="px-2.5 py-0.5 rounded-full bg-stone-100 text-stone-700 text-[11px] font-bold uppercase">
                          {selectedLote.etapa}
                        </span>
                      )}
                    </div>
                    <h2 className="text-2xl font-['Outfit'] font-black text-stone-900">
                      Lote {selectedLote.numero_lote || selectedLote.codigo}
                    </h2>
                    <p className="text-xs text-stone-500 font-medium">
                      Código: {selectedLote.codigo} {selectedLote.manzana ? `· ${selectedLote.manzana}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedLote(null)}
                    className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600"
                  >
                    ✕
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-stone-200">
                    <span className="block text-[11px] font-bold text-stone-400 uppercase">Superficie</span>
                    <span className="text-xl font-['Outfit'] font-black text-stone-900">
                      {Number(selectedLote.superficie).toLocaleString('es-MX')} m²
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-stone-200">
                    <span className="block text-[11px] font-bold text-stone-400 uppercase">Medidas</span>
                    <span className="text-sm font-bold text-stone-900">
                      {selectedLote.medidas_frente_fondo || 'Ver colindancias'}
                    </span>
                  </div>
                </div>

                {precioTotal > 0 && (
                  <div className="p-4 rounded-2xl bg-[#FAFAFA] border border-stone-200 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold uppercase text-stone-500">Cotizador Rápido</span>
                      <span className="text-sm font-black text-[#b91c1c]">
                        ${precioTotal.toLocaleString('es-MX')} MXN
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-bold text-stone-500">Enganche ({enganchePct}%)</label>
                        <input
                          type="range"
                          min="10"
                          max="50"
                          step="5"
                          value={enganchePct}
                          onChange={(e) => setEnganchePct(Number(e.target.value))}
                          className="w-full accent-[#b91c1c]"
                        />
                        <span className="text-xs font-bold text-stone-800">
                          ${engancheMonto.toLocaleString('es-MX', { maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-stone-500">Plazo</label>
                        <select
                          value={plazoMeses}
                          onChange={(e) => setPlazoMeses(Number(e.target.value))}
                          className="w-full mt-1 px-2 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-bold"
                        >
                          <option value={12}>12 meses</option>
                          <option value={24}>24 meses</option>
                          <option value={36}>36 meses</option>
                          <option value={48}>48 meses</option>
                          <option value={60}>60 meses</option>
                        </select>
                        <span className="text-xs font-bold text-stone-800 block mt-1">
                          ${mensualidad.toLocaleString('es-MX', { maximumFractionDigits: 0 })}/mes
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {selectedLote.descripcion && (
                  <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-stone-200 text-xs text-stone-700 space-y-1">
                    <span className="block font-bold uppercase text-stone-500 mb-1">Medidas y Colindancias</span>
                    {selectedLote.descripcion.split('\n').map((ln, idx) => (
                      <p key={idx}>{ln}</p>
                    ))}
                  </div>
                )}

                <a
                  href={buildWhatsAppUrl(
                    advisor?.whatsapp_numero,
                    `Hola${advisor ? ' ' + advisor.nombre : ''}, me interesa el Lote ${selectedLote.codigo} (${selectedLote.etapa || ''}, ${selectedLote.superficie} m2) en ${desarrollo.nombre}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-full py-3.5 rounded-2xl bg-[#b91c1c] hover:bg-red-800 text-white font-bold text-sm transition-colors"
                >
                  Apartar / Cotizar por WhatsApp
                </a>
              </div>
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-stone-200 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                      Inventario por Etapas
                    </h2>
                    <span className="text-xs font-semibold text-stone-400">
                      {filteredLotes.length} / {lotes.length}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar código o lote..."
                    className="w-full px-3.5 py-2 rounded-xl bg-[#FAFAFA] border border-stone-200 text-sm focus:outline-none focus:border-[#b91c1c]"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedEtapa}
                      onChange={(e) => setSelectedEtapa(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#FAFAFA] border border-stone-200 text-xs font-semibold"
                    >
                      {etapas.map((et) => (
                        <option key={et} value={et}>
                          {et === 'Todas' ? 'Todas las Etapas' : et}
                        </option>
                      ))}
                    </select>
                    <select
                      value={selectedEstado}
                      onChange={(e) => setSelectedEstado(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-[#FAFAFA] border border-stone-200 text-xs font-semibold"
                    >
                      <option value="Todos">Todos</option>
                      <option value="Disponible">Disponible</option>
                      <option value="Apartado">Apartado</option>
                      <option value="Vendido">Vendido</option>
                      <option value="Bloqueado">Bloqueado</option>
                    </select>
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#FAFAFA]">
                  {filteredLotes.length === 0 ? (
                    <p className="text-center text-xs text-stone-400 py-8">
                      {lotes.length === 0
                        ? 'Plano de preventa en preparación. Contáctanos por WhatsApp para disponibilidad.'
                        : 'No hay lotes con estos filtros.'}
                    </p>
                  ) : (
                    filteredLotes.slice(0, 120).map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedLote(l)}
                        className="w-full text-left p-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200/80 flex items-center justify-between"
                      >
                        <div>
                          <span className="font-bold text-sm text-stone-900">
                            Lote {l.numero_lote || l.codigo}
                          </span>
                          <span className="ml-2 text-[11px] font-semibold text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                            {l.etapa || l.manzana}
                          </span>
                          <p className="text-xs text-stone-500">
                            {l.superficie} m² {l.medidas_frente_fondo ? `· ${l.medidas_frente_fondo}` : ''}
                          </p>
                        </div>
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            l.estado === 'Disponible'
                              ? 'bg-emerald-500'
                              : l.estado === 'Apartado'
                              ? 'bg-amber-400'
                              : l.estado === 'Vendido'
                              ? 'bg-rose-500'
                              : 'bg-stone-400'
                          }`}
                        ></span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>

          {/* RIGHT SVG CANVAS */}
          <section className="flex-1 min-h-[540px] p-4 flex items-center justify-center">
            {plano && plano.archivo_svg ? (
              <div className="w-full h-full min-h-[520px] rounded-3xl bg-white border border-stone-200 shadow-sm relative overflow-hidden flex items-center justify-center">
                <div className="absolute top-4 right-4 z-20 flex items-center gap-1 bg-white/95 p-1.5 rounded-2xl shadow-md border border-stone-200">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(5, +(z + 0.5).toFixed(2)))}
                    className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                    className="w-8 h-8 rounded-lg bg-stone-100 hover:bg-stone-200 font-bold"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setZoom(1);
                      setPan({ x: 0, y: 0 });
                    }}
                    className="px-2.5 h-8 rounded-lg bg-stone-900 text-white text-xs font-bold"
                  >
                    {Math.round(zoom * 100)}%
                  </button>
                </div>

                <div
                  className={`w-full h-full overflow-hidden flex items-center justify-center ${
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
                >
                  <div
                    ref={svgContainerRef}
                    style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: 'center' }}
                    className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-[calc(100vh-13rem)] [&>svg]:object-contain"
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
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-stone-200 p-12 text-center max-w-lg">
                <h3 className="text-xl font-['Outfit'] font-bold text-stone-900 mb-2">
                  Masterplan en Etapa de Preventa
                </h3>
                <p className="text-sm text-stone-500 mb-6">{desarrollo.descripcion_corta}</p>
                <a
                  href={buildWhatsAppUrl(
                    advisor?.whatsapp_numero,
                    `Hola, me interesa recibir el brochure y lista de preventa de ${desarrollo.nombre}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex px-6 py-3 rounded-full bg-[#b91c1c] text-white text-sm font-bold"
                >
                  Solicitar Información por WhatsApp
                </a>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
