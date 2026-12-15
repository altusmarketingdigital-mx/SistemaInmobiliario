import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';

export default function PublicMap() {
  const { id } = useParams();
  const [selectedLote, setSelectedLote] = useState(null);
  const [data, setData] = useState({ proyecto: null, plano: null, lotes: [] });
  const [loading, setLoading] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedManzana, setSelectedManzana] = useState('Todas');
  const [selectedEstado, setSelectedEstado] = useState('Todos');
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0, moved: false });
  const svgContainerRef = useRef(null);

  useEffect(() => {
    const fetchPlanoInfo = async () => {
      try {
        const response = await api.get(`/proyectos/${id}/plano`);
        setData(response.data);
      } catch (error) {
        console.error('Error fetching map info', error);
      } finally {
        setLoading(false);
      }
    };
    fetchPlanoInfo();
  }, [id]);

  const proyecto = data.proyecto;
  const plano = data.plano;
  const dbLotes = data.lotes;
  const svgMarkup = useMemo(() => ({ __html: plano?.archivo_svg || '' }), [plano?.archivo_svg]);

  // Estadísticas en vivo
  const stats = useMemo(() => {
    const counts = { Disponible: 0, Apartado: 0, Vendido: 0 };
    dbLotes.forEach((l) => {
      if (counts[l.estado] !== undefined) counts[l.estado] += 1;
    });
    return counts;
  }, [dbLotes]);

  // Manzanas únicas ordenadas
  const manzanas = useMemo(() => {
    const set = new Set(dbLotes.map((l) => l.manzana).filter(Boolean));
    return ['Todas', ...Array.from(set).sort()];
  }, [dbLotes]);

  // Lotes filtrados para el explorador lateral
  const filteredLotes = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return dbLotes.filter((l) => {
      if (selectedManzana !== 'Todas' && l.manzana !== selectedManzana) return false;
      if (selectedEstado !== 'Todos' && l.estado !== selectedEstado) return false;
      if (q) {
        const codeMatch = String(l.codigo || '').toLowerCase().includes(q);
        const numMatch = String(l.numero_lote || '').toLowerCase().includes(q);
        const mzMatch = String(l.manzana || '').toLowerCase().includes(q);
        return codeMatch || numMatch || mzMatch;
      }
      return true;
    });
  }, [dbLotes, searchTerm, selectedManzana, selectedEstado]);

  // Sincronizar colores de lotes según estado y lote seleccionado
  useEffect(() => {
    if (!svgContainerRef.current || !dbLotes.length) return;
    const svgEl = svgContainerRef.current.querySelector('svg');
    if (!svgEl) return;

    const prevPulse = svgEl.querySelector('#__selected_pulse');
    if (prevPulse) prevPulse.remove();

    const statusMap = new Map(dbLotes.map((l) => [String(l.codigo).trim(), l.estado]));
    const selectedCode = selectedLote ? String(selectedLote.codigo).trim() : null;
    let selectedEl = null;

    svgEl.querySelectorAll('[id]').forEach((el) => {
      const code = String(el.id).trim();
      const estado = statusMap.get(code);
      if (!estado) return;

      if (el.tagName.toLowerCase() === 'circle') {
        el.setAttribute('r', '4.5');
      }

      if (selectedCode && code === selectedCode) {
        el.setAttribute('fill', 'rgba(220, 38, 38, 0.85)');
        el.setAttribute('stroke', '#991b1b');
        el.setAttribute('stroke-width', '0.9');
        selectedEl = el;
        return;
      }

      el.setAttribute('stroke-width', '0.6');

      if (estado === 'Disponible') {
        el.setAttribute('fill', 'rgba(16, 185, 129, 0.28)');
        el.setAttribute('stroke', '#059669');
      } else if (estado === 'Apartado') {
        el.setAttribute('fill', 'rgba(245, 158, 11, 0.42)');
        el.setAttribute('stroke', '#d97706');
      } else if (estado === 'Vendido') {
        el.setAttribute('fill', 'rgba(244, 63, 94, 0.42)');
        el.setAttribute('stroke', '#e11d48');
      }
    });

    if (selectedEl && selectedEl.parentNode) {
      selectedEl.parentNode.appendChild(selectedEl);
    }
  }, [dbLotes, plano, selectedLote]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center font-['Plus_Jakarta_Sans']">
        <div className="w-12 h-12 border-4 border-stone-200 border-t-[#b91c1c] rounded-full animate-spin"></div>
        <p className="mt-4 text-stone-500 font-medium text-sm tracking-wide">Cargando plano interactivo...</p>
      </div>
    );
  }

  if (!proyecto) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center text-stone-500 font-medium gap-4">
        <p>Proyecto no encontrado.</p>
        <Link to="/" className="px-5 py-2.5 rounded-full bg-stone-900 text-white text-sm font-bold">
          Volver a Desarrollos
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-5rem)] bg-[#F7F7F5] text-stone-900 flex flex-col font-['Plus_Jakarta_Sans']">
      {/* TOP CONTEXT BAR */}
      <header className="bg-white/90 backdrop-blur-xl border-b border-stone-200/80 px-4 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-20 z-30 shadow-[0_1px_12px_rgba(0,0,0,0.03)]">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-stone-700 border border-stone-200/80 transition-all text-xs font-semibold"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Desarrollos
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg lg:text-2xl font-['Outfit'] font-extrabold text-stone-900 tracking-tight">
                {proyecto.nombre}
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                Preventa Activa
              </span>
            </div>
            {proyecto.ubicacion && (
              <p className="text-xs text-stone-500 font-medium">{proyecto.ubicacion}</p>
            )}
          </div>
        </div>

        {/* LIVE STATS PILLS */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-xs text-stone-800 font-semibold">
              {stats.Disponible} <span className="hidden sm:inline text-stone-500 font-medium">Disponibles</span>
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
            <span className="text-xs text-stone-800 font-semibold">
              {stats.Apartado} <span className="hidden sm:inline text-stone-500 font-medium">Apartados</span>
            </span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-stone-200 shadow-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
            <span className="text-xs text-stone-800 font-semibold">
              {stats.Vendido} <span className="hidden sm:inline text-stone-500 font-medium">Vendidos</span>
            </span>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT SIDEBAR: LOT INSPECTOR OR EXPLORER */}
        <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-stone-200/80 flex flex-col lg:max-h-[calc(100vh-9.5rem)] overflow-hidden">
          {selectedLote ? (
            /* SELECTED LOT INSPECTOR */
            <div className="flex-1 overflow-y-auto p-5 lg:p-6 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                        selectedLote.estado === 'Disponible'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : selectedLote.estado === 'Apartado'
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {selectedLote.estado}
                    </span>
                    {selectedLote.manzana && (
                      <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-700 border border-stone-200 text-[11px] font-bold uppercase tracking-wider">
                        Manzana {selectedLote.manzana}
                      </span>
                    )}
                  </div>
                  <h2 className="text-3xl font-['Outfit'] font-black text-stone-900 tracking-tight">
                    Lote {selectedLote.numero_lote || selectedLote.codigo}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedLote(null)}
                  className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-500 hover:text-stone-900 transition-colors"
                  title="Volver al buscador"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* SUPERFICIE HIGHLIGHT */}
              <div className="p-4 rounded-2xl bg-[#FAFAFA] border border-stone-200/90 flex items-center justify-between shadow-xs">
                <div>
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    Superficie Total
                  </span>
                  <span className="text-2xl font-['Outfit'] font-black text-stone-900">
                    {Number(selectedLote.superficie).toLocaleString('es-MX', { maximumFractionDigits: 2 })} m²
                  </span>
                </div>
                <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-100 flex items-center justify-center text-[#b91c1c]">
                  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  </svg>
                </div>
              </div>

              {/* PRECIO SI EXISTE */}
              {Number(selectedLote.precio_m2) > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-[#FAFAFA] border border-stone-200">
                    <span className="block text-[11px] font-semibold text-stone-500">Precio por m²</span>
                    <span className="text-base font-bold text-stone-900">
                      ${Number(selectedLote.precio_m2).toLocaleString('es-MX')}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-2xl bg-stone-900 text-white shadow-sm">
                    <span className="block text-[11px] font-semibold text-stone-300">Inversión Total</span>
                    <span className="text-base font-black text-white">
                      ${(Number(selectedLote.superficie) * Number(selectedLote.precio_m2)).toLocaleString('es-MX')}
                    </span>
                  </div>
                </div>
              )}

              {/* MEDIDAS Y COLINDANCIAS */}
              {selectedLote.descripcion && (
                <div className="rounded-2xl bg-[#FAFAFA] border border-stone-200/90 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700 mb-3 flex items-center gap-2">
                    <svg className="w-4 h-4 text-[#b91c1c]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                    Medidas y Colindancias
                  </h3>
                  <div className="space-y-2">
                    {selectedLote.descripcion.split('\n').map((linea, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-white border border-stone-200/80 text-xs text-stone-700 leading-relaxed font-medium"
                      >
                        {linea}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* CTA */}
              <div className="pt-2 space-y-2.5">
                <a
                  href={`https://wa.me/523312345678?text=Hola,%20me%20interesa%20el%20lote%20${selectedLote.codigo}${selectedLote.manzana ? '%20(Manzana%20' + selectedLote.manzana + ')' : ''}%20de%20${selectedLote.superficie}m2%20en%20${encodeURIComponent(proyecto.nombre)}.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full bg-[#b91c1c] hover:bg-red-800 text-white font-bold text-sm py-3.5 rounded-2xl transition-all shadow-lg shadow-red-900/15 active:scale-[0.98]"
                >
                  Solicitar Cotización por WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedLote(null)}
                  className="w-full py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-600 text-xs font-semibold transition-colors"
                >
                  Explorar otros lotes
                </button>
              </div>
            </div>
          ) : (
            /* LOT EXPLORER & FILTERS */
            <div className="flex-1 flex flex-col overflow-hidden">
              <div className="p-4 lg:p-5 border-b border-stone-200/80 space-y-3 bg-white">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-widest text-stone-800">
                    Explorador de Lotes
                  </h2>
                  <span className="text-xs font-semibold text-stone-400">
                    {filteredLotes.length} de {dbLotes.length}
                  </span>
                </div>

                {/* SEARCH INPUT */}
                <div className="relative">
                  <svg
                    className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Buscar lote (ej. 145) o manzana..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAFAFA] border border-stone-200 text-sm text-stone-900 placeholder-stone-400 focus:outline-none focus:border-[#b91c1c] focus:bg-white transition-all"
                  />
                </div>

                {/* FILTER SELECTS */}
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={selectedManzana}
                    onChange={(e) => setSelectedManzana(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#FAFAFA] border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#b91c1c]"
                  >
                    {manzanas.map((mz) => (
                      <option key={mz} value={mz}>
                        {mz === 'Todas' ? 'Todas las Manzanas' : `Manzana ${mz}`}
                      </option>
                    ))}
                  </select>
                  <select
                    value={selectedEstado}
                    onChange={(e) => setSelectedEstado(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#FAFAFA] border border-stone-200 text-xs font-semibold text-stone-700 focus:outline-none focus:border-[#b91c1c]"
                  >
                    <option value="Todos">Todos los Estados</option>
                    <option value="Disponible">Disponible</option>
                    <option value="Apartado">Apartado</option>
                    <option value="Vendido">Vendido</option>
                  </select>
                </div>
              </div>

              {/* SCROLLABLE LIST */}
              <div className="flex-1 overflow-y-auto p-3 space-y-1.5 bg-[#FAFAFA]">
                {filteredLotes.slice(0, 120).map((lote) => (
                  <button
                    key={lote.id}
                    type="button"
                    onClick={() => setSelectedLote(lote)}
                    className="w-full text-left p-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200/70 hover:border-stone-300 transition-all flex items-center justify-between group shadow-[0_1px_2px_rgba(0,0,0,0.02)]"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-stone-900 group-hover:text-[#b91c1c] transition-colors">
                          Lote {lote.numero_lote || lote.codigo}
                        </span>
                        {lote.manzana && (
                          <span className="text-[11px] font-semibold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                            {lote.manzana}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-stone-500">
                        {Number(lote.superficie).toLocaleString('es-MX', { maximumFractionDigits: 2 })} m²
                      </span>
                    </div>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        lote.estado === 'Disponible'
                          ? 'bg-emerald-500'
                          : lote.estado === 'Apartado'
                          ? 'bg-amber-400'
                          : 'bg-rose-500'
                      }`}
                      title={lote.estado}
                    ></span>
                  </button>
                ))}
                {filteredLotes.length > 120 && (
                  <p className="text-center text-[11px] text-stone-400 py-2">
                    Mostrando primeros 120 resultados. Usa el buscador para filtrar.
                  </p>
                )}
                {filteredLotes.length === 0 && (
                  <p className="text-center text-xs text-stone-400 py-8">
                    No se encontraron lotes con esos filtros.
                  </p>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* RIGHT CANVAS: FULL-HEIGHT INTERACTIVE MAP */}
        <section className="flex-1 min-h-[540px] lg:min-h-[calc(100vh-9.5rem)] relative bg-[#F3F3F0] overflow-hidden flex items-center justify-center p-3 lg:p-5">
          {plano && plano.archivo_svg ? (
            <div className="w-full h-full rounded-3xl bg-white shadow-[0_8px_30px_rgba(0,0,0,0.06)] border border-stone-200/80 relative overflow-hidden flex items-center justify-center">
              {/* FLOATING ZOOM TOOLBAR */}
              <div className="absolute top-4 right-4 z-20 flex items-center gap-1 bg-white/95 backdrop-blur-md p-1.5 rounded-2xl shadow-lg border border-stone-200/90">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(6, +(z + 0.5).toFixed(2)))}
                  className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-lg flex items-center justify-center transition-colors"
                  title="Acercar"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(2)))}
                  className="w-9 h-9 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-lg flex items-center justify-center transition-colors"
                  title="Alejar"
                >
                  −
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="px-3 h-9 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs transition-colors"
                  title="Restablecer vista"
                >
                  {Math.round(zoom * 100)}%
                </button>
              </div>

              {/* BOTTOM HINT PILL */}
              <div className="hidden sm:flex items-center gap-2 absolute bottom-4 left-4 z-20 px-3.5 py-2 rounded-full bg-white/95 backdrop-blur-md text-stone-600 text-xs font-medium shadow-md border border-stone-200/80 pointer-events-none">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Rueda del ratón para zoom · Arrastra para moverte · Haz clic en un lote
              </div>

              <div
                className={`w-full h-full min-h-[500px] overflow-hidden flex items-center justify-center ${
                  isDragging ? 'cursor-grabbing' : 'cursor-grab'
                }`}
                onWheel={(e) => {
                  e.preventDefault();
                  const delta = e.deltaY < 0 ? 0.35 : -0.35;
                  setZoom((z) => {
                    const next = Math.min(6, Math.max(1, +(z + delta).toFixed(2)));
                    if (next === 1) setPan({ x: 0, y: 0 });
                    return next;
                  });
                }}
                onMouseDown={(e) => {
                  setIsDragging(true);
                  dragStartRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    panX: pan.x,
                    panY: pan.y,
                    moved: false,
                  };
                }}
                onMouseMove={(e) => {
                  if (!isDragging) return;
                  const dx = e.clientX - dragStartRef.current.x;
                  const dy = e.clientY - dragStartRef.current.y;
                  if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
                    dragStartRef.current.moved = true;
                  }
                  setPan({
                    x: dragStartRef.current.panX + dx,
                    y: dragStartRef.current.panY + dy,
                  });
                }}
                onMouseUp={() => setIsDragging(false)}
                onMouseLeave={() => setIsDragging(false)}
              >
                <div
                  ref={svgContainerRef}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                  className="w-full h-full flex items-center justify-center [&>svg]:w-full [&>svg]:h-full [&>svg]:max-h-[calc(100vh-11rem)] [&>svg]:object-contain transition-transform duration-75"
                  dangerouslySetInnerHTML={svgMarkup}
                  onClick={(e) => {
                    if (dragStartRef.current.moved) return;
                    let target = e.target;
                    let found = false;
                    while (target && target !== e.currentTarget && !found) {
                      if (target.id) {
                        const loteInfo = dbLotes.find(
                          (l) => String(l.codigo).trim() === String(target.id).trim()
                        );
                        if (loteInfo) {
                          setSelectedLote(loteInfo);
                          found = true;
                        }
                      }
                      target = target.parentNode;
                    }
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="text-stone-400 font-medium text-lg">
              Aún no hay un plano interactivo configurado.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
