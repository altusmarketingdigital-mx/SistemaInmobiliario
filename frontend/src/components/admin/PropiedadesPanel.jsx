import React, { useEffect, useState } from 'react';
import {
  Building2,
  FileSignature,
  Percent,
  Plus,
  AlertTriangle,
  CheckCircle2,
  Printer,
  MessageCircle,
  Lock,
  X,
} from 'lucide-react';
import api from '../../api';
import { buildWhatsAppUrl } from '../../utils/referral';
import RentasTab from './RentasTab';
import VentasPropiedadesTab from './VentasPropiedadesTab';
import ExpedienteMediaModal from './ExpedienteMediaModal';

function imprimirMachoteContrato(prop, tipoExcl) {
  const win = window.open('', '_blank', 'width=850,height=900');
  if (!win) return;
  const esExclusiva = tipoExcl === 'EXCLUSIVA';
  win.document.write(`
    <html>
      <head>
        <title>Contrato de Intermediación ${esExclusiva ? 'en Exclusiva' : 'Sin Exclusiva'} - ${prop.folio_propiedad}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; color: #0F172A; line-height: 1.6; font-size: 13px; }
          h1 { font-size: 18px; text-transform: uppercase; border-bottom: 2px solid #0F172A; padding-bottom: 8px; }
          .badge { display: inline-block; padding: 4px 10px; background: #0F172A; color: #FBBF24; font-weight: bold; font-size: 11px; border-radius: 4px; }
          .box { background: #F8FAFC; border: 1px solid #CBD5E1; padding: 14px; border-radius: 8px; margin: 16px 0; }
          .sigs { display: flex; justify-content: space-between; margin-top: 60px; }
          .sig { width: 42%; border-top: 1px solid #0F172A; padding-top: 8px; text-align: center; }
        </style>
      </head>
      <body>
        <div class="badge">${esExclusiva ? 'CONTRATO EN EXCLUSIVA' : 'CONTRATO SIN EXCLUSIVA'}</div>
        <h1>Contrato de Prestación de Servicios de Intermediación Inmobiliaria</h1>
        <p><strong>Folio Inmueble:</strong> ${prop.folio_propiedad} | <strong>Operación:</strong> ${prop.tipo_operacion}</p>
        <div class="box">
          <strong>PROPIETARIO / COMITENTE:</strong> ${prop.propietario_nombre || '____________________'}<br/>
          <strong>INMUEBLE:</strong> ${prop.titulo} — ${prop.direccion_completa}, ${prop.colonia_municipio_estado}<br/>
          <strong>PRECIO DE PROMOCIÓN:</strong> ${
            prop.precio_venta ? '$' + Number(prop.precio_venta).toLocaleString('es-MX') + ' MXN (Venta)' : ''
          } ${
            prop.precio_renta_mensual
              ? ' / $' + Number(prop.precio_renta_mensual).toLocaleString('es-MX') + ' MXN/mes (Renta)'
              : ''
          }
        </div>
        <p><strong>PRIMERA (OBJETO):</strong> El Propietario encomienda a <strong>Invertickets SAPI</strong> la promoción y mediación comercial del inmueble descrito ${
          esExclusiva
            ? 'de manera <strong>EXCLUSIVA</strong>, comprometiéndose a canalizar cualquier interesado por conducto de la inmobiliaria durante la vigencia del presente instrumento.'
            : 'de manera <strong>NO EXCLUSIVA</strong>, conservando el propietario la facultad de promoverlo por cuenta propia o terceros, obligándose a cubrir los honorarios pactados en caso de cierre por un prospecto presentado por Invertickets SAPI.'
        }</p>
        <p><strong>SEGUNDA (HONORARIOS / COMISIÓN):</strong> En caso de cierre de compraventa se pacta una comisión del <strong>${
          prop.porcentaje_comision_venta || 5
        }%</strong> sobre el precio final de venta; y para arrendamiento el equivalente a <strong>${
          prop.meses_comision_renta || 1
        } mes(es)</strong> de renta.</p>
        <p><strong>TERCERA (VIGENCIA):</strong> Del <strong>${prop.fecha_inicio_vigencia || '____/__/__'}</strong> al <strong>${
          prop.fecha_fin_vigencia || '____/__/__'
        }</strong>.</p>
        <div class="sigs">
          <div class="sig"><strong>EL PROPIETARIO</strong><br/>${prop.propietario_nombre || ''}</div>
          <div class="sig"><strong>INVERTICKETS SAPI</strong><br/>Representante Autorizado</div>
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  win.document.close();
}

export default function PropiedadesPanel({ userRole, defaultSubTab = 'catalogo' }) {
  const [subTab, setSubTab] = useState(defaultSubTab);
  const [propiedades, setPropiedades] = useState([]);
  const [comisionesConfig, setComisionesConfig] = useState([]);
  const [operaciones, setOperaciones] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showModalNueva, setShowModalNueva] = useState(false);
  const [showContratoModal, setShowContratoModal] = useState(null);
  const [showCerrarModal, setShowCerrarModal] = useState(null);
  const [showExpedienteProp, setShowExpedienteProp] = useState(null);

  const [nuevaProp, setNuevaProp] = useState({
    titulo: '',
    tipo_inmueble: 'CASA',
    tipo_operacion: 'VENTA',
    precio_venta: '',
    precio_renta_mensual: '',
    cuota_mantenimiento: 0,
    superficie_terreno_m2: '',
    superficie_construccion_m2: '',
    recamaras: 3,
    banos: 2,
    estacionamientos: 2,
    direccion_completa: '',
    colonia_municipio_estado: '',
    descripcion_comercial: '',
    galeria_fotos_urls: '',
    propietario_nombre: '',
    propietario_telefono: '',
    propietario_correo: '',
    asesor_captador_id: '',
    acepta_credito_hipotecario: true,
    tipo_exclusividad: 'EXCLUSIVA',
    porcentaje_comision_venta: 5,
    meses_comision_renta: 1,
    fecha_inicio_vigencia: new Date().toISOString().slice(0, 10),
    fecha_fin_vigencia: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
  });

  const [contratoForm, setContratoForm] = useState({
    tipo_exclusividad: 'EXCLUSIVA',
    porcentaje_comision_venta: 5,
    meses_comision_renta: 1,
    fecha_inicio_vigencia: new Date().toISOString().slice(0, 10),
    fecha_fin_vigencia: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
    archivo_contrato_firmado_url: '',
    condiciones_especiales: '',
  });

  const [cerrarForm, setCerrarForm] = useState({
    tipo_cierre: 'VENTA',
    monto_operacion: '',
    asesor_cerrador_id: '',
  });

  const isAdmin = userRole === 'ADMIN';
  const canClose = ['ADMIN', 'GERENTE', 'FINANZAS'].includes(userRole);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [pRes, cfgRes, opRes, uRes] = await Promise.all([
        api.get('/admin/propiedades'),
        api.get('/admin/propiedades/config/comisiones'),
        api.get('/admin/propiedades/operaciones/comisiones'),
        api.get('/admin/jerarquias/agentes').catch(() => ({ data: [] })),
      ]);
      setPropiedades(pRes.data || []);
      setComisionesConfig(cfgRes.data || []);
      setOperaciones(opRes.data || []);
      setUsuarios(uRes.data || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleCrearPropiedad = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/propiedades', {
        ...nuevaProp,
        contrato: {
          tipo_exclusividad: nuevaProp.tipo_exclusividad,
          porcentaje_comision_venta: nuevaProp.porcentaje_comision_venta,
          meses_comision_renta: nuevaProp.meses_comision_renta,
          fecha_inicio_vigencia: nuevaProp.fecha_inicio_vigencia,
          fecha_fin_vigencia: nuevaProp.fecha_fin_vigencia,
        },
      });
      setShowModalNueva(false);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al guardar propiedad');
    }
  };

  const handleGuardarContrato = async (e) => {
    e.preventDefault();
    if (!showContratoModal) return;
    try {
      await api.post(`/admin/propiedades/${showContratoModal.id}/contratos`, contratoForm);
      setShowContratoModal(null);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al guardar contrato');
    }
  };

  const handleCerrarOperacion = async (e) => {
    e.preventDefault();
    if (!showCerrarModal) return;
    try {
      await api.post(`/admin/propiedades/${showCerrarModal.id}/cerrar-operacion`, cerrarForm);
      setShowCerrarModal(null);
      loadAll();
    } catch (err) {
      alert(err.response?.data?.error || 'Error al cerrar operación');
    }
  };

  const handleUpdateConfig = async (cfg) => {
    const pctCap = prompt(`% Captador (${cfg.tipo_exclusividad} - ${cfg.tipo_cierre}):`, cfg.porcentaje_captador);
    if (pctCap === null) return;
    const pctCer = prompt(`% Cerrador (${cfg.tipo_exclusividad} - ${cfg.tipo_cierre}):`, cfg.porcentaje_cerrador);
    if (pctCer === null) return;
    const pctRed = prompt(`% Red / Patrocinador:`, cfg.porcentaje_red);
    if (pctRed === null) return;
    try {
      await api.put(`/admin/propiedades/config/comisiones/${cfg.id}`, {
        porcentaje_captador: Number(pctCap),
        porcentaje_cerrador: Number(pctCer),
        porcentaje_red: Number(pctRed),
      });
      loadAll();
    } catch (err) {
      alert('Error al actualizar esquema');
    }
  };

  const handleUpdateOpStatus = async (opId, estatus_liquidacion) => {
    try {
      await api.put(`/admin/propiedades/operaciones/comisiones/${opId}/estatus`, { estatus_liquidacion });
      loadAll();
    } catch (err) {
      alert('Error al actualizar estatus');
    }
  };

  const contratosPorVencer = propiedades.filter((p) => p.dias_para_vencer !== null && p.dias_para_vencer <= 15);

  return (
    <div className="space-y-6">
      {/* Sub-navegación */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
          {[
            { id: 'catalogo', label: 'Catálogo Venta / Renta', Icon: Building2 },
            { id: 'contratos', label: `Contratos (${contratosPorVencer.length} por vencer)`, Icon: FileSignature },
            { id: 'ventas', label: 'Ventas (Apartados y Compraventa)', Icon: CheckCircle2 },
            { id: 'rentas', label: 'Rentas (Contratos y Recibos)', Icon: Building2 },
            { id: 'comisiones', label: 'Vendedores & Comisiones', Icon: Percent },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                subTab === id ? 'bg-[#0F172A] text-white shadow-xs' : 'text-slate-600 hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-4 h-4 text-amber-400" />
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowModalNueva(true)}
          className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F172A] hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> Nueva Propiedad
        </button>
      </div>

      {/* ALERTA DE CONTRATOS POR VENCER (<= 15 días) */}
      {contratosPorVencer.length > 0 && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-amber-900 font-semibold">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <span>
              Atención: Hay <strong>{contratosPorVencer.length}</strong> contrato(s) de intermediación próximos a vencer en los siguientes 15 días o vencidos.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('contratos')}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold hover:bg-amber-700"
          >
            Revisar Contratos
          </button>
        </div>
      )}

      {/* TAB 1: CATÁLOGO DE PROPIEDADES */}
      {subTab === 'catalogo' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-sm min-w-[920px]">
            <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="p-4">Folio / Inmueble</th>
                <th className="p-4">Operación &amp; Precio</th>
                <th className="p-4">Contrato</th>
                <th className="p-4">Propietario</th>
                <th className="p-4">Estatus</th>
                <th className="p-4">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-400">Cargando propiedades...</td>
                </tr>
              ) : propiedades.length === 0 ? (
                <tr>
                  <td colSpan="6" className="p-8 text-center text-slate-400">No hay propiedades registradas.</td>
                </tr>
              ) : (
                propiedades.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="p-4">
                      <div className="font-mono text-[11px] text-amber-700 font-bold">{p.folio_propiedad}</div>
                      <div className="font-bold text-[#0F172A]">{p.titulo}</div>
                      <div className="text-xs text-slate-500">
                        {p.tipo_inmueble.replace(/_/g, ' ')} · {p.colonia_municipio_estado}
                      </div>
                      {p.captador_nombre && (
                        <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                          Promotor: {p.captador_nombre}
                        </div>
                      )}
                    </td>
                    <td className="p-4 tabular-nums">
                      <span className="inline-block px-2 py-0.5 rounded-full bg-slate-100 text-[#0F172A] text-[10px] font-bold mb-1">
                        {p.tipo_operacion.replace(/_/g, ' ')}
                      </span>
                      {p.precio_venta && (
                        <div className="font-bold text-[#0F172A]">
                          Venta: ${Number(p.precio_venta).toLocaleString('es-MX')}
                        </div>
                      )}
                      {p.precio_renta_mensual && (
                        <div className="text-xs font-semibold text-[#059669]">
                          Renta: ${Number(p.precio_renta_mensual).toLocaleString('es-MX')}/mes
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          p.tipo_exclusividad === 'EXCLUSIVA'
                            ? 'bg-amber-100 text-amber-800 border border-amber-300'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {p.tipo_exclusividad || 'SIN CONTRATO'}
                      </span>
                      {p.dias_para_vencer !== null && (
                        <div
                          className={`text-[11px] mt-1 font-semibold ${
                            p.dias_para_vencer <= 0
                              ? 'text-rose-600'
                              : p.dias_para_vencer <= 15
                              ? 'text-amber-600'
                              : 'text-slate-500'
                          }`}
                        >
                          {p.dias_para_vencer <= 0 ? 'Vencido' : `Vence en ${p.dias_para_vencer} días`}
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-xs">
                      {p.contacto_restringido ? (
                        <span className="inline-flex items-center gap-1 text-slate-400 font-semibold">
                          <Lock className="w-3.5 h-3.5" /> Privado (Otro captador)
                        </span>
                      ) : (
                        <>
                          <div className="font-semibold text-[#0F172A]">{p.propietario_nombre}</div>
                          <div className="text-slate-500">{p.propietario_telefono}</div>
                        </>
                      )}
                    </td>
                    <td className="p-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          p.estatus === 'DISPONIBLE'
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : p.estatus === 'VENDIDA' || p.estatus === 'RENTADA'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {p.estatus}
                      </span>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowExpedienteProp(p)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0F172A] hover:bg-amber-600 text-white text-xs font-bold"
                        >
                          Media &amp; Docs
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowContratoModal(p);
                            setContratoForm({
                              tipo_exclusividad: p.tipo_exclusividad || 'EXCLUSIVA',
                              porcentaje_comision_venta: p.porcentaje_comision_venta || 5,
                              meses_comision_renta: p.meses_comision_renta || 1,
                              fecha_inicio_vigencia: new Date().toISOString().slice(0, 10),
                              fecha_fin_vigencia: new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
                              archivo_contrato_firmado_url: p.archivo_contrato_firmado_url || '',
                              condiciones_especiales: '',
                            });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold"
                        >
                          Contrato
                        </button>
                        {canClose && !['VENDIDA', 'RENTADA'].includes(p.estatus) && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowCerrarModal(p);
                              setCerrarForm({
                                tipo_cierre: p.tipo_operacion === 'RENTA' ? 'RENTA' : 'VENTA',
                                monto_operacion: p.precio_venta || p.precio_renta_mensual || '',
                                asesor_cerrador_id: p.asesor_captador_id || '',
                              });
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold"
                          >
                            Cerrar Op.
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: CONTRATOS DE EXCLUSIVA Y SIN EXCLUSIVA */}
      {subTab === 'contratos' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {propiedades.map((p) => {
            const isAlert = p.dias_para_vencer !== null && p.dias_para_vencer <= 15;
            return (
              <div
                key={p.id}
                className={`bg-white rounded-2xl p-5 border shadow-xs flex flex-col justify-between gap-4 ${
                  isAlert ? 'border-amber-400 ring-1 ring-amber-300' : 'border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">{p.folio_propiedad}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        p.tipo_exclusividad === 'EXCLUSIVA'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {p.tipo_exclusividad || 'SIN CONTRATO'}
                    </span>
                  </div>
                  <h4 className="font-bold text-[#0F172A]">{p.titulo}</h4>
                  <div className="text-xs text-slate-600 space-y-1">
                    <p>
                      Comisión Venta: <strong>{p.porcentaje_comision_venta || 5}%</strong> · Renta:{' '}
                      <strong>{p.meses_comision_renta || 1} mes(es)</strong>
                    </p>
                    <p>
                      Vigencia: {p.fecha_inicio_vigencia ? new Date(p.fecha_inicio_vigencia).toLocaleDateString('es-MX') : '-'} al{' '}
                      {p.fecha_fin_vigencia ? new Date(p.fecha_fin_vigencia).toLocaleDateString('es-MX') : '-'}
                    </p>
                    {isAlert && (
                      <p className="text-rose-600 font-bold flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        {p.dias_para_vencer <= 0 ? 'Contrato Vencido' : `Vence en ${p.dias_para_vencer} días`}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => imprimirMachoteContrato(p, p.tipo_exclusividad || 'EXCLUSIVA')}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold"
                  >
                    <Printer className="w-3.5 h-3.5 text-amber-400" /> Machote PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowContratoModal(p)}
                    className="py-2 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold"
                  >
                    Actualizar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB: VENTAS (RECIBOS DE APARTADO Y CONTRATOS DE COMPRAVENTA) */}
      {subTab === 'ventas' && <VentasPropiedadesTab propiedades={propiedades} userRole={userRole} onRefreshProps={loadAll} />}

      {/* TAB 4: RENTAS (CONTRATOS DE ARRENDAMIENTO Y RECIBOS) */}
      {subTab === 'rentas' && <RentasTab propiedades={propiedades} onRefreshProps={loadAll} />}

      {/* TAB 3: ADMINISTRACIÓN DE VENDEDORES Y COMISIONES BROKERAGE */}
      {subTab === 'comisiones' && (
        <div className="space-y-6">
          {/* Esquema editable */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0F172A]">
                Esquema Parametrizable de Comisiones (Captador / Cerrador / Red)
              </h3>
              <p className="text-xs text-slate-500">
                Configura libremente el reparto de la comisión inmobiliaria según exclusividad y tipo de cierre.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {comisionesConfig.map((cfg) => (
                <div key={cfg.id} className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase text-amber-700">{cfg.tipo_exclusividad}</span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white border border-slate-200">
                      {cfg.tipo_cierre}
                    </span>
                  </div>
                  <div className="text-xs space-y-1 text-slate-700 tabular-nums">
                    <div>Captador: <strong>{cfg.porcentaje_captador}%</strong></div>
                    <div>Cerrador: <strong>{cfg.porcentaje_cerrador}%</strong></div>
                    <div>Red / Patrocinador: <strong>{cfg.porcentaje_red}%</strong></div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleUpdateConfig(cfg)}
                      className="w-full py-1.5 rounded-lg bg-[#0F172A] hover:bg-amber-600 text-white text-xs font-bold transition-colors"
                    >
                      Editar Porcentajes
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Tabla de comisiones generadas */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-x-auto">
            <div className="p-4 border-b border-slate-200 font-bold text-sm text-[#0F172A]">
              Comisiones Generadas por Propiedades (Venta y Renta)
            </div>
            <table className="w-full text-left text-xs min-w-[820px]">
              <thead className="bg-[#F8FAFC] text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="p-4">Propiedad</th>
                  <th className="p-4">Cierre</th>
                  <th className="p-4">Comisión Total</th>
                  <th className="p-4">Captador</th>
                  <th className="p-4">Cerrador</th>
                  <th className="p-4">Red</th>
                  <th className="p-4">Estatus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {operaciones.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="p-6 text-center text-slate-400">
                      Aún no hay cierres de propiedades registrados.
                    </td>
                  </tr>
                ) : (
                  operaciones.map((op) => (
                    <tr key={op.id}>
                      <td className="p-4">
                        <div className="font-bold text-[#0F172A]">{op.propiedad_titulo}</div>
                        <div className="text-slate-500 font-mono">{op.folio_propiedad}</div>
                      </td>
                      <td className="p-4">
                        <span className="font-bold">{op.tipo_cierre}</span>
                        <div className="text-slate-500">${Number(op.monto_operacion).toLocaleString('es-MX')}</div>
                      </td>
                      <td className="p-4 font-bold text-[#0F172A]">
                        ${Number(op.comision_total_inmobiliaria).toLocaleString('es-MX')}
                      </td>
                      <td className="p-4">
                        <div>{op.captador_nombre || '-'}</div>
                        <div className="font-bold text-[#059669]">
                          ${Number(op.monto_captador).toLocaleString('es-MX')} ({op.porcentaje_captador}%)
                        </div>
                      </td>
                      <td className="p-4">
                        <div>{op.cerrador_nombre || '-'}</div>
                        <div className="font-bold text-[#059669]">
                          ${Number(op.monto_cerrador).toLocaleString('es-MX')} ({op.porcentaje_cerrador}%)
                        </div>
                      </td>
                      <td className="p-4">
                        <div>{op.patrocinador_nombre || 'N/A'}</div>
                        <div className="font-bold text-amber-700">
                          ${Number(op.monto_red).toLocaleString('es-MX')} ({op.porcentaje_red}%)
                        </div>
                      </td>
                      <td className="p-4">
                        {isAdmin || userRole === 'FINANZAS' ? (
                          <select
                            value={op.estatus_liquidacion}
                            onChange={(e) => handleUpdateOpStatus(op.id, e.target.value)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 font-bold text-xs"
                          >
                            <option value="PENDIENTE">PENDIENTE</option>
                            <option value="AUTORIZADA">AUTORIZADA</option>
                            <option value="PAGADA">PAGADA</option>
                          </select>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-slate-100 font-bold">{op.estatus_liquidacion}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL NUEVA PROPIEDAD */}
      {showModalNueva && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-bold text-lg text-[#0F172A]">Registrar Propiedad en Venta / Renta</h3>
              <button type="button" onClick={() => setShowModalNueva(false)}><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleCrearPropiedad} className="space-y-3 text-sm">
              <input
                type="text"
                required
                placeholder="Título comercial (Ej. Casa en Puerta de Hierro)"
                value={nuevaProp.titulo}
                onChange={(e) => setNuevaProp({ ...nuevaProp, titulo: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={nuevaProp.tipo_inmueble}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, tipo_inmueble: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value="CASA">Casa</option>
                  <option value="DEPARTAMENTO">Departamento</option>
                  <option value="TERRENO_INDIVIDUAL">Terreno Individual</option>
                  <option value="LOCAL_COMERCIAL">Local Comercial</option>
                  <option value="BODEGA">Bodega</option>
                  <option value="OFICINA">Oficina</option>
                  <option value="RANCHO">Rancho</option>
                </select>
                <select
                  value={nuevaProp.tipo_operacion}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, tipo_operacion: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                >
                  <option value="VENTA">Venta</option>
                  <option value="RENTA">Renta</option>
                  <option value="VENTA_Y_RENTA">Venta y Renta</option>
                </select>
                <select
                  value={nuevaProp.tipo_exclusividad}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, tipo_exclusividad: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 font-semibold"
                >
                  <option value="EXCLUSIVA">Contrato Exclusiva</option>
                  <option value="SIN_EXCLUSIVA">Contrato Sin Exclusiva</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <input
                  type="number"
                  placeholder="Precio Venta $"
                  value={nuevaProp.precio_venta}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, precio_venta: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="Renta Mensual $"
                  value={nuevaProp.precio_renta_mensual}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, precio_renta_mensual: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="m² Terreno"
                  value={nuevaProp.superficie_terreno_m2}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, superficie_terreno_m2: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="number"
                  placeholder="m² Construcción"
                  value={nuevaProp.superficie_construccion_m2}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, superficie_construccion_m2: e.target.value })}
                  className="px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Dirección completa"
                  value={nuevaProp.direccion_completa}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, direccion_completa: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
                <input
                  type="text"
                  required
                  placeholder="Colonia, Municipio, Estado"
                  value={nuevaProp.colonia_municipio_estado}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, colonia_municipio_estado: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <input
                type="text"
                placeholder="URLs de fotos (separadas por coma)"
                value={nuevaProp.galeria_fotos_urls}
                onChange={(e) => setNuevaProp({ ...nuevaProp, galeria_fotos_urls: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Agente Promotor que incorporó el inmueble
                </label>
                <select
                  value={nuevaProp.asesor_captador_id}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, asesor_captador_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="">-- Usuario actual (Automático) --</option>
                  {usuarios.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nombre} ({u.rol})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#F8FAFC] p-3 rounded-xl border border-slate-200">
                <input
                  type="text"
                  required
                  placeholder="Nombre Propietario (Privado)"
                  value={nuevaProp.propietario_nombre}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, propietario_nombre: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                />
                <input
                  type="tel"
                  required
                  placeholder="Teléfono Propietario"
                  value={nuevaProp.propietario_telefono}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, propietario_telefono: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                />
                <input
                  type="email"
                  placeholder="Correo Propietario"
                  value={nuevaProp.propietario_correo}
                  onChange={(e) => setNuevaProp({ ...nuevaProp, propietario_correo: e.target.value })}
                  className="px-3 py-2 rounded-lg border border-slate-200 bg-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModalNueva(false)} className="px-4 py-2 rounded-xl text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Guardar Propiedad
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CONTRATO */}
      {showContratoModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Contrato — {showContratoModal.folio_propiedad}</h3>
            <form onSubmit={handleGuardarContrato} className="space-y-3 text-sm">
              <select
                value={contratoForm.tipo_exclusividad}
                onChange={(e) => setContratoForm({ ...contratoForm, tipo_exclusividad: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold"
              >
                <option value="EXCLUSIVA">EXCLUSIVA</option>
                <option value="SIN_EXCLUSIVA">SIN_EXCLUSIVA</option>
              </select>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">% Comisión Venta</label>
                  <input
                    type="number"
                    step="0.1"
                    value={contratoForm.porcentaje_comision_venta}
                    onChange={(e) => setContratoForm({ ...contratoForm, porcentaje_comision_venta: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Meses Renta</label>
                  <input
                    type="number"
                    step="0.5"
                    value={contratoForm.meses_comision_renta}
                    onChange={(e) => setContratoForm({ ...contratoForm, meses_comision_renta: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500">Inicio Vigencia</label>
                  <input
                    type="date"
                    value={contratoForm.fecha_inicio_vigencia}
                    onChange={(e) => setContratoForm({ ...contratoForm, fecha_inicio_vigencia: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500">Fin Vigencia</label>
                  <input
                    type="date"
                    value={contratoForm.fecha_fin_vigencia}
                    onChange={(e) => setContratoForm({ ...contratoForm, fecha_fin_vigencia: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <input
                type="url"
                placeholder="URL del contrato firmado (PDF)"
                value={contratoForm.archivo_contrato_firmado_url}
                onChange={(e) => setContratoForm({ ...contratoForm, archivo_contrato_firmado_url: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowContratoModal(null)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#0F172A] text-white font-bold">
                  Guardar Contrato
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CERRAR OPERACIÓN */}
      {showCerrarModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-lg text-[#0F172A]">Cerrar Operación — {showCerrarModal.folio_propiedad}</h3>
            <form onSubmit={handleCerrarOperacion} className="space-y-3 text-sm">
              <select
                value={cerrarForm.tipo_cierre}
                onChange={(e) => setCerrarForm({ ...cerrarForm, tipo_cierre: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-bold"
              >
                <option value="VENTA">VENTA</option>
                <option value="RENTA">RENTA</option>
              </select>
              <input
                type="number"
                required
                placeholder="Monto final de cierre ($)"
                value={cerrarForm.monto_operacion}
                onChange={(e) => setCerrarForm({ ...cerrarForm, monto_operacion: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
              <select
                value={cerrarForm.asesor_cerrador_id}
                onChange={(e) => setCerrarForm({ ...cerrarForm, asesor_cerrador_id: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              >
                <option value="">Seleccionar Asesor Cerrador</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre} ({u.rol})
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCerrarModal(null)} className="px-4 py-2 text-slate-600 font-semibold">
                  Cancelar
                </button>
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#059669] text-white font-bold">
                  Confirmar Cierre y Comisiones
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ExpedienteMediaModal
        propiedad={showExpedienteProp}
        onClose={() => setShowExpedienteProp(null)}
        onUpdated={loadAll}
      />
    </div>
  );
}
