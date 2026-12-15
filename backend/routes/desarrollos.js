const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// ============================================================================
// RUTAS PÚBLICAS (WEB CORPORATIVA INVERTICKETS SAPI)
// ============================================================================

// Catálogo público de desarrollos (excluye DEMO por defecto)
router.get('/', async (req, res) => {
  const includeDemo = req.query.include_demo === 'true';
  try {
    const query = `
      SELECT d.*,
        COUNT(l.id)::int AS total_lotes,
        COUNT(l.id) FILTER (WHERE l.estado = 'Disponible')::int AS disponibles,
        COUNT(l.id) FILTER (WHERE l.estado = 'Apartado')::int AS apartados,
        COUNT(l.id) FILTER (WHERE l.estado = 'Vendido')::int AS vendidos
      FROM desarrollos d
      LEFT JOIN lotes l ON l.desarrollo_id = d.id
      ${includeDemo ? '' : "WHERE d.estatus != 'DEMO'"}
      GROUP BY d.id
      ORDER BY d.id ASC
    `;
    const { rows } = await db.query(query);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener desarrollos' });
  }
});

// Resolver código de referido (?ref=CODIGO_AGENTE) para atribución WhatsApp y CRM
router.get('/referido/:codigo', async (req, res) => {
  const { codigo } = req.params;
  try {
    const { rows } = await db.query(
      `SELECT id, nombre, rol, whatsapp_numero, codigo_referido
       FROM usuarios
       WHERE UPPER(codigo_referido) = UPPER($1) AND activo = TRUE
       LIMIT 1`,
      [codigo]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Código de asesor no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al resolver referido' });
  }
});

// Captura pública de prospectos (Inversionista, Aporta tu Terreno, Únete como Asesor)
router.post('/leads', async (req, res) => {
  const { desarrollo_id, codigo_referido_usado, tipo_lead, nombre, telefono, email, mensaje } = req.body;
  try {
    let agenteId = null;
    if (codigo_referido_usado) {
      const agRes = await db.query(
        'SELECT id FROM usuarios WHERE UPPER(codigo_referido) = UPPER($1) LIMIT 1',
        [codigo_referido_usado]
      );
      if (agRes.rows.length > 0) agenteId = agRes.rows[0].id;
    }

    const { rows } = await db.query(
      `INSERT INTO leads_crm (desarrollo_id, agente_id, codigo_referido_usado, tipo_lead, nombre, telefono, email, mensaje)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        desarrollo_id || null,
        agenteId,
        codigo_referido_usado || null,
        tipo_lead || 'INVERSIONISTA',
        nombre,
        telefono || '',
        email || '',
        mensaje || '',
      ]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar prospecto' });
  }
});

// Detalle público de un desarrollo por slug (con plano SVG y lotes sin datos privados)
router.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  try {
    const devRes = await db.query('SELECT * FROM desarrollos WHERE slug = $1 LIMIT 1', [slug]);
    if (devRes.rows.length === 0) return res.status(404).json({ error: 'Desarrollo no encontrado' });
    const desarrollo = devRes.rows[0];

    const planoRes = await db.query(
      'SELECT id, nombre_etapa, archivo_svg FROM planos WHERE desarrollo_id = $1 ORDER BY id DESC LIMIT 1',
      [desarrollo.id]
    );
    const plano = planoRes.rows[0] || null;

    const lotesRes = await db.query(
      `SELECT id, codigo, manzana, numero_lote, etapa, superficie_m2 AS superficie, precio_m2,
              medidas_frente_fondo, estado, titulo, descripcion
       FROM lotes
       WHERE desarrollo_id = $1
       ORDER BY NULLIF(regexp_replace(codigo, '\\D', '', 'g'), '')::int NULLS LAST, id ASC`,
      [desarrollo.id]
    );

    res.json({
      desarrollo,
      plano,
      lotes: lotesRes.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener detalle del desarrollo' });
  }
});

// ============================================================================
// RUTAS ADMINISTRATIVAS (PROTEGIDAS)
// ============================================================================

// Listar todos los desarrollos para el Selector Global en Admin (incluye DEMO)
router.get('/admin/all', authMiddleware, async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT d.*,
        u.nombre AS agente_captador_nombre,
        COUNT(l.id)::int AS total_lotes,
        COUNT(l.id) FILTER (WHERE l.estado = 'Disponible')::int AS disponibles,
        COUNT(l.id) FILTER (WHERE l.estado = 'Apartado')::int AS apartados,
        COUNT(l.id) FILTER (WHERE l.estado = 'Vendido')::int AS vendidos
      FROM desarrollos d
      LEFT JOIN usuarios u ON u.id = d.agente_captador_id
      LEFT JOIN lotes l ON l.desarrollo_id = d.id
      GROUP BY d.id, u.nombre
      ORDER BY d.id ASC
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al cargar desarrollos administrativos' });
  }
});

// Actualizar configuración general y comisiones default de un desarrollo
router.put('/admin/:id', authMiddleware, authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { id } = req.params;
  const {
    estatus,
    tipo_esquema,
    agente_captador_id,
    porcentaje_comision_venta_default,
    porcentaje_comision_captacion_default,
    porcentaje_comision_red_default,
  } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE desarrollos SET
        estatus = COALESCE($1, estatus),
        tipo_esquema = COALESCE($2, tipo_esquema),
        agente_captador_id = $3,
        porcentaje_comision_venta_default = COALESCE($4, porcentaje_comision_venta_default),
        porcentaje_comision_captacion_default = COALESCE($5, porcentaje_comision_captacion_default),
        porcentaje_comision_red_default = COALESCE($6, porcentaje_comision_red_default)
       WHERE id = $7 RETURNING *`,
      [
        estatus,
        tipo_esquema,
        agente_captador_id || null,
        porcentaje_comision_venta_default,
        porcentaje_comision_captacion_default,
        porcentaje_comision_red_default,
        id,
      ]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Desarrollo no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar desarrollo' });
  }
});

// Obtener leads del CRM (ASESOR solo ve los suyos; ADMIN/GERENTE ven todos)
router.get('/admin/leads', authMiddleware, async (req, res) => {
  const { desarrollo_id } = req.query;
  const userRole = (req.user?.rol || '').toUpperCase();
  try {
    let query = `
      SELECT lc.*, d.nombre AS desarrollo_nombre, u.nombre AS agente_nombre
      FROM leads_crm lc
      LEFT JOIN desarrollos d ON d.id = lc.desarrollo_id
      LEFT JOIN usuarios u ON u.id = lc.agente_id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND lc.desarrollo_id = $${params.length}`;
    }
    if (userRole === 'ASESOR') {
      params.push(req.user.id);
      query += ` AND lc.agente_id = $${params.length}`;
    }
    query += ' ORDER BY lc.created_at DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener leads' });
  }
});

module.exports = router;
