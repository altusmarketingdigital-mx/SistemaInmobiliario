const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// Detección automática de cartera vencida
async function detectarCarteraVencida(desarrolloId) {
  const devFilter = desarrolloId ? 'AND desarrollo_id = $1' : '';
  const params = desarrolloId ? [desarrolloId] : [];

  await db.query(
    `UPDATE amortizaciones_cobranza
     SET estatus = 'VENCIDO'
     WHERE fecha_vencimiento < CURRENT_DATE
       AND saldo_parcialidad > 0
       AND estatus IN ('PENDIENTE', 'PAGADO_PARCIAL')
       ${devFilter}`,
    params
  );

  await db.query(
    `UPDATE planes_pago_venta p
     SET estatus_financiero = 'ATRASADO'
     WHERE p.estatus_financiero = 'AL_CORRIENTE'
       ${desarrolloId ? 'AND p.desarrollo_id = $1' : ''}
       AND EXISTS (
         SELECT 1 FROM amortizaciones_cobranza a
         WHERE a.plan_pago_id = p.id AND a.estatus = 'VENCIDO'
       )`,
    params
  );
}

// 1. Dashboard de Cobranza (KPIs + Listado de Cuentas por Cobrar)
router.get('/dashboard', async (req, res) => {
  const { desarrollo_id, estatus, etapa, asesor_id } = req.query;
  const userRole = (req.user?.rol || '').toUpperCase();
  if (userRole === 'PROPIETARIO_APORTANTE') {
    return res.status(403).json({ error: 'Consulta tus totales cobrados en el Portal de Propietario.' });
  }

  try {
    await detectarCarteraVencida(desarrollo_id || null);

    let where = 'WHERE 1=1';
    const params = [];
    if (desarrollo_id) {
      params.push(desarrollo_id);
      where += ` AND p.desarrollo_id = $${params.length}`;
    }
    if (userRole === 'ASESOR') {
      params.push(req.user.id);
      where += ` AND p.asesor_id = $${params.length}`;
    } else if (asesor_id) {
      params.push(asesor_id);
      where += ` AND p.asesor_id = $${params.length}`;
    }
    if (estatus && estatus !== 'TODOS') {
      params.push(estatus);
      where += ` AND p.estatus_financiero = $${params.length}`;
    }
    if (etapa && etapa !== 'TODAS') {
      params.push(etapa);
      where += ` AND l.etapa = $${params.length}`;
    }

    const { rows: cuentas } = await db.query(
      `SELECT p.*,
        d.nombre AS desarrollo_nombre,
        l.codigo AS lote_codigo, l.etapa AS lote_etapa, l.manzana AS lote_manzana,
        c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, c.email AS cliente_email,
        u.nombre AS asesor_nombre,
        COALESCE((SELECT SUM(pm.monto_abonado) FROM pagos_movimientos pm WHERE pm.plan_pago_id = p.id AND pm.anulado = FALSE), 0)::numeric AS total_pagado,
        COALESCE((SELECT SUM(a.saldo_parcialidad) FROM amortizaciones_cobranza a WHERE a.plan_pago_id = p.id), 0)::numeric AS saldo_pendiente,
        COALESCE((SELECT SUM(a.saldo_parcialidad) FROM amortizaciones_cobranza a WHERE a.plan_pago_id = p.id AND a.estatus = 'VENCIDO'), 0)::numeric AS monto_vencido,
        (SELECT MIN(a.fecha_vencimiento) FROM amortizaciones_cobranza a WHERE a.plan_pago_id = p.id AND a.saldo_parcialidad > 0) AS proximo_vencimiento
       FROM planes_pago_venta p
       JOIN desarrollos d ON d.id = p.desarrollo_id
       LEFT JOIN lotes l ON l.id = p.lote_id
       JOIN compradores c ON c.id = p.cliente_id
       LEFT JOIN usuarios u ON u.id = p.asesor_id
       ${where}
       ORDER BY
         CASE WHEN p.estatus_financiero = 'ATRASADO' THEN 0 ELSE 1 END,
         p.created_at DESC`,
      params
    );

    // KPIs filtrados por desarrollo (y asesor si aplica)
    let kpiWhere = 'WHERE 1=1';
    const kpiParams = [];
    if (desarrollo_id) {
      kpiParams.push(desarrollo_id);
      kpiWhere += ` AND desarrollo_id = $${kpiParams.length}`;
    }
    if (userRole === 'ASESOR') {
      kpiParams.push(req.user.id);
      kpiWhere += ` AND asesor_id = $${kpiParams.length}`;
    }

    const totalContratado = cuentas
      .filter((c) => c.estatus_financiero !== 'CANCELADO')
      .reduce((acc, c) => acc + Number(c.precio_final || 0), 0);
    const saldoPorCobrar = cuentas.reduce((acc, c) => acc + Number(c.saldo_pendiente || 0), 0);
    const carteraVencidaMonto = cuentas.reduce((acc, c) => acc + Number(c.monto_vencido || 0), 0);
    const carteraVencidaClientes = cuentas.filter((c) => Number(c.monto_vencido || 0) > 0).length;

    let payWhere = 'WHERE anulado = FALSE';
    const payParams = [];
    if (desarrollo_id) {
      payParams.push(desarrollo_id);
      payWhere += ` AND desarrollo_id = $${payParams.length}`;
    }
    const { rows: payStats } = await db.query(
      `SELECT
        COALESCE(SUM(monto_abonado), 0)::numeric AS acumulado,
        COALESCE(SUM(monto_abonado) FILTER (WHERE DATE_TRUNC('month', fecha_pago) = DATE_TRUNC('month', CURRENT_DATE)), 0)::numeric AS mes
       FROM pagos_movimientos ${payWhere}`,
      payParams
    );

    res.json({
      kpis: {
        total_contratado: +totalContratado.toFixed(2),
        ingresos_mes: Number(payStats[0]?.mes || 0),
        ingresos_acumulado: Number(payStats[0]?.acumulado || 0),
        saldo_por_cobrar: +saldoPorCobrar.toFixed(2),
        cartera_vencida_monto: +carteraVencidaMonto.toFixed(2),
        cartera_vencida_clientes: carteraVencidaClientes,
      },
      cuentas,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al cargar dashboard de cobranza' });
  }
});

// 2. Crear Plan de Pago y Generar Calendario Automático
router.post('/planes', authMiddleware.requireRole('ADMIN', 'FINANZAS', 'GERENTE'), async (req, res) => {
  const {
    venta_id,
    lote_id,
    desarrollo_id,
    cliente_id,
    asesor_id,
    precio_lista,
    descuento_autorizado,
    monto_apartado,
    monto_enganche,
    numero_mensualidades,
    tasa_interes_anual,
    dia_corte_mensual,
  } = req.body;

  try {
    const pLista = Number(precio_lista || 0);
    const desc = Number(descuento_autorizado || 0);
    const pFinal = +(pLista - desc).toFixed(2);
    const apart = Number(monto_apartado || 0);
    const eng = Number(monto_enganche || 0);
    const saldoFinanciar = Math.max(0, +(pFinal - apart - eng).toFixed(2));
    const nMeses = Number(numero_mensualidades || 0);
    const tasaAnual = Number(tasa_interes_anual || 0);
    const diaCorte = Math.min(28, Math.max(1, Number(dia_corte_mensual || 15)));

    const { rows: planRows } = await db.query(
      `INSERT INTO planes_pago_venta (
        venta_id, lote_id, desarrollo_id, cliente_id, asesor_id,
        precio_lista, descuento_autorizado, precio_final, monto_apartado,
        monto_enganche, saldo_a_financiar, numero_mensualidades, tasa_interes_anual, dia_corte_mensual
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [
        venta_id || null,
        lote_id || null,
        desarrollo_id,
        cliente_id,
        asesor_id || null,
        pLista,
        desc,
        pFinal,
        apart,
        eng,
        saldoFinanciar,
        nMeses,
        tasaAnual,
        diaCorte,
      ]
    );
    const plan = planRows[0];

    // Parcialidad 0: Enganche (o Apartado + Enganche)
    const today = new Date().toISOString().slice(0, 10);
    if (eng > 0) {
      await db.query(
        `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, saldo_parcialidad, estatus)
         VALUES ($1, $2, 0, 'Enganche', $3, $4, $4, 'PENDIENTE')`,
        [plan.id, desarrollo_id, today, eng]
      );
    }

    // Parcialidades 1..N: Mensualidades
    if (nMeses > 0 && saldoFinanciar > 0) {
      const iMensual = tasaAnual / 100 / 12;
      const cuota =
        iMensual > 0
          ? +((saldoFinanciar * iMensual) / (1 - Math.pow(1 + iMensual, -nMeses))).toFixed(2)
          : +(saldoFinanciar / nMeses).toFixed(2);

      for (let m = 1; m <= nMeses; m++) {
        const dt = new Date();
        dt.setMonth(dt.getMonth() + m);
        dt.setDate(diaCorte);
        await db.query(
          `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, saldo_parcialidad, estatus)
           VALUES ($1, $2, $3, $4, $5, $6, $6, 'PENDIENTE')`,
          [plan.id, desarrollo_id, m, `Mensualidad ${m}/${nMeses}`, dt.toISOString().slice(0, 10), cuota]
        );
      }
    }

    if (lote_id) {
      await db.query("UPDATE lotes SET estado = 'Apartado' WHERE id = $1 AND estado = 'Disponible'", [lote_id]);
    }

    res.status(201).json(plan);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear plan de pago' });
  }
});

// 3. Estado de Cuenta Individual (Plan + Amortizaciones + Recibos)
router.get('/planes/:id', async (req, res) => {
  try {
    const planRes = await db.query(
      `SELECT p.*, d.nombre AS desarrollo_nombre, d.ubicacion AS desarrollo_ubicacion,
        l.codigo AS lote_codigo, l.etapa AS lote_etapa, l.manzana AS lote_manzana, l.superficie_m2,
        c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, c.email AS cliente_email,
        u.nombre AS asesor_nombre
       FROM planes_pago_venta p
       JOIN desarrollos d ON d.id = p.desarrollo_id
       LEFT JOIN lotes l ON l.id = p.lote_id
       JOIN compradores c ON c.id = p.cliente_id
       LEFT JOIN usuarios u ON u.id = p.asesor_id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (planRes.rows.length === 0) return res.status(404).json({ error: 'Plan no encontrado' });

    const plan = planRes.rows[0];
    if ((req.user?.rol || '').toUpperCase() === 'ASESOR' && plan.asesor_id !== req.user.id) {
      return res.status(403).json({ error: 'Solo puedes consultar estados de cuenta de tus clientes.' });
    }

    const amortRes = await db.query(
      'SELECT * FROM amortizaciones_cobranza WHERE plan_pago_id = $1 ORDER BY numero_parcialidad ASC',
      [plan.id]
    );
    const movRes = await db.query(
      `SELECT pm.*, u.nombre AS registrado_por_nombre
       FROM pagos_movimientos pm
       LEFT JOIN usuarios u ON u.id = pm.registrado_por_id
       WHERE pm.plan_pago_id = $1
       ORDER BY pm.fecha_pago DESC, pm.created_at DESC`,
      [plan.id]
    );

    res.json({
      plan,
      amortizaciones: amortRes.rows,
      movimientos: movRes.rows,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener estado de cuenta' });
  }
});

// 4. Registrar Pago / Abono Inteligente (ACID, solo ADMIN / FINANZAS)
router.post('/movimientos', authMiddleware.requireRole('ADMIN', 'FINANZAS'), async (req, res) => {
  const { plan_pago_id, amortizacion_id, monto_abonado, metodo_pago, referencia_bancaria, fecha_pago, comprobante_url, notas } = req.body;
  try {
    const monto = Number(monto_abonado || 0);
    if (monto <= 0) return res.status(400).json({ error: 'El monto debe ser mayor a 0' });

    const movimiento = await db.withTransaction(async (client) => {
      const planRes = await client.query(
        'SELECT p.*, d.slug FROM planes_pago_venta p JOIN desarrollos d ON d.id = p.desarrollo_id WHERE p.id = $1 FOR UPDATE',
        [plan_pago_id]
      );
      if (planRes.rows.length === 0) {
        const err = new Error('Plan de pago no encontrado');
        err.status = 404;
        throw err;
      }
      const plan = planRes.rows[0];

      const prefix = (plan.slug || 'DEV').replace(/[^a-zA-Z]/g, '').slice(0, 3).toUpperCase() || 'DEV';
      const countRes = await client.query('SELECT COUNT(*)::int AS total FROM pagos_movimientos WHERE desarrollo_id = $1', [plan.desarrollo_id]);
      const nextNum = (countRes.rows[0]?.total || 0) + 1;
      const folio = `REC-${prefix}-${String(nextNum).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const movRes = await client.query(
        `INSERT INTO pagos_movimientos (
          folio_recibo, plan_pago_id, amortizacion_id, desarrollo_id, cliente_id,
          monto_abonado, metodo_pago, referencia_bancaria, fecha_pago, comprobante_url, registrado_por_id, notas
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
        [
          folio,
          plan.id,
          amortizacion_id || null,
          plan.desarrollo_id,
          plan.cliente_id,
          monto,
          metodo_pago || 'TRANSFERENCIA',
          referencia_bancaria || '',
          fecha_pago || new Date().toISOString().slice(0, 10),
          comprobante_url || '',
          req.user.id,
          notas || '',
        ]
      );

      let restante = monto;
      const { rows: amorts } = await client.query(
        `SELECT * FROM amortizaciones_cobranza
         WHERE plan_pago_id = $1 AND saldo_parcialidad > 0
         ORDER BY CASE WHEN id = $2 THEN 0 ELSE 1 END, numero_parcialidad ASC`,
        [plan.id, amortizacion_id || '00000000-0000-0000-0000-000000000000']
      );

      for (const a of amorts) {
        if (restante <= 0) break;
        const saldoA = Number(a.saldo_parcialidad);
        const aplicar = Math.min(restante, saldoA);
        const nuevoPagado = +(Number(a.monto_pagado) + aplicar).toFixed(2);
        const nuevoSaldo = Math.max(0, +(saldoA - aplicar).toFixed(2));
        const nuevoEstatus = nuevoSaldo <= 0.01 ? 'PAGADO' : 'PAGADO_PARCIAL';

        await client.query(
          `UPDATE amortizaciones_cobranza
           SET monto_pagado = $1, saldo_parcialidad = $2, estatus = $3, fecha_ultimo_pago = NOW()
           WHERE id = $4`,
          [nuevoPagado, nuevoSaldo, nuevoEstatus, a.id]
        );
        restante = +(restante - aplicar).toFixed(2);
      }

      const { rows: saldoRes } = await client.query(
        `SELECT
          COALESCE(SUM(saldo_parcialidad), 0)::numeric AS saldo_total,
          COUNT(*) FILTER (WHERE estatus = 'VENCIDO')::int AS vencidas
         FROM amortizaciones_cobranza WHERE plan_pago_id = $1`,
        [plan.id]
      );
      const saldoTotal = Number(saldoRes[0]?.saldo_total || 0);
      const vencidas = saldoRes[0]?.vencidas || 0;

      if (saldoTotal <= 0.01) {
        await client.query("UPDATE planes_pago_venta SET estatus_financiero = 'LIQUIDADO' WHERE id = $1", [plan.id]);
        if (plan.lote_id) {
          await client.query("UPDATE lotes SET estado = 'Vendido' WHERE id = $1", [plan.lote_id]);
        }
      } else if (vencidas === 0) {
        await client.query("UPDATE planes_pago_venta SET estatus_financiero = 'AL_CORRIENTE' WHERE id = $1", [plan.id]);
      }

      if (plan.lote_id) {
        await client.query(
          "UPDATE comisiones_ledger SET estatus = 'AUTORIZADA' WHERE lote_id = $1 AND estatus = 'PENDIENTE'",
          [plan.lote_id]
        );
      }

      return movRes.rows[0];
    });

    res.status(201).json(movimiento);
  } catch (error) {
    console.error(error);
    res.status(error.status || 500).json({ error: error.message || 'Error al registrar pago' });
  }
});

// 5. Anular recibo (Auditoría, solo ADMIN / FINANZAS)
router.put('/movimientos/:id/anular', authMiddleware.requireRole('ADMIN', 'FINANZAS'), async (req, res) => {
  const { motivo } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE pagos_movimientos SET anulado = TRUE, anulado_motivo = $1 WHERE id = $2 RETURNING *',
      [motivo || 'Anulado por administrador', req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Recibo no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al anular recibo' });
  }
});

module.exports = router;
