-- Migración 006: Soporte para Inversionistas (Personas Físicas) en Préstamos Hipotecarios
ALTER TABLE solicitudes_credito_hipotecario
  DROP CONSTRAINT IF EXISTS solicitudes_credito_hipotecario_tipo_credito_check;

ALTER TABLE solicitudes_credito_hipotecario
  ADD CONSTRAINT solicitudes_credito_hipotecario_tipo_credito_check
  CHECK (tipo_credito IN ('BANCARIO', 'INFONAVIT', 'FOVISSSTE', 'COFINAVIT', 'APOYO_INFONAVIT', 'CRÉDITO_INTERNO', 'INVERSIONISTA'));

ALTER TABLE solicitudes_credito_hipotecario
  ADD COLUMN IF NOT EXISTS inversionista_id INTEGER REFERENCES inversionistas(id) ON DELETE SET NULL;

ALTER TABLE solicitudes_credito_hipotecario
  ADD COLUMN IF NOT EXISTS inversionista_nombre TEXT;
