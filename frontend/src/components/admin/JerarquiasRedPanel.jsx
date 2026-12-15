import React, { useEffect, useState } from 'react';
import api from '../../api';

export default function JerarquiasRedPanel({ userRole }) {
  const [jerarquias, setJerarquias] = useState([]);
  const [agentes, setAgentes] = useState([]);
  const [newRank, setNewRank] = useState({ nombre_rango: '', minimo_agentes_red: 0, porcentaje_bono_grupo: 0, orden_nivel: 1 });
  const [newAgent, setNewAgent] = useState({
    nombre: '',
    email: '',
    password: '',
    whatsapp_numero: '52',
    codigo_referido: '',
    patrocinador_id: '',
    jerarquia_id: '',
  });
  const isAdmin = userRole === 'ADMIN' || userRole === 'GERENTE';

  const loadData = async () => {
    try {
      const [jRes, aRes] = await Promise.all([
        api.get('/admin/jerarquias'),
        api.get('/admin/jerarquias/agentes'),
      ]);
      setJerarquias(jRes.data || []);
      setAgentes(aRes.data || []);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateRank = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/jerarquias', newRank);
      setNewRank({ nombre_rango: '', minimo_agentes_red: 0, porcentaje_bono_grupo: 0, orden_nivel: jerarquias.length + 1 });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al crear rango');
    }
  };

  const handleUpdateRank = async (j) => {
    const nuevoMin = prompt(`Mínimo de agentes en red para "${j.nombre_rango}":`, j.minimo_agentes_red);
    if (nuevoMin === null) return;
    const nuevoBono = prompt(`Porcentaje bono de grupo (%) para "${j.nombre_rango}":`, j.porcentaje_bono_grupo);
    if (nuevoBono === null) return;
    try {
      await api.put(`/admin/jerarquias/${j.id}`, {
        minimo_agentes_red: Number(nuevoMin),
        porcentaje_bono_grupo: Number(nuevoBono),
      });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al actualizar');
    }
  };

  const handleDeleteRank = async (id) => {
    if (!confirm('¿Eliminar este nivel de jerarquía?')) return;
    await api.delete(`/admin/jerarquias/${id}`);
    loadData();
  };

  const handleCreateAgent = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/jerarquias/agentes', newAgent);
      setNewAgent({
        nombre: '',
        email: '',
        password: '',
        whatsapp_numero: '52',
        codigo_referido: '',
        patrocinador_id: '',
        jerarquia_id: '',
      });
      loadData();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al crear asesor');
    }
  };

  return (
    <div className="space-y-8">
      {/* CONFIGURACIÓN DE JERARQUÍAS */}
      {isAdmin && (
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
          <div>
            <h3 className="text-lg font-bold text-stone-900">Niveles de Jerarquía Editables</h3>
            <p className="text-xs text-stone-500">
              Define rangos, metas de reclutamiento y porcentajes de bono de grupo sin tocar código.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {jerarquias.map((j) => (
              <div key={j.id} className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex flex-col justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase text-stone-400">Nivel {j.orden_nivel}</span>
                  <h4 className="font-bold text-stone-900">{j.nombre_rango}</h4>
                  <p className="text-xs text-stone-600 mt-1">Meta red: <strong>{j.minimo_agentes_red}</strong> agentes</p>
                  <p className="text-xs text-[#b91c1c] font-bold">Bono grupo: {j.porcentaje_bono_grupo}%</p>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateRank(j)}
                    className="flex-1 py-1.5 rounded-lg bg-white border border-stone-200 text-xs font-semibold hover:bg-stone-100"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRank(j.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateRank} className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2 border-t border-stone-100">
            <input
              type="text"
              placeholder="Nombre rango (ej. Master)"
              value={newRank.nombre_rango}
              onChange={(e) => setNewRank({ ...newRank, nombre_rango: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
              required
            />
            <input
              type="number"
              placeholder="Mín. agentes"
              value={newRank.minimo_agentes_red}
              onChange={(e) => setNewRank({ ...newRank, minimo_agentes_red: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="number"
              step="0.1"
              placeholder="Bono %"
              value={newRank.porcentaje_bono_grupo}
              onChange={(e) => setNewRank({ ...newRank, porcentaje_bono_grupo: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <input
              type="number"
              placeholder="Orden"
              value={newRank.orden_nivel}
              onChange={(e) => setNewRank({ ...newRank, orden_nivel: Number(e.target.value) })}
              className="px-3 py-2 rounded-xl border border-stone-200 text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold hover:bg-[#b91c1c]">
              + Agregar Rango
            </button>
          </form>
        </div>
      )}

      {/* RED DE AGENTES Y ÁRBOL GENEALÓGICO */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-xs space-y-5">
        <div>
          <h3 className="text-lg font-bold text-stone-900">Red de Asesores, WhatsApp y Enlaces de Referido</h3>
          <p className="text-xs text-stone-500">
            Cada asesor tiene un enlace único <code>?ref=CODIGO</code> que atribuye leads y conversaciones de WhatsApp.
          </p>
        </div>

        {isAdmin && (
          <form onSubmit={handleCreateAgent} className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
            <input
              type="text"
              placeholder="Nombre completo"
              value={newAgent.nombre}
              onChange={(e) => setNewAgent({ ...newAgent, nombre: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
              required
            />
            <input
              type="email"
              placeholder="Correo"
              value={newAgent.email}
              onChange={(e) => setNewAgent({ ...newAgent, email: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
              required
            />
            <input
              type="text"
              placeholder="WhatsApp (ej. 523312345678)"
              value={newAgent.whatsapp_numero}
              onChange={(e) => setNewAgent({ ...newAgent, whatsapp_numero: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
              required
            />
            <input
              type="text"
              placeholder="Código referido (opcional)"
              value={newAgent.codigo_referido}
              onChange={(e) => setNewAgent({ ...newAgent, codigo_referido: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            />
            <select
              value={newAgent.patrocinador_id}
              onChange={(e) => setNewAgent({ ...newAgent, patrocinador_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            >
              <option value="">Sin patrocinador</option>
              {agentes.map((a) => (
                <option key={a.id} value={a.id}>
                  Patrocinador: {a.nombre}
                </option>
              ))}
            </select>
            <select
              value={newAgent.jerarquia_id}
              onChange={(e) => setNewAgent({ ...newAgent, jerarquia_id: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            >
              <option value="">Rango automático</option>
              {jerarquias.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.nombre_rango}
                </option>
              ))}
            </select>
            <input
              type="password"
              placeholder="Contraseña inicial"
              value={newAgent.password}
              onChange={(e) => setNewAgent({ ...newAgent, password: e.target.value })}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-[#b91c1c] text-white text-xs font-bold hover:bg-red-800">
              + Registrar Asesor
            </button>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 text-xs uppercase">
              <tr>
                <th className="p-3">Asesor</th>
                <th className="p-3">Rango</th>
                <th className="p-3">WhatsApp</th>
                <th className="p-3">Patrocinador</th>
                <th className="p-3">Red</th>
                <th className="p-3">Enlace Referido</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {agentes.map((a) => (
                <tr key={a.id} className="hover:bg-stone-50">
                  <td className="p-3">
                    <div className="font-bold text-stone-900">{a.nombre}</div>
                    <div className="text-xs text-stone-500">{a.email}</div>
                  </td>
                  <td className="p-3">
                    <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-800 text-xs font-bold">
                      {a.nombre_rango || a.rol}
                    </span>
                  </td>
                  <td className="p-3 text-xs font-medium text-stone-700">{a.whatsapp_numero || '—'}</td>
                  <td className="p-3 text-xs text-stone-600">{a.patrocinador_nombre || 'Directo'}</td>
                  <td className="p-3 font-bold text-stone-900">{a.invitados_count || 0}</td>
                  <td className="p-3">
                    {a.codigo_referido ? (
                      <code className="text-xs bg-emerald-50 text-emerald-800 px-2 py-1 rounded border border-emerald-200">
                        ?ref={a.codigo_referido}
                      </code>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
