-- ============================================================================
-- QA HARDENING: ÍNDICES, CHECK CONSTRAINTS Y RLS PARA SUPABASE
-- ============================================================================

-- 1. Índices adicionales para rendimiento en consultas de inventario y operaciones
CREATE INDEX IF NOT EXISTS idx_operaciones_lote ON operaciones(lote_id);
CREATE INDEX IF NOT EXISTS idx_operaciones_comprador ON operaciones(comprador_id);
CREATE INDEX IF NOT EXISTS idx_operaciones_agente ON operaciones(agente_id);
CREATE INDEX IF NOT EXISTS idx_operaciones_estado ON operaciones(estado);
CREATE INDEX IF NOT EXISTS idx_lotes_plano ON lotes(plano_id);

-- 2. Restricciones CHECK idempotentes (montos >= 0 y porcentajes 0..100)
DO $$ BEGIN
  ALTER TABLE lotes ADD CONSTRAINT chk_lotes_superficie_nonneg CHECK (superficie_m2 >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE lotes ADD CONSTRAINT chk_lotes_precio_nonneg CHECK (precio_m2 >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE planes_pago_venta ADD CONSTRAINT chk_planes_precio_nonneg CHECK (precio_final >= 0 AND saldo_a_financiar >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE amortizaciones_cobranza ADD CONSTRAINT chk_amort_montos_nonneg CHECK (monto_programado >= 0 AND monto_pagado >= 0 AND saldo_parcialidad >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE desarrollos ADD CONSTRAINT chk_dev_pct_valid CHECK (
    porcentaje_comision_venta_default BETWEEN 0 AND 100 AND
    porcentaje_comision_captacion_default BETWEEN 0 AND 100 AND
    porcentaje_comision_red_default BETWEEN 0 AND 100
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3. Row Level Security (RLS) en tablas sensibles para bloquear acceso directo anon de Supabase PostgREST
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE planes_pago_venta ENABLE ROW LEVEL SECURITY;
ALTER TABLE amortizaciones_cobranza ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos_movimientos ENABLE ROW LEVEL SECURITY;
ALTER TABLE comisiones_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE desarrollo_aportantes ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads_crm ENABLE ROW LEVEL SECURITY;

-- Nota: El backend Express se conecta como rol propietario/pooler (postgres) con BYPASSRLS.
-- Ningún rol anon/authenticated de PostgREST podrá leer tablas privadas sin política explícita.
