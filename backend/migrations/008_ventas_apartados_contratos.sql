-- Migración 008: Recibos de Apartado y Contratos de Compraventa para Propiedades a la Venta
CREATE TABLE IF NOT EXISTS apartados_venta_propiedades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_apartado TEXT UNIQUE NOT NULL,
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  comprador_nombre TEXT NOT NULL,
  comprador_telefono TEXT NOT NULL,
  comprador_correo TEXT,
  monto_apartado NUMERIC(14,2) NOT NULL CHECK (monto_apartado > 0),
  fecha_apartado DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_vencimiento_apartado DATE NOT NULL,
  metodo_pago TEXT NOT NULL DEFAULT 'TRANSFERENCIA',
  referencia_bancaria TEXT,
  asesor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  estatus TEXT NOT NULL DEFAULT 'VIGENTE' CHECK (estatus IN ('VIGENTE', 'CONVERTIDO_A_VENTA', 'VENCIDO', 'CANCELADO', 'DEVUELTO')),
  notas TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contratos_compraventa_propiedades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_contrato TEXT UNIQUE NOT NULL,
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  apartado_id UUID REFERENCES apartados_venta_propiedades(id) ON DELETE SET NULL,
  comprador_nombre TEXT NOT NULL,
  comprador_telefono TEXT NOT NULL,
  comprador_correo TEXT,
  comprador_curp_rfc TEXT,
  precio_pactado NUMERIC(14,2) NOT NULL CHECK (precio_pactado > 0),
  monto_apartado_abonado NUMERIC(14,2) NOT NULL DEFAULT 0,
  monto_enganche NUMERIC(14,2) NOT NULL DEFAULT 0,
  saldo_contra_escritura NUMERIC(14,2) NOT NULL DEFAULT 0,
  forma_pago TEXT NOT NULL DEFAULT 'CREDITO_HIPOTECARIO' CHECK (forma_pago IN ('CONTADO', 'CREDITO_HIPOTECARIO', 'FINANCIAMIENTO_DIRECTO', 'MIXTO')),
  fecha_firma DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_escrituracion_estimada DATE,
  notaria_nombre TEXT,
  archivo_contrato_url TEXT,
  estatus TEXT NOT NULL DEFAULT 'FIRMADO' CHECK (estatus IN ('BORRADOR', 'FIRMADO', 'EN_ESCRITURACION', 'ESCRITURADO', 'CANCELADO')),
  clausulas_especiales TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_apartados_prop_id ON apartados_venta_propiedades(propiedad_id);
CREATE INDEX IF NOT EXISTS idx_cv_prop_id ON contratos_compraventa_propiedades(propiedad_id);
