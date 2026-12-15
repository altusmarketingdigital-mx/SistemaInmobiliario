const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// Listar recursos por desarrollo y categoría (Admin + Agentes)
router.get('/', async (req, res) => {
  const { desarrollo_id, categoria } = req.query;
  try {
    let query = `
      SELECT r.*, d.nombre AS desarrollo_nombre
      FROM recursos_desarrollo r
      JOIN desarrollos d ON d.id = r.desarrollo_id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND r.desarrollo_id = $${params.length}`;
    }
    if (categoria && categoria !== 'TODAS') {
      params.push(categoria);
      query += ` AND r.categoria = $${params.length}`;
    }
    query += ' ORDER BY r.created_at DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener recursos del desarrollo' });
  }
});

// Subir / registrar recurso documental
router.post('/', authMiddleware.requireRole('ADMIN', 'DOCUMENTACION', 'GERENTE'), async (req, res) => {
  const { desarrollo_id, categoria, titulo, descripcion, archivo_url, tipo_archivo } = req.body;
  try {
    const { rows } = await db.query(
      `INSERT INTO recursos_desarrollo (desarrollo_id, categoria, titulo, descripcion, archivo_url, tipo_archivo)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [desarrollo_id, categoria, titulo, descripcion || '', archivo_url, tipo_archivo || 'PDF']
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar recurso' });
  }
});

router.delete('/:id', authMiddleware.requireRole('ADMIN', 'DOCUMENTACION'), async (req, res) => {
  try {
    await db.query('DELETE FROM recursos_desarrollo WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar recurso' });
  }
});

module.exports = router;
