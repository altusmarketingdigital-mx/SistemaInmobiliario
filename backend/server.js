const express = require('express');
const cors = require('cors');
require('dotenv').config();

process.on('uncaughtException', (err) => {
  console.error('UNCAUGHT EXCEPTION:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('UNHANDLED REJECTION:', reason);
});

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const authMiddleware = require('./middleware/auth');

// Public routes
app.use('/api/health', (req, res) => res.json({ status: 'ok' }));

// RECURSO TEMPORAL PARA CREAR LAS TABLAS DESDE VERCEL
app.get('/api/setup-db', async (req, res) => {
  try {
    const db = require('./db');
    const bcrypt = require('bcryptjs');

    const queries = [
      `CREATE TABLE IF NOT EXISTS usuarios (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS proyectos (
        id SERIAL PRIMARY KEY,
        nombre VARCHAR(255) NOT NULL,
        ubicacion VARCHAR(255) NOT NULL,
        descripcion TEXT,
        logotipo_url TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS planos (
        id SERIAL PRIMARY KEY,
        proyecto_id INTEGER REFERENCES proyectos(id) ON DELETE CASCADE,
        archivo_svg TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
      `CREATE TABLE IF NOT EXISTS lotes (
        id SERIAL PRIMARY KEY,
        codigo VARCHAR(50) UNIQUE NOT NULL,
        superficie_m2 DECIMAL(10,2) NOT NULL,
        precio_m2 DECIMAL(10,2) NOT NULL,
        estado VARCHAR(50) DEFAULT 'Disponible',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS plano_id INTEGER REFERENCES planos(id) ON DELETE CASCADE`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS manzana VARCHAR(50)`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS numero_lote VARCHAR(50)`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS data_lote_ref VARCHAR(100)`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS enganche_minimo_pct DECIMAL(5,2)`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS apartado_minimo DECIMAL(10,2)`,
      `ALTER TABLE lotes ADD COLUMN IF NOT EXISTS plazos_autorizados VARCHAR(255)`
    ];

    for (const q of queries) {
      await db.query(q);
    }

    // Crear usuario admin si no existe
    const { rows } = await db.query('SELECT * FROM usuarios WHERE email = $1', ['admin@1k6.com']);
    if (rows.length === 0) {
      const hash = await bcrypt.hash('admin123', 10);
      await db.query('INSERT INTO usuarios (email, password_hash) VALUES ($1, $2)', ['admin@1k6.com', hash]);
    }
    
    res.json({ status: 'exito', mensaje: 'Tablas e usuario admin creados correctamente en Neon DB.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

// Importar rutas
const authRoutes = require('./routes/auth');
const proyectosRoutes = require('./routes/proyectos');
const lotesRoutes = require('./routes/lotes');
const planosRoutes = require('./routes/planos');
const publicProyectosRoutes = require('./routes/publicProyectos');
const compradoresRoutes = require('./routes/compradores');
const propietariosRoutes = require('./routes/propietarios');
const operacionesRoutes = require('./routes/operaciones');
const agentesRoutes = require('./routes/agentes');
const inversionistasRoutes = require('./routes/inversionistas');
const comisionesRoutes = require('./routes/comisiones');
const bancosRoutes = require('./routes/bancos');
const transaccionesRoutes = require('./routes/transacciones');
const cobranzaRoutes = require('./routes/cobranza');
const empleadosRoutes = require('./routes/empleados');
const nominaRoutes = require('./routes/nomina');
const configuracionRoutes = require('./routes/configuracion');
const desarrollosRoutes = require('./routes/desarrollos');
const jerarquiasRoutes = require('./routes/jerarquias');
const comisionesMotorRoutes = require('./routes/comisionesMotor');
const aportantesRoutes = require('./routes/aportantes');
const recursosRoutes = require('./routes/recursos');
const pagosCobranzaRoutes = require('./routes/pagosCobranza');
const pagosBbvaRoutes = require('./routes/pagosBbva');
const propiedadesRoutes = require('./routes/propiedades');
const hipotecariosRoutes = require('./routes/hipotecarios');
const rentasRoutes = require('./routes/rentas');
const ventasPropiedadesRoutes = require('./routes/ventasPropiedades');

// Uso de rutas (Protegidas por authMiddleware excepto publicProyectos y desarrollos públicos)
app.use('/api/auth', authRoutes);
app.use('/api/proyectos', publicProyectosRoutes); // Rutas públicas para el frontend sin login
app.use('/api/desarrollos', desarrollosRoutes); // Web corporativa multi-desarrollo + leads (?ref)
app.use('/api/pagos-bbva', pagosBbvaRoutes); // Pasarela BBVA / Openpay (Sandbox & Producción + Webhook)
app.use('/api/propiedades', propiedadesRoutes.publicRouter); // Catálogo público Venta/Renta
app.use('/api/hipotecarios', hipotecariosRoutes.publicRouter); // Simulador + solicitudes públicas

app.use('/api/admin/proyectos', authMiddleware, proyectosRoutes);
app.use('/api/admin/lotes', authMiddleware, lotesRoutes);
app.use('/api/admin/planos', authMiddleware, planosRoutes);
app.use('/api/admin/compradores', authMiddleware, compradoresRoutes);
app.use('/api/admin/propietarios', authMiddleware, propietariosRoutes);
app.use('/api/admin/operaciones', authMiddleware, operacionesRoutes);
app.use('/api/admin/agentes', authMiddleware, agentesRoutes);
app.use('/api/admin/inversionistas', authMiddleware, inversionistasRoutes);
app.use('/api/admin/comisiones', authMiddleware, comisionesRoutes);
app.use('/api/admin/bancos', authMiddleware, bancosRoutes);
app.use('/api/admin/transacciones', authMiddleware, transaccionesRoutes);
app.use('/api/admin/cobranza', authMiddleware, cobranzaRoutes);
app.use('/api/admin/empleados', authMiddleware, empleadosRoutes);
app.use('/api/admin/nomina', authMiddleware, nominaRoutes);
app.use('/api/admin/configuracion', authMiddleware, configuracionRoutes);
app.use('/api/admin/jerarquias', authMiddleware, jerarquiasRoutes);
app.use('/api/admin/comisiones-motor', authMiddleware, comisionesMotorRoutes);
app.use('/api/admin/aportantes', authMiddleware, aportantesRoutes);
app.use('/api/admin/recursos', authMiddleware, recursosRoutes);
app.use('/api/admin/pagos-cobranza', authMiddleware, pagosCobranzaRoutes);
app.use('/api/admin/propiedades', authMiddleware, propiedadesRoutes.adminRouter);
app.use('/api/admin/hipotecarios', authMiddleware, hipotecariosRoutes.adminRouter);
app.use('/api/admin/rentas', authMiddleware, rentasRoutes);
app.use('/api/admin/ventas-propiedades', authMiddleware, ventasPropiedadesRoutes);

const PORT = process.env.PORT || 5000;
if (process.env.NODE_ENV !== 'production' && require.main === module) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

// Exportar la app para Vercel Serverless
module.exports = app;
