import React, { useEffect, useState, useMemo } from 'react';
import { Building2, TrendingUp, Wallet, AlertTriangle, Copy, Check, Share2 } from 'lucide-react';
import api from '../../api';

export default function ResumenEjecutivoPanel({ activeDesarrollo, lotes, userRole, currentUser }) {
  const [cobranzaKpis, setCobranzaKpis] = useState({
    total_contratado: 0,
    ingresos_mes: 0,
    ingresos_acumulado: 0,
    saldo_por_cobrar: 0,
    cartera_vencida_monto: 0,
    cartera_vencida_clientes: 0,
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const loadCobranza = async () => {
      if (userRole === 'PROPIETARIO_APORTANTE') return;
      try {
        const q = activeDesarrollo ? `?desarrollo_id=${activeDesarrollo.id}` : '';
        const res = await api.get(`/admin/pagos-cobranza/dashboard${q}`);
        if (res.data?.kpis) setCobranzaKpis(res.data.kpis);
      } catch (e) {
        console.error(e);
      }
    };
    loadCobranza();
  }, [activeDesarrollo?.id, userRole]);

  const lotStats = useMemo(() => {
    const c = { Disponible: 0, Apartado: 0, Vendido: 0, Bloqueado: 0 };
    lotes.forEach((l) => {
      if (c[l.estado] !== undefined) c[l.estado] += 1;
    });
    const total = lotes.length || 1;
    return { ...c, total: lotes.length, pctDisp: Math.round((c.Disponible * 100) / total) };
  }, [lotes]);

  const stageBreakdown = useMemo(() => {
    const map = {};
    lotes.forEach((l) => {
      const et = l.etapa || 'General';
      if (!map[et]) map[et] = { etapa: et, total: 0, vendidos: 0, apartados: 0, disponibles: 0 };
      map[et].total += 1;
      if (l.estado === 'Vendido') map[et].vendidos += 1;
      else if (l.estado === 'Apartado') map[et].apartados += 1;
      else if (l.estado === 'Disponible') map[et].disponibles += 1;
    });
    return Object.values(map).slice(0, 6);
  }, [lotes]);

  const refLink = currentUser?.codigo_referido
    ? `${window.location.origin}/#/?ref=${currentUser.codigo_referido}`
    : `${window.location.origin}/#/`;

  const copyRefLink = () => {
    navigator.clipboard?.writeText(refLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Donut SVG math
  const r = 52;
  const circ = 2 * Math.PI * r;
  const totalSafe = lotStats.total || 1;
  const segDisp = (lotStats.Disponible / totalSafe) * circ;
  const segApart = (lotStats.Apartado / totalSafe) * circ;
  const segVend = (lotStats.Vendido / totalSafe) * circ;

  return (
    <div className="space-y-6 font-['Inter']">
      {/* ENLACE PERSONALIZADO DE REFERIDO */}
      {currentUser?.codigo_referido && (
        <div className="bg-[#0F172A] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm border border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 block">
                Tu Enlace Personalizado de Ventas
              </span>
              <code className="text-xs sm:text-sm text-slate-200 break-all">{refLink}</code>
            </div>
          </div>
          <button
            type="button"
            onClick={copyRefLink}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0F172A] text-xs font-bold transition-colors"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? '¡Copiado!' : 'Copiar Enlace'}
          </button>
        </div>
      )}

      {/* 4 TARJETAS KPI EJECUTIVAS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 tabular-nums">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Inventario Disponible</span>
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
            {lotStats.Disponible}
          </p>
          <span className="text-xs font-semibold text-[#059669]">
            {lotStats.pctDisp}% de {lotStats.total} lotes
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Ventas Contratadas</span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
            ${Number(cobranzaKpis.total_contratado || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs text-slate-500">
            {lotStats.Apartado + lotStats.Vendido} lotes colocados
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Cobranza Recuperada</span>
            <div className="w-9 h-9 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-['Plus_Jakarta_Sans'] font-bold text-[#059669]">
            ${Number(cobranzaKpis.ingresos_acumulado || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs text-slate-500">
            Mes actual: ${Number(cobranzaKpis.ingresos_mes || 0).toLocaleString('es-MX')}
          </span>
        </div>

        <div className="bg-white rounded-2xl border border-red-200 p-5 shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-red-600">Cartera Vencida</span>
            <div className="w-9 h-9 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-['Plus_Jakarta_Sans'] font-bold text-[#DC2626]">
            ${Number(cobranzaKpis.cartera_vencida_monto || 0).toLocaleString('es-MX')}
          </p>
          <span className="text-xs font-semibold text-red-600">
            {cobranzaKpis.cartera_vencida_clientes || 0} cliente(s) con atraso
          </span>
        </div>
      </div>

      {/* GRÁFICAS INTERACTIVAS: AVANCE POR ETAPA + DONA DE ESTATUS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-base font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
              Avance Comercial por Etapa — {activeDesarrollo?.nombre || 'Todos'}
            </h3>
            <p className="text-xs text-slate-500">Distribución de lotes colocados vs disponibles.</p>
          </div>

          <div className="space-y-4 tabular-nums">
            {stageBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">Sin lotes registrados en este desarrollo.</p>
            ) : (
              stageBreakdown.map((st) => {
                const placed = st.vendidos + st.apartados;
                const pct = st.total > 0 ? Math.round((placed * 100) / st.total) : 0;
                return (
                  <div key={st.etapa} className="space-y-1.5 group">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-[#0F172A]">{st.etapa}</span>
                      <span className="text-slate-500">
                        {placed} colocados / {st.total} totales ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden flex">
                      <div
                        style={{ width: `${(st.vendidos * 100) / (st.total || 1)}%` }}
                        className="bg-[#DC2626] h-full transition-all"
                        title={`Vendidos: ${st.vendidos}`}
                      />
                      <div
                        style={{ width: `${(st.apartados * 100) / (st.total || 1)}%` }}
                        className="bg-[#D97706] h-full transition-all"
                        title={`Apartados: ${st.apartados}`}
                      />
                      <div
                        style={{ width: `${(st.disponibles * 100) / (st.total || 1)}%` }}
                        className="bg-[#059669]/30 h-full transition-all"
                        title={`Disponibles: ${st.disponibles}`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-['Plus_Jakarta_Sans'] font-bold text-[#0F172A]">
              Estatus de Inventario
            </h3>
            <p className="text-xs text-slate-500">Semáforo comercial en tiempo real.</p>
          </div>

          <div className="flex items-center justify-center py-4">
            <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
              <circle cx="70" cy="70" r={r} fill="none" stroke="#F1F5F9" strokeWidth="18" />
              <circle
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke="#059669"
                strokeWidth="18"
                strokeDasharray={`${segDisp} ${circ}`}
                strokeDashoffset={0}
              />
              <circle
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke="#D97706"
                strokeWidth="18"
                strokeDasharray={`${segApart} ${circ}`}
                strokeDashoffset={-segDisp}
              />
              <circle
                cx="70"
                cy="70"
                r={r}
                fill="none"
                stroke="#DC2626"
                strokeWidth="18"
                strokeDasharray={`${segVend} ${circ}`}
                strokeDashoffset={-(segDisp + segApart)}
              />
            </svg>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-semibold tabular-nums">
            <div className="p-2.5 rounded-xl bg-[#ECFDF5] text-[#059669] flex justify-between">
              <span>Disponible</span> <strong>{lotStats.Disponible}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FFFBEB] text-[#D97706] flex justify-between">
              <span>Apartado</span> <strong>{lotStats.Apartado}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex justify-between">
              <span>Vendido</span> <strong>{lotStats.Vendido}</strong>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F1F5F9] text-[#64748B] flex justify-between">
              <span>Bloqueado</span> <strong>{lotStats.Bloqueado}</strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
