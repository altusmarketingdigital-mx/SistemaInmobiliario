-- ============================================================================
-- MÓDULO 5: PAGOS, FINANCIAMIENTO Y COBRANZA
-- Compatible con PostgreSQL 15+ / Supabase / Neon
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. CONTRATO FINANCIERO POR OPERACIÓN / VENTA
CREATE TABLE IF NOT EXISTS planes_pago_venta (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venta_id INTEGER UNIQUE REFERENCES operaciones(id) ON DELETE SET NULL,
    lote_id INTEGER REFERENCES lotes(id) ON DELETE RESTRICT,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    cliente_id INTEGER NOT NULL REFERENCES compradores(id) ON DELETE RESTRICT,
    asesor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    precio_lista DECIMAL(14, 2) NOT NULL,
    descuento_autorizado DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    precio_final DECIMAL(14, 2) NOT NULL,
    monto_apartado DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    monto_enganche DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    saldo_a_financiar DECIMAL(14, 2) NOT NULL,
    numero_mensualidades INTEGER NOT NULL DEFAULT 0,
    tasa_interes_anual DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    dia_corte_mensual INTEGER NOT NULL DEFAULT 15 CHECK (dia_corte_mensual BETWEEN 1 AND 28),
    estatus_financiero VARCHAR(30) NOT NULL DEFAULT 'AL_CORRIENTE'
        CHECK (estatus_financiero IN ('AL_CORRIENTE', 'ATRASADO', 'LIQUIDADO', 'CANCELADO')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_planes_desarrollo ON planes_pago_venta(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_planes_cliente ON planes_pago_venta(cliente_id);
CREATE INDEX IF NOT EXISTS idx_planes_asesor ON planes_pago_venta(asesor_id);
CREATE INDEX IF NOT EXISTS idx_planes_estatus ON planes_pago_venta(estatus_financiero);

-- 2. CALENDARIO DE PAGOS PROGRAMADOS (AMORTIZACIONES)
CREATE TABLE IF NOT EXISTS amortizaciones_cobranza (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_pago_id UUID NOT NULL REFERENCES planes_pago_venta(id) ON DELETE CASCADE,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    numero_parcialidad INTEGER NOT NULL,
    concepto TEXT NOT NULL,
    fecha_vencimiento DATE NOT NULL,
    monto_programado DECIMAL(14, 2) NOT NULL,
    monto_pagado DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    saldo_parcialidad DECIMAL(14, 2) NOT NULL,
    estatus VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estatus IN ('PENDIENTE', 'PAGADO_PARCIAL', 'PAGADO', 'VENCIDO')),
    fecha_ultimo_pago TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_amort_plan ON amortizaciones_cobranza(plan_pago_id);
CREATE INDEX IF NOT EXISTS idx_amort_desarrollo ON amortizaciones_cobranza(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_amort_vencimiento ON amortizaciones_cobranza(fecha_vencimiento);
CREATE INDEX IF NOT EXISTS idx_amort_estatus ON amortizaciones_cobranza(estatus);

-- 3. HISTORIAL DE ABONOS Y COMPROBANTES
CREATE TABLE IF NOT EXISTS pagos_movimientos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    folio_recibo TEXT UNIQUE NOT NULL,
    plan_pago_id UUID NOT NULL REFERENCES planes_pago_venta(id) ON DELETE CASCADE,
    amortizacion_id UUID REFERENCES amortizaciones_cobranza(id) ON DELETE SET NULL,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    cliente_id INTEGER NOT NULL REFERENCES compradores(id) ON DELETE RESTRICT,
    monto_abonado DECIMAL(14, 2) NOT NULL CHECK (monto_abonado > 0),
    metodo_pago VARCHAR(30) NOT NULL
        CHECK (metodo_pago IN ('TRANSFERENCIA', 'EFECTIVO', 'DEPOSITO', 'TARJETA', 'CHEQUE')),
    referencia_bancaria TEXT,
    fecha_pago DATE NOT NULL DEFAULT CURRENT_DATE,
    comprobante_url TEXT,
    registrado_por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    notas TEXT,
    anulado BOOLEAN NOT NULL DEFAULT FALSE,
    anulado_motivo TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pagos_plan ON pagos_movimientos(plan_pago_id);
CREATE INDEX IF NOT EXISTS idx_pagos_desarrollo ON pagos_movimientos(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_pagos_fecha ON pagos_movimientos(fecha_pago);
CREATE INDEX IF NOT EXISTS idx_pagos_folio ON pagos_movimientos(folio_recibo);
