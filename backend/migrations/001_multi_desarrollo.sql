-- ============================================================================
-- MIGRACIÓN MULTI-DESARROLLO - INVERTICKETS SAPI / SISTEMA INMOBILIARIO
-- Compatible con PostgreSQL 15+ / Supabase / Neon
-- ============================================================================

-- 1. JERARQUÍAS CONFIGURABLES DE AGENTES
CREATE TABLE IF NOT EXISTS jerarquias_config (
    id SERIAL PRIMARY KEY,
    nombre_rango VARCHAR(100) NOT NULL UNIQUE,
    minimo_agentes_red INTEGER NOT NULL DEFAULT 0,
    porcentaje_bono_grupo DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
    orden_nivel INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. EXPANSIÓN DE USUARIOS (ROLES, WHATSAPP, REFERIDOS, PATROCINADOR, JERARQUÍA)
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS rol VARCHAR(50) DEFAULT 'ADMIN';
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS whatsapp_numero VARCHAR(30);
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS codigo_referido VARCHAR(50) UNIQUE;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS patrocinador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS jerarquia_id INTEGER REFERENCES jerarquias_config(id) ON DELETE SET NULL;
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS activo BOOLEAN DEFAULT TRUE;

CREATE INDEX IF NOT EXISTS idx_usuarios_rol ON usuarios(rol);
CREATE INDEX IF NOT EXISTS idx_usuarios_codigo_referido ON usuarios(codigo_referido);
CREATE INDEX IF NOT EXISTS idx_usuarios_patrocinador ON usuarios(patrocinador_id);

-- 3. TABLA PRINCIPAL DE DESARROLLOS (ARQUITECTURA MULTI-DESARROLLO)
CREATE TABLE IF NOT EXISTS desarrollos (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(255) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    ubicacion VARCHAR(255),
    municipio_estado VARCHAR(255),
    tipo_esquema VARCHAR(30) NOT NULL DEFAULT 'PROPIO' CHECK (tipo_esquema IN ('PROPIO', 'SOLO_VENTA', 'APORTACION')),
    estatus VARCHAR(30) NOT NULL DEFAULT 'PREVENTA' CHECK (estatus IN ('DEMO', 'PREVENTA', 'ACTIVO', 'AGOTADO')),
    superficie_total_has DECIMAL(10, 2),
    superficie_neta_has DECIMAL(10, 2),
    descripcion_corta TEXT,
    amenidades JSONB DEFAULT '[]'::jsonb,
    coordenadas_centro JSONB DEFAULT '{"lat": 20.545, "lng": -104.045}'::jsonb,
    capas_kml JSONB DEFAULT '[]'::jsonb,
    plano_svg_url TEXT,
    imagen_portada_url TEXT,
    agente_captador_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    porcentaje_comision_venta_default DECIMAL(5, 2) NOT NULL DEFAULT 3.00,
    porcentaje_comision_captacion_default DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
    porcentaje_comision_red_default DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
    proyecto_legacy_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_desarrollos_slug ON desarrollos(slug);
CREATE INDEX IF NOT EXISTS idx_desarrollos_estatus ON desarrollos(estatus);

-- 4. AISLAMIENTO DE LOTES Y PLANOS POR DESARROLLO Y ETAPA
ALTER TABLE planos ADD COLUMN IF NOT EXISTS desarrollo_id INTEGER REFERENCES desarrollos(id) ON DELETE CASCADE;
ALTER TABLE lotes ADD COLUMN IF NOT EXISTS desarrollo_id INTEGER REFERENCES desarrollos(id) ON DELETE CASCADE;
ALTER TABLE lotes ADD COLUMN IF NOT EXISTS etapa VARCHAR(50) DEFAULT 'Etapa 1';
ALTER TABLE lotes ADD COLUMN IF NOT EXISTS medidas_frente_fondo VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_planos_desarrollo ON planos(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_lotes_desarrollo ON lotes(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_lotes_etapa ON lotes(etapa);
CREATE INDEX IF NOT EXISTS idx_lotes_estado ON lotes(estado);

-- 5. ACUERDOS INDIVIDUALES DE COMISIÓN POR AGENTE / DESARROLLO
CREATE TABLE IF NOT EXISTS acuerdos_comision_agente (
    id SERIAL PRIMARY KEY,
    agente_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    desarrollo_id INTEGER REFERENCES desarrollos(id) ON DELETE CASCADE,
    porcentaje_venta DECIMAL(5, 2),
    porcentaje_captacion DECIMAL(5, 2),
    porcentaje_red DECIMAL(5, 2),
    notas TEXT,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (agente_id, desarrollo_id)
);

CREATE INDEX IF NOT EXISTS idx_acuerdos_agente ON acuerdos_comision_agente(agente_id);
CREATE INDEX IF NOT EXISTS idx_acuerdos_desarrollo ON acuerdos_comision_agente(desarrollo_id);

-- 6. LEDGER INMUTABLE DE COMISIONES EN CASCADA
CREATE TABLE IF NOT EXISTS comisiones_ledger (
    id SERIAL PRIMARY KEY,
    operacion_id INTEGER REFERENCES operaciones(id) ON DELETE SET NULL,
    lote_id INTEGER REFERENCES lotes(id) ON DELETE SET NULL,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    agente_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE RESTRICT,
    tipo_comision VARCHAR(30) NOT NULL CHECK (tipo_comision IN ('VENTA_DIRECTA', 'CAPTACION', 'RED')),
    porcentaje_aplicado DECIMAL(5, 2) NOT NULL,
    monto_base DECIMAL(14, 2) NOT NULL,
    monto_comision DECIMAL(14, 2) NOT NULL,
    estatus VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE' CHECK (estatus IN ('PENDIENTE', 'AUTORIZADA', 'PAGADA', 'CANCELADA')),
    notas TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_comisiones_ledger_agente ON comisiones_ledger(agente_id);
CREATE INDEX IF NOT EXISTS idx_comisiones_ledger_desarrollo ON comisiones_ledger(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_comisiones_ledger_estatus ON comisiones_ledger(estatus);

-- 7. MÓDULO DE APORTACIONES CONFIGURABLE (PROPIETARIOS APORTANTES)
CREATE TABLE IF NOT EXISTS desarrollo_aportantes (
    id SERIAL PRIMARY KEY,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    propietario_usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    porcentaje_participacion DECIMAL(5, 2) NOT NULL CHECK (porcentaje_participacion > 0 AND porcentaje_participacion <= 100),
    base_calculo VARCHAR(30) NOT NULL DEFAULT 'VENTA_CONTRATADA' CHECK (base_calculo IN ('VENTA_CONTRATADA', 'FLUJO_COBRADO')),
    etapas_asignadas JSONB,
    frecuencia_liquidacion VARCHAR(50) DEFAULT 'MENSUAL',
    monto_liquidado DECIMAL(14, 2) NOT NULL DEFAULT 0.00,
    notas_acuerdo TEXT,
    activo BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_aportantes_desarrollo ON desarrollo_aportantes(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_aportantes_usuario ON desarrollo_aportantes(propietario_usuario_id);

-- 8. CENTRO DE RECURSOS, PUBLICIDAD Y CONTRATOS POR DESARROLLO
CREATE TABLE IF NOT EXISTS recursos_desarrollo (
    id SERIAL PRIMARY KEY,
    desarrollo_id INTEGER NOT NULL REFERENCES desarrollos(id) ON DELETE CASCADE,
    categoria VARCHAR(40) NOT NULL CHECK (categoria IN ('KIT_PUBLICITARIO', 'LISTAS_PRECIOS_FICHAS', 'CONTRATOS_LEGAL')),
    titulo VARCHAR(255) NOT NULL,
    descripcion TEXT,
    archivo_url TEXT NOT NULL,
    tipo_archivo VARCHAR(30) DEFAULT 'PDF',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_recursos_desarrollo ON recursos_desarrollo(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_recursos_categoria ON recursos_desarrollo(categoria);

-- 9. CRM DE LEADS CON ATRIBUCIÓN POR REFERIDO (?ref=CODIGO_AGENTE)
CREATE TABLE IF NOT EXISTS leads_crm (
    id SERIAL PRIMARY KEY,
    desarrollo_id INTEGER REFERENCES desarrollos(id) ON DELETE SET NULL,
    agente_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
    codigo_referido_usado VARCHAR(50),
    tipo_lead VARCHAR(30) NOT NULL DEFAULT 'INVERSIONISTA' CHECK (tipo_lead IN ('INVERSIONISTA', 'APORTANTE', 'ASESOR')),
    nombre VARCHAR(255) NOT NULL,
    telefono VARCHAR(50),
    email VARCHAR(255),
    mensaje TEXT,
    estatus VARCHAR(30) DEFAULT 'NUEVO',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_leads_agente ON leads_crm(agente_id);
CREATE INDEX IF NOT EXISTS idx_leads_desarrollo ON leads_crm(desarrollo_id);
CREATE INDEX IF NOT EXISTS idx_leads_tipo ON leads_crm(tipo_lead);
