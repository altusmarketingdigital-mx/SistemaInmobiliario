-- Migración 007: Contratos de Arrendamiento y Recibos de Renta
CREATE TABLE IF NOT EXISTS contratos_renta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_contrato TEXT UNIQUE NOT NULL,
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  arrendatario_nombre TEXT NOT NULL,
  arrendatario_telefono TEXT NOT NULL,
  arrendatario_correo TEXT,
  fiador_aval_nombre TEXT,
  renta_mensual NUMERIC(14,2) NOT NULL CHECK (renta_mensual > 0),
  cuota_mantenimiento NUMERIC(14,2) NOT NULL DEFAULT 0,
  deposito_garantia NUMERIC(14,2) NOT NULL DEFAULT 0,
  dia_pago_mensual INTEGER NOT NULL DEFAULT 5 CHECK (dia_pago_mensual BETWEEN 1 AND 28),
  fecha_inicio DATE NOT NULL,
  fecha_fin DATE NOT NULL,
  incremento_anual_pct NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  archivo_contrato_url TEXT,
  estatus TEXT NOT NULL DEFAULT 'VIGENTE' CHECK (estatus IN ('VIGENTE', 'POR_VENCER', 'VENCIDO', 'FINALIZADO', 'CANCELADO')),
  notas TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recibos_renta (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_recibo TEXT UNIQUE NOT NULL,
  contrato_renta_id UUID NOT NULL REFERENCES contratos_renta(id) ON DELETE CASCADE,
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  periodo_mes TEXT NOT NULL,
  fecha_vencimiento DATE NOT NULL,
  monto_renta NUMERIC(14,2) NOT NULL,
  monto_mantenimiento NUMERIC(14,2) NOT NULL DEFAULT 0,
  recargos_mora NUMERIC(14,2) NOT NULL DEFAULT 0,
  monto_total NUMERIC(14,2) NOT NULL,
  estatus TEXT NOT NULL DEFAULT 'PENDIENTE' CHECK (estatus IN ('PENDIENTE', 'PAGADO', 'VENCIDO', 'CANCELADO')),
  fecha_pago DATE,
  metodo_pago TEXT,
  referencia_bancaria TEXT,
  comprobante_url TEXT,
  notas TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contratos_renta_propiedad ON contratos_renta(propiedad_id);
CREATE INDEX IF NOT EXISTS idx_recibos_renta_contrato ON recibos_renta(contrato_renta_id);
CREATE INDEX IF NOT EXISTS idx_recibos_renta_estatus ON recibos_renta(estatus);
