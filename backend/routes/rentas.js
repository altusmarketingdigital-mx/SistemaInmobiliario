const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// 1. Listar contratos de arrendamiento
router.get('/contratos', async (req, res) => {
  try {
    await db.query(
      "UPDATE recibos_renta SET estatus = 'VENCIDO' WHERE estatus = 'PENDIENTE' AND fecha_vencimiento < CURRENT_DATE"
    );
    const { rows } = await db.query(`
      SELECT cr.*,
        p.folio_propiedad, p.titulo AS propiedad_titulo, p.direccion_completa, p.colonia_municipio_estado,
        p.propietario_nombre,
        (cr.fecha_fin - CURRENT_DATE)::int AS dias_para_vencer,
        (SELECT COUNT(*)::int FROM recibos_renta rr WHERE rr.contrato_renta_id = cr.id AND rr.estatus IN ('PENDIENTE', 'VENCIDO')) AS recibos_pendientes
      FROM contratos_renta cr
      JOIN propiedades_individuales p ON p.id = cr.propiedad_id
      ORDER BY cr.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener contratos de renta' });
  }
});

// 2. Crear contrato de renta (+ primer recibo automático)
router.post('/contratos', authMiddleware.requireRole('ADMIN', 'GERENTE', 'DOCUMENTACION', 'ASESOR'), async (req, res) => {
  const {
    propiedad_id,
    arrendatario_nombre,
    arrendatario_telefono,
    arrendatario_correo,
    fiador_aval_nombre,
    renta_mensual,
    cuota_mantenimiento,
    deposito_garantia,
    dia_pago_mensual,
    fecha_inicio,
    fecha_fin,
    incremento_anual_pct,
    archivo_contrato_url,
    notas,
  } = req.body;

  try {
    const contrato = await db.withTransaction(async (client) => {
      const cntRes = await client.query('SELECT COUNT(*)::int AS total FROM contratos_renta');
      const folio = `RENT-${String((cntRes.rows[0]?.total || 0) + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

      const renta = Number(renta_mensual || 0);
      const mant = Number(cuota_mantenimiento || 0);
      const inicio = fecha_inicio || new Date().toISOString().slice(0, 10);
      const fin = fecha_fin || new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);

      const { rows } = await client.query(
        `INSERT INTO contratos_renta (
          folio_contrato, propiedad_id, arrendatario_nombre, arrendatario_telefono, arrendatario_correo,
          fiador_aval_nombre, renta_mensual, cuota_mantenimiento, deposito_garantia, dia_pago_mensual,
          fecha_inicio, fecha_fin, incremento_anual_pct, archivo_contrato_url, estatus, notas
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'VIGENTE',$15) RETURNING *`,
        [
          folio,
          propiedad_id,
          arrendatario_nombre,
          arrendatario_telefono,
          arrendatario_correo || null,
          fiador_aval_nombre || null,
          renta,
          mant,
          Number(deposito_garantia || renta),
          Number(dia_pago_mensual || 5),
          inicio,
          fin,
          Number(incremento_anual_pct || 5),
          archivo_contrato_url || null,
          notas || null,
        ]
      );
      const cr = rows[0];

      // Generar primer recibo mensual automáticamente
      const rCnt = await client.query('SELECT COUNT(*)::int AS total FROM recibos_renta');
      const folioRec = `REC-RENT-${String((rCnt.rows[0]?.total || 0) + 1).padStart(4, '0')}-${Date.now().toString().slice(-2)}`;
      const mesLabel = new Date(inicio).toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
      await client.query(
        `INSERT INTO recibos_renta (
          folio_recibo, contrato_renta_id, propiedad_id, periodo_mes, fecha_vencimiento,
          monto_renta, monto_mantenimiento, recargos_mora, monto_total, estatus
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,0,$8,'PENDIENTE')`,
        [folioRec, cr.id, propiedad_id, mesLabel, inicio, renta, mant, +(renta + mant).toFixed(2)]
      );

      await client.query("UPDATE propiedades_individuales SET estatus = 'RENTADA' WHERE id = $1", [propiedad_id]);

      return cr;
    });

    res.status(201).json(contrato);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Error al crear contrato de renta' });
  }
});

// 3. Listar recibos de renta
router.get('/recibos', async (req, res) => {
  try {
    await db.query(
      "UPDATE recibos_renta SET estatus = 'VENCIDO' WHERE estatus = 'PENDIENTE' AND fecha_vencimiento < CURRENT_DATE"
    );
    const { rows } = await db.query(`
      SELECT rr.*,
        cr.folio_contrato, cr.arrendatario_nombre, cr.arrendatario_telefono, cr.arrendatario_correo,
        p.folio_propiedad, p.titulo AS propiedad_titulo, p.direccion_completa
      FROM recibos_renta rr
      JOIN contratos_renta cr ON cr.id = rr.contrato_renta_id
      JOIN propiedades_individuales p ON p.id = rr.propiedad_id
      ORDER BY rr.fecha_vencimiento DESC, rr.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener recibos de renta' });
  }
});

// 4. Generar nuevo recibo mensual de renta
router.post('/recibos', authMiddleware.requireRole('ADMIN', 'FINANZAS', 'GERENTE'), async (req, res) => {
  const { contrato_renta_id, periodo_mes, fecha_vencimiento, recargos_mora, notas } = req.body;
  try {
    const crRes = await db.query('SELECT * FROM contratos_renta WHERE id = $1', [contrato_renta_id]);
    if (crRes.rows.length === 0) return res.status(404).json({ error: 'Contrato de renta no encontrado' });
    const cr = crRes.rows[0];

    const rCnt = await db.query('SELECT COUNT(*)::int AS total FROM recibos_renta');
    const folioRec = `REC-RENT-${String((rCnt.rows[0]?.total || 0) + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

    const renta = Number(cr.renta_mensual || 0);
    const mant = Number(cr.cuota_mantenimiento || 0);
    const mora = Number(recargos_mora || 0);
    const total = +(renta + mant + mora).toFixed(2);

    const { rows } = await db.query(
      `INSERT INTO recibos_renta (
        folio_recibo, contrato_renta_id, propiedad_id, periodo_mes, fecha_vencimiento,
        monto_renta, monto_mantenimiento, recargos_mora, monto_total, estatus, notas
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PENDIENTE',$10) RETURNING *`,
      [
        folioRec,
        cr.id,
        cr.propiedad_id,
        periodo_mes || new Date().toLocaleDateString('es-MX', { month: 'long', year: 'numeric' }),
        fecha_vencimiento || new Date().toISOString().slice(0, 10),
        renta,
        mant,
        mora,
        total,
        notas || null,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al generar recibo de renta' });
  }
});

// 5. Registrar pago de recibo de renta
router.put('/recibos/:id/pagar', authMiddleware.requireRole('ADMIN', 'FINANZAS', 'GERENTE'), async (req, res) => {
  const { fecha_pago, metodo_pago, referencia_bancaria, recargos_mora, comprobante_url, notas } = req.body;
  try {
    const existing = await db.query('SELECT * FROM recibos_renta WHERE id = $1', [req.params.id]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Recibo no encontrado' });
    const rec = existing.rows[0];
    const mora = recargos_mora !== undefined ? Number(recargos_mora) : Number(rec.recargos_mora || 0);
    const total = +(Number(rec.monto_renta) + Number(rec.monto_mantenimiento) + mora).toFixed(2);

    const { rows } = await db.query(
      `UPDATE recibos_renta SET
        estatus = 'PAGADO',
        fecha_pago = COALESCE($1, CURRENT_DATE),
        metodo_pago = COALESCE($2, 'TRANSFERENCIA'),
        referencia_bancaria = COALESCE($3, ''),
        recargos_mora = $4,
        monto_total = $5,
        comprobante_url = COALESCE($6, comprobante_url),
        notas = COALESCE($7, notas)
       WHERE id = $8 RETURNING *`,
      [
        fecha_pago || new Date().toISOString().slice(0, 10),
        metodo_pago || 'TRANSFERENCIA',
        referencia_bancaria || '',
        mora,
        total,
        comprobante_url || null,
        notas || null,
        req.params.id,
      ]
    );
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar pago de renta' });
  }
});

module.exports = router;
