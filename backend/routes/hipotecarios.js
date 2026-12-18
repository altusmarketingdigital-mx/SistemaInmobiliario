const express = require('express');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

function calcularMensualidadFrancesa(monto, tasaAnual, plazoAnos) {
  const P = Number(monto || 0);
  const n = Number(plazoAnos || 20) * 12;
  const i = Number(tasaAnual || 0) / 100 / 12;
  if (P <= 0 || n <= 0) return 0;
  if (i <= 0) return +(P / n).toFixed(2);
  return +((P * i) / (1 - Math.pow(1 + i, -n))).toFixed(2);
}

// ==========================================
// RUTAS PÚBLICAS (SIMULADOR + PRECALIFICACIÓN)
// ==========================================
publicRouter.get('/config', async (req, res) => {
  try {
    const { rows } = await db.query(
      'SELECT tasa_hipotecaria_default FROM brokerage_comisiones_config ORDER BY id ASC LIMIT 1'
    );
    res.json({
      tasa_estimada_anual: Number(rows[0]?.tasa_hipotecaria_default || 10.5),
    });
  } catch (error) {
    res.json({ tasa_estimada_anual: 10.5 });
  }
});

publicRouter.post('/solicitudes', async (req, res) => {
  const {
    propiedad_id,
    desarrollo_id,
    nombre_solicitante,
    telefono_whatsapp,
    correo,
    tipo_credito,
    valor_propiedad,
    enganche_disponible,
    plazo_anos,
    ingreso_mensual_comprobable,
    tasa_estimada_anual,
    codigo_referido,
    inversionista_id,
    inversionista_nombre,
  } = req.body;

  try {
    if (!nombre_solicitante || !telefono_whatsapp || !correo) {
      return res.status(400).json({ error: 'Nombre, teléfono WhatsApp y correo son obligatorios.' });
    }

    const valor = Number(valor_propiedad || 0);
    const enganche = Number(enganche_disponible || 0);
    const montoSolicitado = Math.max(1, +(valor - enganche).toFixed(2));
    const plazo = [5, 10, 15, 20].includes(Number(plazo_anos)) ? Number(plazo_anos) : 20;
    const tasa = Number(tasa_estimada_anual || 10.5);
    const mensualidad = calcularMensualidadFrancesa(montoSolicitado, tasa, plazo);

    let asesorAsignado = null;
    if (codigo_referido && String(codigo_referido).trim()) {
      const aRes = await db.query(
        'SELECT id, nombre, whatsapp_numero FROM usuarios WHERE UPPER(codigo_referido) = UPPER($1) AND activo = TRUE LIMIT 1',
        [String(codigo_referido).trim()]
      );
      asesorAsignado = aRes.rows[0] || null;
    }

    const cntRes = await db.query('SELECT COUNT(*)::int AS total FROM solicitudes_credito_hipotecario');
    const folio = `HIP-${String((cntRes.rows[0]?.total || 0) + 1).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

    const { rows } = await db.query(
      `INSERT INTO solicitudes_credito_hipotecario (
        folio_credito, propiedad_id, desarrollo_id, nombre_solicitante, telefono_whatsapp, correo,
        tipo_credito, valor_propiedad, enganche_disponible, monto_solicitado, plazo_anos,
        ingreso_mensual_comprobable, tasa_estimada_anual, mensualidad_estimada, estatus_tramite,
        asesor_asignado_id, inversionista_id, inversionista_nombre
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'NUEVA_SOLICITUD',$15,$16,$17)
      RETURNING *`,
      [
        folio,
        propiedad_id || null,
        desarrollo_id || null,
        nombre_solicitante.trim(),
        telefono_whatsapp.trim(),
        correo.trim(),
        tipo_credito || 'BANCARIO',
        valor,
        enganche,
        montoSolicitado,
        plazo,
        Number(ingreso_mensual_comprobable || 0),
        tasa,
        mensualidad,
        asesorAsignado?.id || null,
        inversionista_id ? Number(inversionista_id) : null,
        inversionista_nombre || null,
      ]
    );

    res.status(201).json({
      solicitud: rows[0],
      asesor: asesorAsignado,
    });
  } catch (error) {
    console.error('Error al crear solicitud hipotecaria:', error);
    res.status(500).json({ error: 'Error al registrar solicitud de crédito hipotecario' });
  }
});

// ==========================================
// RUTAS ADMINISTRATIVAS (CRM HIPOTECARIO)
// ==========================================
adminRouter.get('/', async (req, res) => {
  try {
    const role = (req.user?.rol || '').toUpperCase();
    const userId = req.user?.id;
    const params = [];
    let where = '';
    if (role === 'ASESOR') {
      params.push(userId);
      where = 'WHERE s.asesor_asignado_id = $1';
    }

    const { rows } = await db.query(
      `SELECT s.*,
        p.titulo AS propiedad_titulo, p.folio_propiedad,
        d.nombre AS desarrollo_nombre,
        u.nombre AS asesor_nombre,
        inv.nombre AS inversionista_registrado_nombre,
        inv.telefono AS inversionista_telefono
       FROM solicitudes_credito_hipotecario s
       LEFT JOIN propiedades_individuales p ON p.id = s.propiedad_id
       LEFT JOIN desarrollos d ON d.id = s.desarrollo_id
       LEFT JOIN usuarios u ON u.id = s.asesor_asignado_id
       LEFT JOIN inversionistas inv ON inv.id = s.inversionista_id
       ${where}
       ORDER BY s.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener solicitudes hipotecarias' });
  }
});

adminRouter.put('/:id', async (req, res) => {
  const { estatus_tramite, notas_broker, asesor_asignado_id, documentos_expediente, inversionista_id, inversionista_nombre, tipo_credito } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE solicitudes_credito_hipotecario SET
        estatus_tramite = COALESCE($1, estatus_tramite),
        notas_broker = COALESCE($2, notas_broker),
        asesor_asignado_id = COALESCE($3, asesor_asignado_id),
        documentos_expediente = COALESCE($4, documentos_expediente),
        inversionista_id = CASE WHEN $5::text = 'CLEAR' THEN NULL ELSE COALESCE($6, inversionista_id) END,
        inversionista_nombre = COALESCE($7, inversionista_nombre),
        tipo_credito = COALESCE($8, tipo_credito)
       WHERE id = $9 RETURNING *`,
      [
        estatus_tramite,
        notas_broker,
        asesor_asignado_id,
        documentos_expediente ? JSON.stringify(documentos_expediente) : null,
        inversionista_id === '' ? 'CLEAR' : 'KEEP',
        inversionista_id && inversionista_id !== '' ? Number(inversionista_id) : null,
        inversionista_nombre,
        tipo_credito,
        req.params.id,
      ]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Solicitud no encontrada' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar solicitud hipotecaria' });
  }
});

adminRouter.put('/config/tasa', authMiddleware.requireRole('ADMIN'), async (req, res) => {
  const { tasa_estimada_anual } = req.body;
  try {
    const tasa = Number(tasa_estimada_anual || 10.5);
    await db.query('UPDATE brokerage_comisiones_config SET tasa_hipotecaria_default = $1, updated_at = NOW()', [tasa]);
    res.json({ tasa_estimada_anual: tasa });
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar tasa hipotecaria' });
  }
});

module.exports = { publicRouter, adminRouter, calcularMensualidadFrancesa };
