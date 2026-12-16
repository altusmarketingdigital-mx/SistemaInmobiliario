-- Migración 004: Pagos en línea BBVA / Openpay (Sandbox & Producción)
CREATE TABLE IF NOT EXISTS pagos_online_intenciones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id VARCHAR(120) UNIQUE NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'OPENPAY_BBVA',
  metodo VARCHAR(20) NOT NULL CHECK (metodo IN ('TARJETA', 'SPEI')),
  tipo_operacion VARCHAR(30) NOT NULL DEFAULT 'ABONO' CHECK (tipo_operacion IN ('APARTADO', 'ENGANCHE', 'MENSUALIDAD', 'ABONO')),
  desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
  lote_id INTEGER REFERENCES lotes(id) ON DELETE SET NULL,
  plan_pago_id UUID REFERENCES planes_pago_venta(id) ON DELETE SET NULL,
  amortizacion_id UUID REFERENCES amortizaciones_cobranza(id) ON DELETE SET NULL,
  cliente_id INTEGER REFERENCES compradores(id) ON DELETE SET NULL,
  cliente_nombre VARCHAR(200),
  cliente_email VARCHAR(200),
  cliente_telefono VARCHAR(50),
  monto NUMERIC(14,2) NOT NULL CHECK (monto > 0),
  moneda VARCHAR(10) NOT NULL DEFAULT 'MXN',
  estatus VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' CHECK (estatus IN ('PENDIENTE', 'EN_PROCESO', 'COMPLETADO', 'FALLIDO', 'CANCELADO')),
  openpay_charge_id VARCHAR(120),
  clabe_spei VARCHAR(30),
  referencia_spei VARCHAR(120),
  url_3ds TEXT,
  movimiento_id UUID REFERENCES pagos_movimientos(id) ON DELETE SET NULL,
  modo_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
  payload_respuesta JSONB DEFAULT '{}'::jsonb,
  creado_por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pagos_online_order_id ON pagos_online_intenciones(order_id);
CREATE INDEX IF NOT EXISTS idx_pagos_online_charge_id ON pagos_online_intenciones(openpay_charge_id);
CREATE INDEX IF NOT EXISTS idx_pagos_online_plan_id ON pagos_online_intenciones(plan_pago_id);
CREATE INDEX IF NOT EXISTS idx_pagos_online_lote_id ON pagos_online_intenciones(lote_id);
