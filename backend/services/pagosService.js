async function registrarAbonoEnPlan(
  client,
  {
    plan_pago_id,
    amortizacion_id = null,
    monto_abonado,
    metodo_pago = 'TRANSFERENCIA',
    referencia_bancaria = '',
    fecha_pago = null,
    comprobante_url = '',
    registrado_por_id = null,
    notas = '',
  }
) {
  const monto = Number(monto_abonado || 0);
  if (monto <= 0) {
    const err = new Error('El monto debe ser mayor a 0');
    err.status = 400;
    throw err;
  }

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
  const countRes = await client.query('SELECT COUNT(*)::int AS total FROM pagos_movimientos WHERE desarrollo_id = $1', [
    plan.desarrollo_id,
  ]);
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
      metodo_pago,
      referencia_bancaria || '',
      fecha_pago || new Date().toISOString().slice(0, 10),
      comprobante_url || '',
      registrado_por_id || null,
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
}

async function registrarApartadoOnline(client, intencion) {
  if (!intencion.lote_id) return null;

  const loteRes = await client.query('SELECT id, estado, codigo, superficie_m2, precio_m2 FROM lotes WHERE id = $1 FOR UPDATE', [
    intencion.lote_id,
  ]);
  if (loteRes.rows.length === 0) return null;

  const lote = loteRes.rows[0];
  if (lote.estado === 'Disponible') {
    await client.query("UPDATE lotes SET estado = 'Apartado' WHERE id = $1", [lote.id]);
  }
  return lote;
}

module.exports = {
  registrarAbonoEnPlan,
  registrarApartadoOnline,
};
