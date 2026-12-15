import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('Conectando...'); // Feedback visual mientras carga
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
        let errorMsg = 'Error interno del servidor (Revisa la conexión a Neon DB).';
        if (errorData) {
          errorMsg = typeof errorData === 'string' ? errorData : (errorData.message || JSON.stringify(errorData));
        }
        setError(errorMsg);
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Subtle Light Architectural Glow */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[25%] -right-[10%] w-[55%] h-[55%] rounded-full bg-red-100/50 blur-[120px]"></div>
        <div className="absolute -bottom-[20%] -left-[10%] w-[45%] h-[45%] rounded-full bg-stone-200/60 blur-[120px]"></div>
      </div>

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-[0_20px_60px_rgba(0,0,0,0.06)] p-8 sm:p-10 border border-stone-200/80">
        <div className="text-center mb-8">
          <div className="mx-auto w-14 h-14 bg-red-50 border border-red-100 rounded-2xl flex items-center justify-center mb-4">
            <svg className="w-7 h-7 text-[#b91c1c]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-3xl font-['Outfit'] font-black text-stone-900 tracking-tight">Bienvenido</h2>
          <p className="text-stone-500 mt-1.5 text-sm">Ingresa tus credenciales para administrar el sistema</p>
        </div>

        {error && <div className="mb-6 p-4 bg-red-50 text-[#b91c1c] rounded-xl text-sm font-medium border border-red-100">{error}</div>}

        <form onSubmit={handleLogin} className="space-y-5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-2">Correo Electrónico</label>
            <input 
              type="email" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#FAFAFA] border border-stone-200 focus:bg-white focus:border-[#b91c1c] transition-all outline-none text-sm text-stone-900"
              placeholder="admin@1k6.com"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-2">Contraseña</label>
            <input 
              type="password" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-[#FAFAFA] border border-stone-200 focus:bg-white focus:border-[#b91c1c] transition-all outline-none text-sm text-stone-900"
              placeholder="••••••••"
              required
            />
          </div>
          <button 
            type="submit" 
            className="w-full py-3.5 bg-[#b91c1c] hover:bg-red-800 text-white font-bold rounded-xl shadow-md transition-all active:scale-[0.99] mt-2 text-sm"
          >
            Iniciar Sesión
          </button>
        </form>
      </div>
    </div>
  );
}
