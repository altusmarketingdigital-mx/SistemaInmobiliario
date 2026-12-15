const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

async function recalcularJerarquia(patrocinadorId) {
  if (!patrocinadorId) return;
  const { rows: countRes } = await db.query(
    'SELECT COUNT(*)::int AS total FROM usuarios WHERE patrocinador_id = $1 AND activo = TRUE',
    [patrocinadorId]
  );
  const totalRed = countRes[0]?.total || 0;
  const { rows: ranks } = await db.query(
    `SELECT id FROM jerarquias_config
     WHERE minimo_agentes_red <= $1
     ORDER BY minimo_agentes_red DESC, orden_nivel DESC
     LIMIT 1`,
    [totalRed]
  );
  if (ranks.length > 0) {
    await db.query('UPDATE usuarios SET jerarquia_id = $1 WHERE id = $2', [ranks[0].id, patrocinadorId]);
  }
}

// Listar niveles de jerarquía configurables
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM jerarquias_config ORDER BY orden_nivel ASC');
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener jerarquías' });
  }
});

// Crear nivel de jerarquía
router.post('/', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { nombre_rango, minimo_agentes_red, porcentaje_bono_grupo, orden_nivel } = req.body;
  try {
    const { rows } = await db.query(
      `INSERT INTO jerarquias_config (nombre_rango, minimo_agentes_red, porcentaje_bono_grupo, orden_nivel)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [nombre_rango, minimo_agentes_red || 0, porcentaje_bono_grupo || 0, orden_nivel || 1]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear nivel de jerarquía' });
  }
});

// Editar nivel de jerarquía
router.put('/:id', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { id } = req.params;
  const { nombre_rango, minimo_agentes_red, porcentaje_bono_grupo, orden_nivel } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE jerarquias_config SET
        nombre_rango = COALESCE($1, nombre_rango),
        minimo_agentes_red = COALESCE($2, minimo_agentes_red),
        porcentaje_bono_grupo = COALESCE($3, porcentaje_bono_grupo),
        orden_nivel = COALESCE($4, orden_nivel)
       WHERE id = $5 RETURNING *`,
      [nombre_rango, minimo_agentes_red, porcentaje_bono_grupo, orden_nivel, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Nivel no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar jerarquía' });
  }
});

// Eliminar nivel de jerarquía
router.delete('/:id', authMiddleware.requireRole('ADMIN'), async (req, res) => {
  try {
    await db.query('DELETE FROM jerarquias_config WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar jerarquía' });
  }
});

// Listar red de agentes (ASESOR solo ve su red directa; ADMIN/GERENTE ven todos)
router.get('/agentes', async (req, res) => {
  const userRole = (req.user?.rol || '').toUpperCase();
  try {
    let query = `
      SELECT u.id, u.nombre, u.email, u.rol, u.whatsapp_numero, u.codigo_referido,
             u.patrocinador_id, u.jerarquia_id, u.activo,
             j.nombre_rango, j.porcentaje_bono_grupo,
             p.nombre AS patrocinador_nombre,
             (SELECT COUNT(*)::int FROM usuarios sub WHERE sub.patrocinador_id = u.id AND sub.activo = TRUE) AS invitados_count
      FROM usuarios u
      LEFT JOIN jerarquias_config j ON j.id = u.jerarquia_id
      LEFT JOIN usuarios p ON p.id = u.patrocinador_id
      WHERE u.rol IN ('ASESOR', 'GERENTE', 'ADMIN')
    `;
    const params = [];
    if (userRole === 'ASESOR') {
      params.push(req.user.id);
      query += ` AND (u.id = $1 OR u.patrocinador_id = $1)`;
    }
    query += ' ORDER BY u.id ASC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener agentes de red' });
  }
});

// Crear nuevo asesor con WhatsApp, código de referido y patrocinador
router.post('/agentes', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { nombre, email, password, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id } = req.body;
  try {
    const hash = await bcrypt.hash(password || '1k6asesor', 10);
    const code = (codigo_referido || nombre.replace(/\s+/g, '').slice(0, 6) + Math.floor(10 + Math.random() * 89)).toUpperCase();
    const { rows } = await db.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, nombre, email, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id`,
      [nombre, email, hash, rol || 'ASESOR', whatsapp_numero || '', code, patrocinador_id || null, jerarquia_id || null]
    );
    if (patrocinador_id) {
      await recalcularJerarquia(patrocinador_id);
    }
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    if (error.code === '23505') return res.status(400).json({ error: 'El correo o código de referido ya existe.' });
    res.status(500).json({ error: 'Error al crear asesor' });
  }
});

// Actualizar asesor (WhatsApp, patrocinador o ajuste manual de jerarquía)
router.put('/agentes/:id', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { id } = req.params;
  const { nombre, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id, rol } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE usuarios SET
        nombre = COALESCE($1, nombre),
        whatsapp_numero = COALESCE($2, whatsapp_numero),
        codigo_referido = COALESCE($3, codigo_referido),
        patrocinador_id = $4,
        jerarquia_id = $5,
        rol = COALESCE($6, rol)
       WHERE id = $7
       RETURNING id, nombre, email, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id`,
      [nombre, whatsapp_numero, codigo_referido, patrocinador_id || null, jerarquia_id || null, rol, id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado' });
    if (patrocinador_id) await recalcularJerarquia(patrocinador_id);
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar asesor' });
  }
});

module.exports = router;
