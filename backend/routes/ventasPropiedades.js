const express = require('express');
const router = express.Router();
const db = require('../db');
const authMiddleware = require('../middleware/auth');

// 1. Listar recibos de apartado de propiedades en venta
router.get('/apartados', async (req, res) => {
  try {
    await db.query(
      "UPDATE apartados_venta_propiedades SET estatus = 'VENCIDO' WHERE estatus = 'VIGENTE' AND fecha_vencimiento_apartado < CURRENT_DATE"
    );
    const { rows } = await db.query(`
      SELECT a.*,
        p.folio_propiedad, p.titulo AS propiedad_titulo, p.precio_venta, p.direccion_completa, p.colonia_municipio_estado,
        u.nombre AS asesor_nombre
      FROM apartados_venta_propiedades a
      JOIN propiedades_individuales p ON p.id = a.propiedad_id
      LEFT JOIN usuarios u ON u.id = a.asesor_id
      ORDER BY a.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener apartados de propiedades' });
  }
});

// 2. Crear recibo de apartado
router.post('/apartados', async (req, res) => {
  const {
    propiedad_id,
    comprador_nombre,
    comprador_telefono,
    comprador_correo,
    monto_apartado,
    fecha_apartado,
    fecha_vencimiento_apartado,
    metodo_pago,
    referencia_bancaria,
    notas,
  } = req.body;

  try {
    const apartado = await db.withTransaction(async (client) => {
      const cntRes = await client.query('SELECT COUNT(*)::int AS total FROM apartados_venta_propiedades');
      const folio = `AP-PROP-${String((cntRes.rows[0]?.total || 0) + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const { rows } = await client.query(
        `INSERT INTO apartados_venta_propiedades (
          folio_apartado, propiedad_id, comprador_nombre, comprador_telefono, comprador_correo,
          monto_apartado, fecha_apartado, fecha_vencimiento_apartado, metodo_pago, referencia_bancaria,
          asesor_id, estatus, notas
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'VIGENTE',$12) RETURNING *`,
        [
          folio,
          propiedad_id,
          comprador_nombre,
          comprador_telefono,
          comprador_correo || null,
          Number(monto_apartado || 0),
          fecha_apartado || new Date().toISOString().slice(0, 10),
          fecha_vencimiento_apartado || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
          metodo_pago || 'TRANSFERENCIA',
          referencia_bancaria || '',
          req.user?.id || null,
          notas || null,
        ]
      );

      await client.query("UPDATE propiedades_individuales SET estatus = 'APARTADA' WHERE id = $1 AND estatus = 'DISPONIBLE'", [
        propiedad_id,
      ]);

      return rows[0];
    });
    res.status(201).json(apartado);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Error al registrar recibo de apartado' });
  }
});

// 3. Cambiar estatus de apartado
router.put('/apartados/:id/estatus', authMiddleware.requireRole('ADMIN', 'GERENTE', 'FINANZAS'), async (req, res) => {
  const { estatus } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE apartados_venta_propiedades SET estatus = $1 WHERE id = $2 RETURNING *',
      [estatus, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Apartado no encontrado' });
    if (estatus === 'CANCELADO' || estatus === 'DEVUELTO') {
      await db.query("UPDATE propiedades_individuales SET estatus = 'DISPONIBLE' WHERE id = $1 AND estatus = 'APARTADA'", [
        rows[0].propiedad_id,
      ]);
    }
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar apartado' });
  }
});

// 4. Listar contratos de compraventa
router.get('/contratos', async (req, res) => {
  try {
    const { rows } = await db.query(`
      SELECT c.*,
        p.folio_propiedad, p.titulo AS propiedad_titulo, p.direccion_completa, p.colonia_municipio_estado,
        p.propietario_nombre, p.superficie_terreno_m2, p.superficie_construccion_m2,
        a.folio_apartado
      FROM contratos_compraventa_propiedades c
      JOIN propiedades_individuales p ON p.id = c.propiedad_id
      LEFT JOIN apartados_venta_propiedades a ON a.id = c.apartado_id
      ORDER BY c.created_at DESC
    `);
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener contratos de compraventa' });
  }
});

// 5. Crear contrato de compraventa
router.post('/contratos', authMiddleware.requireRole('ADMIN', 'GERENTE', 'DOCUMENTACION', 'FINANZAS'), async (req, res) => {
  const {
    propiedad_id,
    apartado_id,
    comprador_nombre,
    comprador_telefono,
    comprador_correo,
    comprador_curp_rfc,
    precio_pactado,
    monto_apartado_abonado,
    monto_enganche,
    forma_pago,
    fecha_firma,
    fecha_escrituracion_estimada,
    notaria_nombre,
    archivo_contrato_url,
    estatus,
    clausulas_especiales,
  } = req.body;

  try {
    const contrato = await db.withTransaction(async (client) => {
      const cntRes = await client.query('SELECT COUNT(*)::int AS total FROM contratos_compraventa_propiedades');
      const folio = `CV-PROP-${String((cntRes.rows[0]?.total || 0) + 1).padStart(4, '0')}-${Date.now().toString().slice(-3)}`;

      const precio = Number(precio_pactado || 0);
      const apart = Number(monto_apartado_abonado || 0);
      const eng = Number(monto_enganche || 0);
      const saldo = Math.max(0, +(precio - apart - eng).toFixed(2));

      const { rows } = await client.query(
        `INSERT INTO contratos_compraventa_propiedades (
          folio_contrato, propiedad_id, apartado_id, comprador_nombre, comprador_telefono, comprador_correo,
          comprador_curp_rfc, precio_pactado, monto_apartado_abonado, monto_enganche, saldo_contra_escritura,
          forma_pago, fecha_firma, fecha_escrituracion_estimada, notaria_nombre, archivo_contrato_url,
          estatus, clausulas_especiales
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
        [
          folio,
          propiedad_id,
          apartado_id || null,
          comprador_nombre,
          comprador_telefono,
          comprador_correo || null,
          comprador_curp_rfc || null,
          precio,
          apart,
          eng,
          saldo,
          forma_pago || 'CREDITO_HIPOTECARIO',
          fecha_firma || new Date().toISOString().slice(0, 10),
          fecha_escrituracion_estimada || null,
          notaria_nombre || null,
          archivo_contrato_url || null,
          estatus || 'FIRMADO',
          clausulas_especiales || null,
        ]
      );

      if (apartado_id) {
        await client.query("UPDATE apartados_venta_propiedades SET estatus = 'CONVERTIDO_A_VENTA' WHERE id = $1", [
          apartado_id,
        ]);
      }

      const nuevoEstadoProp = estatus === 'ESCRITURADO' ? 'VENDIDA' : 'EN_NEGOCIACION';
      await client.query('UPDATE propiedades_individuales SET estatus = $1 WHERE id = $2', [nuevoEstadoProp, propiedad_id]);

      return rows[0];
    });
    res.status(201).json(contrato);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Error al crear contrato de compraventa' });
  }
});

// 6. Actualizar estatus de contrato de compraventa
router.put('/contratos/:id', authMiddleware.requireRole('ADMIN', 'GERENTE', 'DOCUMENTACION', 'FINANZAS'), async (req, res) => {
  const { estatus, notaria_nombre, archivo_contrato_url } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE contratos_compraventa_propiedades SET
        estatus = COALESCE($1, estatus),
        notaria_nombre = COALESCE($2, notaria_nombre),
        archivo_contrato_url = COALESCE($3, archivo_contrato_url)
       WHERE id = $4 RETURNING *`,
      [estatus, notaria_nombre, archivo_contrato_url, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Contrato no encontrado' });
    if (estatus === 'ESCRITURADO') {
      await db.query("UPDATE propiedades_individuales SET estatus = 'VENDIDA' WHERE id = $1", [rows[0].propiedad_id]);
    }
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar contrato de compraventa' });
  }
});

module.exports = router;
