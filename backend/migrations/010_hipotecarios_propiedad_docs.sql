-- Migración 010: Datos de Propiedad, Dirección Completa, Avalúo y Documentos en Solicitudes de Préstamo Hipotecario
ALTER TABLE solicitudes_credito_hipotecario
  ADD COLUMN IF NOT EXISTS propiedad_descripcion TEXT,
  ADD COLUMN IF NOT EXISTS propiedad_direccion_completa TEXT,
  ADD COLUMN IF NOT EXISTS avaluo_monto NUMERIC(14,2),
  ADD COLUMN IF NOT EXISTS avaluo_fecha DATE;
