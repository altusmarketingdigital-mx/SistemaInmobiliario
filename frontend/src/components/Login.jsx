import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Lock, ArrowLeft } from 'lucide-react';
import api from '../api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await api.post('/auth/login', { email, password });
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      navigate('/admin');
    } catch (err) {
      console.error(err);
      if (!err.response) {
        setError('Error de conexión con el servidor backend.');
      } else if (err.response.status === 401) {
        setError('Credenciales inválidas. Verifica tu correo y contraseña.');
      } else {
        const errorData = err.response.data?.error;
        let errorMsg = 'Error interno del servidor.';
        if (errorData) {
          errorMsg = typeof errorData === 'string' ? errorData : (errorData.message || JSON.stringify(errorData));
        }
        setError(errorMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-4 relative overflow-hidden font-['Inter']">
      <div className="absolute -top-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-amber-100/50 blur-[120px] pointer-events-none"></div>
      <div className="absolute -bottom-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-slate-200/70 blur-[120px] pointer-events-none"></div>

      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-md p-8 sm:p-10 border border-slate-200">
        <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0F172A] mb-6 transition-colors">
          <ArrowLeft className="w-3.5 h-3.5" /> Volver al sitio web
        </Link>

        <div className="text-center mb-8">
          <div className="mx-auto w-14 h-14 bg-[#0F172A] rounded-2xl flex items-center justify-center mb-4 shadow-sm">
            <Lock className="w-6 h-6 text-amber-400" />
          </div>
          <h2 className="text-2xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A] tracking-tight">
            Portal Invertickets SAPI
          </h2>
          <p className="text-slate-500 mt-1 text-sm">Ingresa tus credenciales para acceder al ecosistema</p>
        </div>

        {error && (
          <div className="mb-5 p-3.5 bg-red-50 text-red-700 rounded-xl text-xs font-semibold border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Correo Electrónico
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:bg-white focus:border-[#0F172A] transition-all outline-none text-sm text-[#0F172A]"
              placeholder="admin@1k6.com"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Contraseña
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#F8FAFC] border border-slate-200 focus:bg-white focus:border-[#0F172A] transition-all outline-none text-sm text-[#0F172A]"
              placeholder="••••••••"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 min-h-[44px] bg-[#0F172A] hover:bg-[#1E293B] text-white font-semibold rounded-xl shadow-sm transition-all text-sm disabled:opacity-60"
          >
            {loading ? 'Validando acceso...' : 'Iniciar Sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
