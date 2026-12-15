const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// Listar acuerdos de aportación
router.get('/', async (req, res) => {
  const { desarrollo_id } = req.query;
  const userRole = (req.user?.rol || '').toUpperCase();
  try {
    let query = `
      SELECT da.*, u.nombre AS propietario_nombre, u.email AS propietario_email, d.nombre AS desarrollo_nombre
      FROM desarrollo_aportantes da
      JOIN usuarios u ON u.id = da.propietario_usuario_id
      JOIN desarrollos d ON d.id = da.desarrollo_id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND da.desarrollo_id = $${params.length}`;
    }
    if (userRole === 'PROPIETARIO_APORTANTE') {
      params.push(req.user.id);
      query += ` AND da.propietario_usuario_id = $${params.length}`;
    }
    query += ' ORDER BY da.id DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener acuerdos de aportación' });
  }
});

// Listar usuarios disponibles para vincular como propietarios aportantes
router.get('/usuarios', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  try {
    const { rows } = await db.query(
      "SELECT id, nombre, email, rol FROM usuarios WHERE rol IN ('PROPIETARIO_APORTANTE', 'ADMIN') ORDER BY nombre ASC"
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener propietarios' });
  }
});

// Crear acuerdo de aportación validando que la suma no exceda 100%
router.post('/', authMiddleware.requireRole('ADMIN', 'GERENTE'), async (req, res) => {
  const {
    desarrollo_id,
    propietario_usuario_id,
    porcentaje_participacion,
    base_calculo,
    etapas_asignadas,
    frecuencia_liquidacion,
    monto_liquidado,
    notas_acuerdo,
  } = req.body;
  try {
    const sumRes = await db.query(
      'SELECT COALESCE(SUM(porcentaje_participacion), 0)::numeric AS total FROM desarrollo_aportantes WHERE desarrollo_id = $1 AND activo = TRUE',
      [desarrollo_id]
    );
    const totalActual = Number(sumRes.rows[0]?.total || 0);
    if (totalActual + Number(porcentaje_participacion) > 100) {
      return res.status(400).json({
        error: `La suma de participación en el desarrollo excedería el 100% (actual: ${totalActual}%).`,
      });
    }

    const { rows } = await db.query(
      `INSERT INTO desarrollo_aportantes (
        desarrollo_id, propietario_usuario_id, porcentaje_participacion,
        base_calculo, etapas_asignadas, frecuencia_liquidacion, monto_liquidado, notas_acuerdo
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [
        desarrollo_id,
        propietario_usuario_id,
        porcentaje_participacion,
        base_calculo || 'VENTA_CONTRATADA',
        etapas_asignadas ? JSON.stringify(etapas_asignadas) : null,
        frecuencia_liquidacion || 'MENSUAL',
        monto_liquidado || 0,
        notas_acuerdo || '',
      ]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear acuerdo de aportación' });
  }
});

router.delete('/:id', authMiddleware.requireRole('ADMIN'), async (req, res) => {
  try {
    await db.query('DELETE FROM desarrollo_aportantes WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al eliminar acuerdo de aportación' });
  }
});

// Portal Auditado para PROPIETARIO_APORTANTE (solo lectura, oculta comisiones de agentes)
router.get('/mi-portal', async (req, res) => {
  const userRole = (req.user?.rol || '').toUpperCase();
  const targetUserId = userRole === 'PROPIETARIO_APORTANTE' ? req.user.id : req.query.usuario_id || req.user.id;
  try {
    const { rows: acuerdos } = await db.query(
      `SELECT da.*, d.nombre AS desarrollo_nombre, d.ubicacion, d.estatus AS desarrollo_estatus
       FROM desarrollo_aportantes da
       JOIN desarrollos d ON d.id = da.desarrollo_id
       WHERE da.propietario_usuario_id = $1 AND da.activo = TRUE`,
      [targetUserId]
    );

    const resultados = [];
    for (const ac of acuerdos) {
      const { rows: invRows } = await db.query(
        `SELECT
          COUNT(*)::int AS total_lotes,
          COUNT(*) FILTER (WHERE estado = 'Disponible')::int AS disponibles,
          COUNT(*) FILTER (WHERE estado = 'Apartado')::int AS apartados,
          COUNT(*) FILTER (WHERE estado = 'Vendido')::int AS vendidos,
          COALESCE(SUM(superficie_m2 * precio_m2) FILTER (WHERE estado IN ('Apartado', 'Vendido')), 0)::numeric AS ventas_contratadas
         FROM lotes
         WHERE desarrollo_id = $1`,
        [ac.desarrollo_id]
      );
      const inv = invRows[0];

      // Flujo efectivamente cobrado: suma de pagos_movimientos + operaciones previas
      const { rows: cobroRows } = await db.query(
        `SELECT (
          COALESCE((SELECT SUM(pm.monto_abonado) FROM pagos_movimientos pm WHERE pm.desarrollo_id = $1 AND pm.anulado = FALSE), 0) +
          COALESCE((SELECT SUM(o.monto) FROM operaciones o JOIN lotes l ON l.id = o.lote_id WHERE l.desarrollo_id = $1), 0)
        )::numeric AS flujo_cobrado`,
        [ac.desarrollo_id]
      );
      const flujoCobrado = Number(cobroRows[0]?.flujo_cobrado || 0);
      const ventasContratadas = Number(inv.ventas_contratadas || 0);
      const baseMonto = ac.base_calculo === 'FLUJO_COBRADO' ? flujoCobrado : ventasContratadas;
      const montoDevengado = +((baseMonto * Number(ac.porcentaje_participacion)) / 100).toFixed(2);
      const montoLiquidado = Number(ac.monto_liquidado || 0);
      const saldoPendiente = +(montoDevengado - montoLiquidado).toFixed(2);

      const { rows: lotesDetalle } = await db.query(
        `SELECT id, codigo, etapa, manzana, numero_lote, superficie_m2, precio_m2, estado
         FROM lotes
         WHERE desarrollo_id = $1 AND estado IN ('Apartado', 'Vendido')
         ORDER BY id DESC LIMIT 100`,
        [ac.desarrollo_id]
      );

      resultados.push({
        acuerdo: ac,
        resumen: {
          ...inv,
          avance_comercial_pct: inv.total_lotes > 0 ? +(((inv.apartados + inv.vendidos) * 100) / inv.total_lotes).toFixed(1) : 0,
          ventas_contratadas: ventasContratadas,
          flujo_cobrado: flujoCobrado,
          monto_devengado: montoDevengado,
          monto_liquidado: montoLiquidado,
          saldo_pendiente: saldoPendiente,
        },
        lotes_detalle: lotesDetalle,
      });
    }

    res.json(resultados);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al cargar portal de propietario' });
  }
});

module.exports = router;
