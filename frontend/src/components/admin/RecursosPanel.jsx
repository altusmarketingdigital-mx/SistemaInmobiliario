import React, { useEffect, useState } from 'react';
import api from '../../api';

export default function RecursosPanel({ activeDesarrollo, userRole }) {
  const [recursos, setRecursos] = useState([]);
  const [categoriaFilter, setCategoriaFilter] = useState('TODAS');
  const [form, setForm] = useState({
    categoria: 'KIT_PUBLICITARIO',
    titulo: '',
    descripcion: '',
    archivo_url: '',
    tipo_archivo: 'PDF',
  });
  const canEdit = userRole === 'ADMIN' || userRole === 'DOCUMENTACION' || userRole === 'GERENTE';

  const loadRecursos = async () => {
    try {
      const params = new URLSearchParams();
      if (activeDesarrollo) params.set('desarrollo_id', activeDesarrollo.id);
      if (categoriaFilter !== 'TODAS') params.set('categoria', categoriaFilter);
      const res = await api.get(`/admin/recursos?${params.toString()}`);
      setRecursos(res.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadRecursos();
  }, [activeDesarrollo?.id, categoriaFilter]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!activeDesarrollo) return;
    try {
      await api.post('/admin/recursos', { ...form, desarrollo_id: activeDesarrollo.id });
      setForm({ categoria: 'KIT_PUBLICITARIO', titulo: '', descripcion: '', archivo_url: '', tipo_archivo: 'PDF' });
      loadRecursos();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al registrar recurso');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <div>
          <h3 className="text-lg font-bold text-stone-900">
            Centro de Recursos, Publicidad y Contratos — {activeDesarrollo?.nombre || 'Todos'}
          </h3>
          <p className="text-xs text-stone-500">
            Material autorizado para descargar o compartir directo por WhatsApp con clientes.
          </p>
        </div>
        <select
          value={categoriaFilter}
          onChange={(e) => setCategoriaFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-bold"
        >
          <option value="TODAS">Todas las Categorías</option>
          <option value="KIT_PUBLICITARIO">Kit Publicitario (Renders / Brochures)</option>
          <option value="LISTAS_PRECIOS_FICHAS">Listas de Precios y Fichas</option>
          <option value="CONTRATOS_LEGAL">Contratos y Legal</option>
        </select>
      </div>

      {canEdit && (
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-5 gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <select
            value={form.categoria}
            onChange={(e) => setForm({ ...form, categoria: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
          >
            <option value="KIT_PUBLICITARIO">Kit Publicitario</option>
            <option value="LISTAS_PRECIOS_FICHAS">Listas / Fichas</option>
            <option value="CONTRATOS_LEGAL">Contratos / Legal</option>
          </select>
          <input
            type="text"
            placeholder="Título del documento"
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            required
          />
          <input
            type="url"
            placeholder="URL del archivo / PDF / Video"
            value={form.archivo_url}
            onChange={(e) => setForm({ ...form, archivo_url: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            required
          />
          <input
            type="text"
            placeholder="Descripción breve"
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
          />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#b91c1c] text-white text-xs font-bold">
            + Subir Recurso
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {recursos.map((r) => (
          <div key={r.id} className="p-4 rounded-xl border border-stone-200 bg-[#FAFAFA] flex flex-col justify-between gap-3">
            <div>
              <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] font-bold uppercase">
                {r.categoria.replace(/_/g, ' ')}
              </span>
              <h4 className="font-bold text-stone-900 mt-2">{r.titulo}</h4>
              <p className="text-xs text-stone-500 mt-1">{r.descripcion}</p>
            </div>
            <div className="flex gap-2 pt-2">
              <a
                href={r.archivo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 text-center py-2 rounded-lg bg-stone-900 text-white text-xs font-bold hover:bg-[#b91c1c]"
              >
                Abrir ({r.tipo_archivo})
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${r.titulo} (${r.desarrollo_nombre}): ${r.archivo_url}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                WhatsApp
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
