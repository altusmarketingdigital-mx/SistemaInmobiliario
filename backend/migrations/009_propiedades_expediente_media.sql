-- Migración 009: Fotos, Videos y Documentos (Prediales, Pagos de Servicios, Libertades de Gravamen) en Propiedades Venta/Renta
ALTER TABLE propiedades_individuales
  ADD COLUMN IF NOT EXISTS galeria_videos_urls JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS propiedades_archivos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  propiedad_id UUID NOT NULL REFERENCES propiedades_individuales(id) ON DELETE CASCADE,
  categoria TEXT NOT NULL CHECK (categoria IN ('FOTO', 'VIDEO', 'PREDIAL', 'PAGO_SERVICIOS', 'LIBERTAD_GRAVAMEN', 'ESCRITURA', 'OTRO_DOCUMENTO')),
  titulo TEXT NOT NULL,
  archivo_url TEXT NOT NULL,
  mime_type TEXT,
  tamano_bytes BIGINT DEFAULT 0,
  subido_por_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_prop_archivos_prop_id ON propiedades_archivos(propiedad_id);
CREATE INDEX IF NOT EXISTS idx_prop_archivos_cat ON propiedades_archivos(categoria);
