-- Migración 005: Módulo de Propiedades en Venta/Renta, Contratos de Exclusividad, Comisiones Brokerage y Préstamos Hipotecarios

CREATE TABLE IF NOT EXISTS propiedades_individuales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_propiedad TEXT UNIQUE NOT NULL,
  titulo TEXT NOT NULL,
  tipo_inmueble TEXT NOT NULL CHECK (tipo_inmueble IN ('CASA', 'DEPARTAMENTO', 'TERRENO_INDIVIDUAL', 'LOCAL_COMERCIAL', 'BODEGA', 'OFICINA', 'RANCHO')),
  tipo_operacion TEXT NOT NULL CHECK (tipo_operacion IN ('VENTA', 'RENTA', 'VENTA_Y_RENTA')),
  estatus TEXT NOT NULL DEFAULT 'DISPONIBLE' CHECK (estatus IN ('CAPTACION', 'DISPONIBLE', 'EN_NEGOCIACION', 'APARTADA', 'VENDIDA', 'RENTADA', 'INACTIVA')),
  precio_venta NUMERIC(14,2),
  precio_renta_mensual NUMERIC(14,2),
  cuota_mantenimiento NUMERIC(14,2) NOT NULL DEFAULT 0,
  superficie_terreno_m2 NUMERIC(12,2) NOT NULL DEFAULT 0,
  superficie_construccion_m2 NUMERIC(12,2) NOT NULL DEFAULT 0,
  recamaras INTEGER NOT NULL DEFAULT 0,
  banos NUMERIC(4,1) NOT NULL DEFAULT 0,
  estacionamientos INTEGER NOT NULL DEFAULT 0,
  direccion_completa TEXT NOT NULL,
  colonia_municipio_estado TEXT NOT NULL,
  coordenadas_lat_lng TEXT,
  descripcion_comercial TEXT DEFAULT '',
  galeria_fotos_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  propietario_nombre TEXT NOT NULL,
  propietario_telefono TEXT NOT NULL,
  propietario_correo TEXT,
  asesor_captador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  acepta_credito_hipotecario BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contratos_intermediacion (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  tipo_exclusividad TEXT NOT NULL CHECK (tipo_exclusividad IN ('EXCLUSIVA', 'SIN_EXCLUSIVA')),
  porcentaje_comision_venta NUMERIC(5,2) NOT NULL DEFAULT 5.00 CHECK (porcentaje_comision_venta >= 0 AND porcentaje_comision_venta <= 100),
  meses_comision_renta NUMERIC(5,2) NOT NULL DEFAULT 1.00 CHECK (meses_comision_renta >= 0),
  fecha_inicio_vigencia DATE NOT NULL,
  fecha_fin_vigencia DATE NOT NULL,
  renovacion_automatica BOOLEAN NOT NULL DEFAULT FALSE,
  archivo_contrato_firmado_url TEXT,
  estatus_contrato TEXT NOT NULL DEFAULT 'VIGENTE' CHECK (estatus_contrato IN ('BORRADOR', 'VIGENTE', 'POR_VENCER', 'VENCIDO', 'FINALIZADO', 'CANCELADO')),
  condiciones_especiales TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS brokerage_comisiones_config (
  id SERIAL PRIMARY KEY,
  tipo_exclusividad TEXT NOT NULL CHECK (tipo_exclusividad IN ('EXCLUSIVA', 'SIN_EXCLUSIVA')),
  tipo_cierre TEXT NOT NULL CHECK (tipo_cierre IN ('VENTA', 'RENTA')),
  porcentaje_captador NUMERIC(5,2) NOT NULL DEFAULT 40.00,
  porcentaje_cerrador NUMERIC(5,2) NOT NULL DEFAULT 40.00,
  porcentaje_red NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  tasa_hipotecaria_default NUMERIC(5,2) NOT NULL DEFAULT 10.50,
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(tipo_exclusividad, tipo_cierre)
);

INSERT INTO brokerage_comisiones_config (tipo_exclusividad, tipo_cierre, porcentaje_captador, porcentaje_cerrador, porcentaje_red, tasa_hipotecaria_default)
VALUES
  ('EXCLUSIVA', 'VENTA', 45.00, 45.00, 5.00, 10.50),
  ('SIN_EXCLUSIVA', 'VENTA', 35.00, 45.00, 5.00, 10.50),
  ('EXCLUSIVA', 'RENTA', 45.00, 45.00, 5.00, 10.50),
  ('SIN_EXCLUSIVA', 'RENTA', 35.00, 45.00, 5.00, 10.50)
ON CONFLICT (tipo_exclusividad, tipo_cierre) DO NOTHING;

CREATE TABLE IF NOT EXISTS operaciones_propiedades_comisiones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  contrato_id UUID REFERENCES contratos_intermediacion(id) ON DELETE SET NULL,
  tipo_cierre TEXT NOT NULL CHECK (tipo_cierre IN ('VENTA', 'RENTA')),
  monto_operacion NUMERIC(14,2) NOT NULL CHECK (monto_operacion > 0),
  comision_total_inmobiliaria NUMERIC(14,2) NOT NULL CHECK (comision_total_inmobiliaria >= 0),
  asesor_captador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  porcentaje_captador NUMERIC(5,2) NOT NULL DEFAULT 0,
  monto_captador NUMERIC(14,2) NOT NULL DEFAULT 0,
  asesor_cerrador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  porcentaje_cerrador NUMERIC(5,2) NOT NULL DEFAULT 0,
  monto_cerrador NUMERIC(14,2) NOT NULL DEFAULT 0,
  patrocinador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  porcentaje_red NUMERIC(5,2) NOT NULL DEFAULT 0,
  monto_red NUMERIC(14,2) NOT NULL DEFAULT 0,
  estatus_liquidacion TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estatus_liquidacion IN ('PENDIENTE', 'AUTORIZADA', 'PAGADA')),
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS solicitudes_credito_hipotecario (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_credito TEXT UNIQUE NOT NULL,
  cliente_id INTEGER REFERENCES compradores(id) ON DELETE SET NULL,
  propiedad_id UUID REFERENCES propiedades_individuales(id) ON DELETE SET NULL,
  desarrollo_id INTEGER REFERENCES desarrollos(id) ON DELETE SET NULL,
  nombre_solicitante TEXT NOT NULL,
  telefono_whatsapp TEXT NOT NULL,
  correo TEXT NOT NULL,
  tipo_credito TEXT NOT NULL CHECK (tipo_credito IN ('BANCARIO', 'INFONAVIT', 'FOVISSSTE', 'COFINAVIT', 'APOYO_INFONAVIT', 'CRÉDITO_INTERNO')),
  valor_propiedad NUMERIC(14,2) NOT NULL CHECK (valor_propiedad > 0),
  enganche_disponible NUMERIC(14,2) NOT NULL DEFAULT 0,
  monto_solicitado NUMERIC(14,2) NOT NULL CHECK (monto_solicitado > 0),
  plazo_anos INTEGER NOT NULL CHECK (plazo_anos IN (5, 10, 15, 20)),
  ingreso_mensual_comprobable NUMERIC(14,2) NOT NULL DEFAULT 0,
  tasa_estimada_anual NUMERIC(5,2) NOT NULL DEFAULT 10.50,
  mensualidad_estimada NUMERIC(14,2) NOT NULL DEFAULT 0,
  estatus_tramite TEXT NOT NULL DEFAULT 'NUEVA_SOLICITUD' CHECK (estatus_tramite IN ('NUEVA_SOLICITUD', 'PRECALIFICANDO', 'EN_BANCO_BROKER', 'APROBADO', 'RECHAZADO', 'ESCRITURADO')),
  asesor_asignado_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  documentos_expediente JSONB NOT NULL DEFAULT '[]'::jsonb,
  notas_broker TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_propiedades_estatus ON propiedades_individuales(estatus);
CREATE INDEX IF NOT EXISTS idx_propiedades_operacion ON propiedades_individuales(tipo_operacion);
CREATE INDEX IF NOT EXISTS idx_propiedades_captador ON propiedades_individuales(asesor_captador_id);
CREATE INDEX IF NOT EXISTS idx_contratos_propiedad ON contratos_intermediacion(propiedad_id);
CREATE INDEX IF NOT EXISTS idx_contratos_vigencia ON contratos_intermediacion(fecha_fin_vigencia);
CREATE INDEX IF NOT EXISTS idx_op_prop_estatus ON operaciones_propiedades_comisiones(estatus_liquidacion);
CREATE INDEX IF NOT EXISTS idx_hipotecario_estatus ON solicitudes_credito_hipotecario(estatus_tramite);
CREATE INDEX IF NOT EXISTS idx_hipotecario_asesor ON solicitudes_credito_hipotecario(asesor_asignado_id);
