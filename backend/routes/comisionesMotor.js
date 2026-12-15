const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// Obtener acuerdos individuales de comisión
router.get('/acuerdos', authMiddleware.requireRole('ADMIN', 'GERENTE', 'FINANZAS'), async (req, res) => {
  const { desarrollo_id } = req.query;
  try {
    let query = `
      SELECT a.*, u.nombre AS agente_nombre, u.email AS agente_email, d.nombre AS desarrollo_nombre
      FROM acuerdos_comision_agente a
      JOIN usuarios u ON u.id = a.agente_id
      LEFT JOIN desarrollos d ON d.id = a.desarrollo_id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND (a.desarrollo_id = $${params.length} OR a.desarrollo_id IS NULL)`;
    }
    query += ' ORDER BY a.id DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener acuerdos individuales' });
  }
});

// Crear o actualizar acuerdo individual por agente (global o por desarrollo)
router.post('/acuerdos', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const { agente_id, desarrollo_id, porcentaje_venta, porcentaje_captacion, porcentaje_red, notas } = req.body;
  try {
    const { rows } = await db.query(
      `INSERT INTO acuerdos_comision_agente (agente_id, desarrollo_id, porcentaje_venta, porcentaje_captacion, porcentaje_red, notas)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (agente_id, desarrollo_id) DO UPDATE SET
         porcentaje_venta = EXCLUDED.porcentaje_venta,
         porcentaje_captacion = EXCLUDED.porcentaje_captacion,
         porcentaje_red = EXCLUDED.porcentaje_red,
         notas = EXCLUDED.notas,
         activo = TRUE
       RETURNING *`,
      [agente_id, desarrollo_id || null, porcentaje_venta || null, porcentaje_captacion || null, porcentaje_red || null, notas || '']
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al guardar acuerdo individual' });
  }
});

router.delete('/acuerdos/:id', authMiddleware.requireRole('ADMIN'), async (req, res) => {
  try {
    await db.query('DELETE FROM acuerdos_comision_agente WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar acuerdo' });
  }
});

// Helper: obtener tasa vigente (acuerdo específico > acuerdo global agente > default desarrollo)
async function resolverPorcentaje(agenteId, desarrollo, campoAcuerdo, campoDefault) {
  if (!agenteId) return Number(desarrollo[campoDefault] || 0);
  const { rows } = await db.query(
    `SELECT ${campoAcuerdo} AS pct
     FROM acuerdos_comision_agente
     WHERE agente_id = $1 AND activo = TRUE AND (desarrollo_id = $2 OR desarrollo_id IS NULL)
     ORDER BY desarrollo_id NULLS LAST LIMIT 1`,
    [agenteId, desarrollo.id]
  );
  if (rows.length > 0 && rows[0].pct !== null) {
    return Number(rows[0].pct);
  }
  return Number(desarrollo[campoDefault] || 0);
}

// Calcular y registrar comisiones en cascada (Inmutabilidad histórica)
router.post('/calcular', authMiddleware.requireRole('ADMIN', 'GERENTE', 'FINANZAS'), async (req, res) => {
  const { operacion_id, lote_id, desarrollo_id, agente_vendedor_id, monto_base, notas } = req.body;
  try {
    const devRes = await db.query('SELECT * FROM desarrollos WHERE id = $1', [desarrollo_id]);
    if (devRes.rows.length === 0) return res.status(404).json({ error: 'Desarrollo no encontrado' });
    const dev = devRes.rows[0];

    const registros = [];
    const base = Number(monto_base || 0);

    // 1. Comisión Venta Directa
    if (agente_vendedor_id) {
      const pctVenta = await resolverPorcentaje(agente_vendedor_id, dev, 'porcentaje_venta', 'porcentaje_comision_venta_default');
      if (pctVenta > 0) {
        const montoCom = +((base * pctVenta) / 100).toFixed(2);
        const r1 = await db.query(
          `INSERT INTO comisiones_ledger (operacion_id, lote_id, desarrollo_id, agente_id, tipo_comision, porcentaje_aplicado, monto_base, monto_comision, notas)
           VALUES ($1, $2, $3, $4, 'VENTA_DIRECTA', $5, $6, $7, $8) RETURNING *`,
          [operacion_id || null, lote_id || null, dev.id, agente_vendedor_id, pctVenta, base, montoCom, notas || 'Venta directa']
        );
        registros.push(r1.rows[0]);
      }

      // 3. Comisión por Red / Reclutamiento (patrocinador_id del vendedor)
      const vendRes = await db.query('SELECT patrocinador_id FROM usuarios WHERE id = $1', [agente_vendedor_id]);
      const patrocinadorId = vendRes.rows[0]?.patrocinador_id;
      if (patrocinadorId) {
        const pctRed = await resolverPorcentaje(patrocinadorId, dev, 'porcentaje_red', 'porcentaje_comision_red_default');
        if (pctRed > 0) {
          const montoComRed = +((base * pctRed) / 100).toFixed(2);
          const r3 = await db.query(
            `INSERT INTO comisiones_ledger (operacion_id, lote_id, desarrollo_id, agente_id, tipo_comision, porcentaje_aplicado, monto_base, monto_comision, notas)
             VALUES ($1, $2, $3, $4, 'RED', $5, $6, $7, $8) RETURNING *`,
            [operacion_id || null, lote_id || null, dev.id, patrocinadorId, pctRed, base, montoComRed, 'Comisión por red de reclutamiento']
          );
          registros.push(r3.rows[0]);
        }
      }
    }

    // 2. Comisión por Captación de Desarrollo
    if (dev.agente_captador_id) {
      const pctCap = await resolverPorcentaje(dev.agente_captador_id, dev, 'porcentaje_captacion', 'porcentaje_comision_captacion_default');
      if (pctCap > 0) {
        const montoComCap = +((base * pctCap) / 100).toFixed(2);
        const r2 = await db.query(
          `INSERT INTO comisiones_ledger (operacion_id, lote_id, desarrollo_id, agente_id, tipo_comision, porcentaje_aplicado, monto_base, monto_comision, notas)
           VALUES ($1, $2, $3, $4, 'CAPTACION', $5, $6, $7, $8) RETURNING *`,
          [operacion_id || null, lote_id || null, dev.id, dev.agente_captador_id, pctCap, base, montoComCap, 'Comisión por captación de desarrollo']
        );
        registros.push(r2.rows[0]);
      }
    }

    res.status(201).json({ generadas: registros.length, registros });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al calcular comisiones en cascada' });
  }
});

// Consultar Ledger (ASESOR solo ve las suyas; ADMIN/FINANZAS ven todas)
router.get('/ledger', async (req, res) => {
  const { desarrollo_id } = req.query;
  const userRole = (req.user?.rol || '').toUpperCase();
  try {
    let query = `
      SELECT cl.*, u.nombre AS agente_nombre, d.nombre AS desarrollo_nombre, l.codigo AS lote_codigo
      FROM comisiones_ledger cl
      JOIN usuarios u ON u.id = cl.agente_id
      JOIN desarrollos d ON d.id = cl.desarrollo_id
      LEFT JOIN lotes l ON l.id = cl.lote_id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND cl.desarrollo_id = $${params.length}`;
    }
    if (userRole === 'ASESOR') {
      params.push(req.user.id);
      query += ` AND cl.agente_id = $${params.length}`;
    }
    query += ' ORDER BY cl.created_at DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener ledger de comisiones' });
  }
});

// Cambiar estatus de comisión (PENDIENTE -> AUTORIZADA -> PAGADA)
router.put('/ledger/:id/estatus', authMiddleware.requireRole('ADMIN', 'FINANZAS'), async (req, res) => {
  const { estatus } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE comisiones_ledger SET estatus = $1 WHERE id = $2 RETURNING *',
      [estatus, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Registro no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar estatus' });
  }
});

module.exports = router;
