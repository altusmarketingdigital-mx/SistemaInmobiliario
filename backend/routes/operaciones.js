const express = require('express');
const router = express.Router();
const db = require('../db');

// Obtener operaciones con joins (filtrado opcional por desarrollo_id y rol ASESOR)
router.get('/', async (req, res) => {
  const { desarrollo_id } = req.query;
  const userRole = (req.user?.rol || '').toUpperCase();
  try {
    let query = `
      SELECT o.*, 
             l.codigo as lote_codigo, l.desarrollo_id,
             c.nombre as comprador_nombre,
             a.nombre as agente_nombre 
      FROM operaciones o
      LEFT JOIN lotes l ON o.lote_id = l.id
      LEFT JOIN compradores c ON o.comprador_id = c.id
      LEFT JOIN agentes a ON o.agente_id = a.id
      WHERE 1=1
    `;
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      query += ` AND l.desarrollo_id = $${params.length}`;
    }
    if (userRole === 'ASESOR') {
      params.push(req.user.id);
      query += ` AND o.agente_id = $${params.length}`;
    }
    query += ' ORDER BY o.created_at DESC';
    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener operaciones' });
  }
});

// Crear operación con bloqueo de doble apartado y transacción ACID
router.post('/', async (req, res) => {
  const { lote_id, comprador_id, agente_id, tipo_operacion, monto, estado, notas, autorizacion_admin } = req.body;
  if (!lote_id || !comprador_id || !tipo_operacion || !monto) {
    return res.status(400).json({ error: 'Faltan campos requeridos' });
  }
  const userRole = (req.user?.rol || '').toUpperCase();

  try {
    const operacion = await db.withTransaction(async (client) => {
      // 0. Bloqueo de fila y validación anti-doble-apartado
      const loteRes = await client.query('SELECT id, estado FROM lotes WHERE id = $1 FOR UPDATE', [lote_id]);
      if (loteRes.rows.length === 0) {
        const err = new Error('Lote no encontrado');
        err.status = 404;
        throw err;
      }
      const estadoActual = loteRes.rows[0].estado;
      if (estadoActual !== 'Disponible' && !(autorizacion_admin === true && userRole === 'ADMIN')) {
        const err = new Error(`El lote ya se encuentra ${estadoActual}. Se requiere autorización administrativa expresa para reasignarlo.`);
        err.status = 409;
        throw err;
      }

      // 1. Crear la operación
      const { rows } = await client.query(
        'INSERT INTO operaciones (lote_id, comprador_id, agente_id, tipo_operacion, monto, estado, notas) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
        [lote_id, comprador_id, agente_id || null, tipo_operacion, monto, estado || 'Activa', notas || '']
      );
      const op = rows[0];

      // 2. Actualizar el estado del lote
      let loteEstado = 'Apartado';
      if (tipo_operacion === 'Venta') loteEstado = 'Vendido';
      if (tipo_operacion === 'Renta') loteEstado = 'Rentado';
      await client.query('UPDATE lotes SET estado = $1 WHERE id = $2', [loteEstado, lote_id]);

      // 3. Generar comisión legacy si aplica
      if (agente_id) {
        const agenteRes = await client.query('SELECT porcentaje_comision FROM agentes WHERE id = $1', [agente_id]);
        if (agenteRes.rows.length > 0) {
          const porcentaje = parseFloat(agenteRes.rows[0].porcentaje_comision);
          if (porcentaje > 0) {
            const comisionMonto = (parseFloat(monto) * porcentaje) / 100;
            await client.query(
              'INSERT INTO comisiones (operacion_id, agente_id, monto) VALUES ($1, $2, $3)',
              [op.id, agente_id, comisionMonto]
            );
          }
        }
      }

      return op;
    });

    res.status(201).json(operacion);
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({ error: error.message || 'Error al crear operacion' });
  }
});

// Actualizar estado de operación (libera el lote automáticamente si se cancela o vence)
router.put('/:id/estado', async (req, res) => {
  const { id } = req.params;
  const { estado } = req.body;
  try {
    const updated = await db.withTransaction(async (client) => {
      const { rows } = await client.query(
        'UPDATE operaciones SET estado = $1 WHERE id = $2 RETURNING *',
        [estado, id]
      );
      if (rows.length === 0) return null;
      const op = rows[0];
      if ((estado === 'Cancelada' || estado === 'Vencida') && op.lote_id) {
        await client.query("UPDATE lotes SET estado = 'Disponible' WHERE id = $1", [op.lote_id]);
      }
      return op;
    });

    if (!updated) return res.status(404).json({ error: 'Operacion no encontrada' });
    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar estado operacion' });
  }
});

module.exports = router;
