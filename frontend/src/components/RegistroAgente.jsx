import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { UserPlus, ShieldCheck, ArrowRight, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import api from '../api';

export default function RegistroAgente() {
  const location = useLocation();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    nombre: '',
    email: '',
    whatsapp_numero: '',
    password: '',
    codigo_referido: '',
    codigo_patrocinador: '',
  });
  const [sponsorInfo, setSponsorInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const ref = (params.get('ref') || params.get('patrocinador') || '').trim().toUpperCase();
    if (ref) {
      setForm((prev) => ({ ...prev, codigo_patrocinador: ref }));
      api
        .get(`/auth/patrocinador/${encodeURIComponent(ref)}`)
        .then((res) => setSponsorInfo(res.data))
        .catch(() => setSponsorInfo(null));
    }
  }, [location.search]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/registro-agente', form);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      navigate('/app/jerarquias');
    } catch (err) {
      setError(err.response?.data?.error || 'No se pudo completar el registro. Verifica tus datos.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] px-6 sm:px-8 py-6 text-white border-b border-amber-500/30">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/10 border border-amber-400/40 flex items-center justify-center">
                <UserPlus className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400 block">
                  Invertickets SAPI · Red Comercial
                </span>
                <h1 className="font-['Plus_Jakarta_Sans'] text-xl font-bold tracking-tight">
                  Registro de Nuevo Agente
                </h1>
              </div>
            </div>
            <Link
              to="/"
              className="text-xs font-semibold text-slate-300 hover:text-amber-400 transition-colors"
            >
              Inicio
            </Link>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-5">
          {sponsorInfo && (
            <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-emerald-200 flex items-center gap-3 text-xs">
              <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
              <div>
                <span className="text-slate-600">Invitado / Patrocinado por: </span>
                <strong className="text-[#0F172A]">{sponsorInfo.nombre}</strong>{' '}
                <span className="font-mono text-[#059669] font-bold">({sponsorInfo.codigo_referido})</span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Nombre Completo *
              </label>
              <input
                type="text"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. Ana Sofía Morales"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Correo Electrónico *
                </label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="agente@correo.com"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  WhatsApp (con lada) *
                </label>
                <input
                  type="tel"
                  value={form.whatsapp_numero}
                  onChange={(e) => setForm({ ...form, whatsapp_numero: e.target.value })}
                  placeholder="+523312345678"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Contraseña (mín. 6) *
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:outline-none focus:border-[#0F172A]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Código de Referido (Opcional)
                </label>
                <input
                  type="text"
                  value={form.codigo_referido}
                  onChange={(e) => setForm({ ...form, codigo_referido: e.target.value.toUpperCase() })}
                  placeholder="Automático si vacío"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-mono uppercase focus:outline-none focus:border-[#0F172A]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Código de Patrocinador / Quien te invita (Opcional)
              </label>
              <input
                type="text"
                value={form.codigo_patrocinador}
                onChange={(e) => setForm({ ...form, codigo_patrocinador: e.target.value.toUpperCase() })}
                placeholder="Ej. RODOLFO01"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm font-mono uppercase focus:outline-none focus:border-[#0F172A]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] py-3.5 rounded-xl bg-[#0F172A] hover:bg-amber-600 disabled:opacity-60 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4 text-amber-400" />}
              {loading ? 'Creando cuenta de asesor...' : 'Registrarme y Entrar al Backoffice'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-500">
            ¿Ya tienes una cuenta de asesor?{' '}
            <Link to="/login" className="font-bold text-[#0F172A] hover:text-amber-600 transition-colors">
              Iniciar sesión
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
