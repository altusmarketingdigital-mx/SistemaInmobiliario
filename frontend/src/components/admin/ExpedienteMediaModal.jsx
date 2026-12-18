import React, { useEffect, useState } from 'react';
import { Image, Video, FileText, Upload, Trash2, ExternalLink, X, Loader2 } from 'lucide-react';
import api from '../../api';

const DOC_CATEGORIES = [
  { value: 'PREDIAL', label: 'Predial' },
  { value: 'PAGO_SERVICIOS', label: 'Pagos de Servicios (CFE / Agua / Gas)' },
  { value: 'LIBERTAD_GRAVAMEN', label: 'Libertad de Gravamen' },
  { value: 'ESCRITURA', label: 'Escritura Pública' },
  { value: 'OTRO_DOCUMENTO', label: 'Otro Documento' },
];

export default function ExpedienteMediaModal({ propiedad, onClose, onUpdated }) {
  const [tab, setTab] = useState('DOCUMENTOS');
  const [archivos, setArchivos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    categoria: 'PREDIAL',
    titulo: '',
    archivo_url: '',
    mime_type: '',
    tamano_bytes: 0,
  });

  const loadArchivos = async () => {
    if (!propiedad) return;
    setLoading(true);
    try {
      const res = await api.get(`/admin/propiedades/${propiedad.id}/archivos`);
      setArchivos(res.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArchivos();
  }, [propiedad?.id]);

  useEffect(() => {
    if (tab === 'FOTOS') setForm((f) => ({ ...f, categoria: 'FOTO' }));
    else if (tab === 'VIDEOS') setForm((f) => ({ ...f, categoria: 'VIDEO' }));
    else setForm((f) => ({ ...f, categoria: 'PREDIAL' }));
  }, [tab]);

  if (!propiedad) return null;

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      alert('El archivo excede 6 MB. Para archivos más pesados pega un enlace externo (Drive / YouTube / Storage).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({
        ...prev,
        titulo: prev.titulo || file.name,
        archivo_url: String(reader.result || ''),
        mime_type: file.type,
        tamano_bytes: file.size,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.archivo_url) {
      alert('Selecciona un archivo de tu equipo o pega una URL.');
      return;
    }
    setUploading(true);
    try {
      await api.post(`/admin/propiedades/${propiedad.id}/archivos`, form);
      setForm((prev) => ({ ...prev, titulo: '', archivo_url: '', mime_type: '', tamano_bytes: 0 }));
      await loadArchivos();
      if (onUpdated) onUpdated();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al subir archivo');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (archivoId) => {
    if (!window.confirm('¿Eliminar este archivo del expediente?')) return;
    try {
      await api.delete(`/admin/propiedades/archivos/${archivoId}`);
      loadArchivos();
    } catch (err) {
      alert('Error al eliminar');
    }
  };

  const fotos = archivos.filter((a) => a.categoria === 'FOTO');
  const videos = archivos.filter((a) => a.categoria === 'VIDEO');
  const docs = archivos.filter((a) => !['FOTO', 'VIDEO'].includes(a.categoria));

  const visibleList = tab === 'FOTOS' ? fotos : tab === 'VIDEOS' ? videos : docs;

  return (
    <div className="fixed inset-0 z-50 bg-[#0F172A]/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
        <div className="bg-[#0F172A] text-white px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400 block">
              Expediente Multimedia &amp; Legal · {propiedad.folio_propiedad}
            </span>
            <h3 className="font-bold text-base">{propiedad.titulo}</h3>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-300 hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pestañas */}
        <div className="px-6 pt-4 pb-2 border-b border-slate-200 flex flex-wrap gap-2 bg-[#F8FAFC]">
          {[
            { id: 'DOCUMENTOS', label: `Documentos (${docs.length})`, Icon: FileText },
            { id: 'FOTOS', label: `Fotos (${fotos.length})`, Icon: Image },
            { id: 'VIDEOS', label: `Videos (${videos.length})`, Icon: Video },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                tab === id ? 'bg-[#0F172A] text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              <Icon className="w-4 h-4 text-amber-400" />
              {label}
            </button>
          ))}
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          {/* Formulario subida */}
          <form onSubmit={handleSubmit} className="p-4 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-3 text-xs">
            <div className="font-bold text-[#0F172A] uppercase tracking-wider">
              Subir {tab === 'FOTOS' ? 'Fotografía' : tab === 'VIDEOS' ? 'Video' : 'Documento Legal (Predial, Servicios, Gravamen...)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {tab === 'DOCUMENTOS' && (
                <select
                  value={form.categoria}
                  onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  {DOC_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                placeholder="Título / Descripción (ej. Predial 2026, Recibo CFE...)"
                value={form.titulo}
                onChange={(e) => setForm({ ...form, titulo: e.target.value })}
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 bg-white hover:border-[#0F172A] cursor-pointer font-semibold text-slate-700">
                <Upload className="w-4 h-4 text-amber-600" />
                <span>{form.archivo_url.startsWith('data:') ? 'Archivo cargado listo' : 'Subir archivo (PDF / Imagen / Video)'}</span>
                <input
                  type="file"
                  accept={tab === 'FOTOS' ? 'image/*' : tab === 'VIDEOS' ? 'video/*' : '.pdf,image/*'}
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <input
                type="url"
                placeholder="O pega URL (YouTube, Drive, Storage...)"
                value={form.archivo_url.startsWith('data:') ? '' : form.archivo_url}
                onChange={(e) => setForm({ ...form, archivo_url: e.target.value })}
                className="px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={uploading}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#059669] hover:bg-emerald-700 text-white font-bold"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Guardar en Expediente
              </button>
            </div>
          </form>

          {/* Listado */}
          {loading ? (
            <p className="text-center text-xs text-slate-400 py-6">Cargando expediente...</p>
          ) : visibleList.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-6">No hay archivos registrados en esta categoría.</p>
          ) : tab === 'FOTOS' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {visibleList.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <img src={item.archivo_url} alt={item.titulo} className="w-full h-32 object-cover" />
                  <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold truncate">{item.titulo}</span>
                    <button type="button" onClick={() => handleDelete(item.id)} className="text-rose-600 hover:text-rose-800">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {visibleList.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px] mr-2">
                      {item.categoria.replace(/_/g, ' ')}
                    </span>
                    <strong className="text-[#0F172A]">{item.titulo}</strong>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Subido el {new Date(item.created_at).toLocaleDateString('es-MX')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={item.archivo_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={item.archivo_url.startsWith('data:') ? item.titulo : undefined}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white font-bold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Ver / Descargar
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
