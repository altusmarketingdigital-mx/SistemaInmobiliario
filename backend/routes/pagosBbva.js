const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../db');
const { registrarAbonoEnPlan, registrarApartadoOnline } = require('../services/pagosService');

function getOpenpayConfig() {
  const merchantId = (process.env.OPENPAY_MERCHANT_ID || '').trim();
  const publicKey = (process.env.OPENPAY_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.OPENPAY_PRIVATE_KEY || '').trim();
  const isSandbox = String(process.env.OPENPAY_IS_SANDBOX || 'true').toLowerCase() !== 'false';
  const configured = Boolean(merchantId && publicKey && privateKey);
  const apiBase = isSandbox
    ? `https://sandbox-api.openpay.mx/v1/${merchantId}`
    : `https://api.openpay.mx/v1/${merchantId}`;

  return {
    merchantId,
    publicKey,
    privateKey,
    isSandbox,
    configured,
    apiBase,
  };
}

async function callOpenpay(path, payload) {
  const cfg = getOpenpayConfig();
  const authHeader = 'Basic ' + Buffer.from(`${cfg.privateKey}:`).toString('base64');
  const res = await fetch(`${cfg.apiBase}${path}`, {
    method: 'POST',
    headers: {
      Authorization: authHeader,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.description || 'Error al comunicarse con Openpay / BBVA');
    err.status = res.status;
    err.details = data;
    throw err;
  }
  return data;
}

async function liquidarIntencion(client, intencion, payloadExtra = {}) {
  if (intencion.estatus === 'COMPLETADO' && intencion.movimiento_id) {
    return intencion;
  }

  let movimiento = null;
  if (intencion.plan_pago_id) {
    movimiento = await registrarAbonoEnPlan(client, {
      plan_pago_id: intencion.plan_pago_id,
      amortizacion_id: intencion.amortizacion_id || null,
      monto_abonado: intencion.monto,
      metodo_pago: intencion.metodo === 'SPEI' ? 'TRANSFERENCIA' : 'TARJETA',
      referencia_bancaria: intencion.openpay_charge_id || intencion.referencia_spei || intencion.order_id,
      fecha_pago: new Date().toISOString().slice(0, 10),
      notas: `Pago en línea BBVA/Openpay (${intencion.metodo})${intencion.modo_sandbox ? ' [SANDBOX]' : ''}`,
    });
  } else if (intencion.tipo_operacion === 'APARTADO' && intencion.lote_id) {
    await registrarApartadoOnline(client, intencion);
  }

  const { rows } = await client.query(
    `UPDATE pagos_online_intenciones
     SET estatus = 'COMPLETADO',
         movimiento_id = COALESCE($1, movimiento_id),
         payload_respuesta = COALESCE(payload_respuesta, '{}'::jsonb) || $2::jsonb,
         updated_at = NOW()
     WHERE id = $3
     RETURNING *`,
    [movimiento?.id || null, JSON.stringify(payloadExtra || {}), intencion.id]
  );

  return { intencion: rows[0], movimiento };
}

// 1. Configuración pública para el frontend (nunca expone privateKey)
router.get('/config', (req, res) => {
  const cfg = getOpenpayConfig();
  res.json({
    provider: 'OPENPAY_BBVA',
    merchantId: cfg.merchantId || null,
    publicKey: cfg.publicKey || null,
    isSandbox: cfg.isSandbox,
    configured: cfg.configured,
    simulationEnabled: cfg.isSandbox,
  });
});

// 2. Cargo con Tarjeta (Openpay.js token + 3D Secure o simulación Sandbox)
router.post('/cargo-tarjeta', async (req, res) => {
  const {
    desarrollo_id,
    lote_id,
    plan_pago_id,
    amortizacion_id,
    cliente_id,
    cliente_nombre,
    cliente_email,
    cliente_telefono,
    monto,
    tipo_operacion = 'ABONO',
    source_id,
    device_session_id,
    redirect_url,
    card_last4,
  } = req.body;

  try {
    const amount = Number(monto || 0);
    if (!desarrollo_id || amount <= 0) {
      return res.status(400).json({ error: 'desarrollo_id y monto > 0 son obligatorios.' });
    }

    const cfg = getOpenpayConfig();
    const orderId = `BBVA-CARD-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    let openpayResponse = null;
    let chargeStatus = 'COMPLETADO';
    let url3ds = null;
    let openpayChargeId = `tr_sim_${crypto.randomBytes(6).toString('hex')}`;

    if (cfg.configured) {
      if (!source_id) {
        return res.status(400).json({ error: 'Se requiere token de tarjeta (source_id) de Openpay.js.' });
      }
      openpayResponse = await callOpenpay('/charges', {
        source_id,
        method: 'card',
        amount: +amount.toFixed(2),
        currency: 'MXN',
        description: `${tipo_operacion} Invertickets SAPI (${orderId})`,
        order_id: orderId,
        device_session_id: device_session_id || undefined,
        use_3d_secure: true,
        redirect_url: redirect_url || `${req.headers.origin || 'https://sistema-inmobiliario-six.vercel.app'}/#/app/pagos-cobranza`,
        customer: {
          name: cliente_nombre || 'Cliente Invertickets',
          email: cliente_email || 'pagos@invertickets.com',
          phone_number: cliente_telefono || '3312345678',
        },
      });
      openpayChargeId = openpayResponse.id;
      url3ds = openpayResponse.payment_method?.url || null;
      chargeStatus = openpayResponse.status === 'completed' ? 'COMPLETADO' : 'EN_PROCESO';
    } else {
      openpayResponse = {
        id: openpayChargeId,
        status: 'completed',
        authorization: String(Math.floor(100000 + Math.random() * 900000)),
        card_last4: card_last4 || '4242',
        simulated: true,
      };
    }

    const result = await db.withTransaction(async (client) => {
      const { rows: intRows } = await client.query(
        `INSERT INTO pagos_online_intenciones (
          order_id, provider, metodo, tipo_operacion, desarrollo_id, lote_id, plan_pago_id, amortizacion_id,
          cliente_id, cliente_nombre, cliente_email, cliente_telefono, monto, estatus, openpay_charge_id,
          url_3ds, modo_sandbox, payload_respuesta
        ) VALUES ($1,'OPENPAY_BBVA','TARJETA',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING *`,
        [
          orderId,
          tipo_operacion,
          desarrollo_id,
          lote_id || null,
          plan_pago_id || null,
          amortizacion_id || null,
          cliente_id || null,
          cliente_nombre || 'Cliente',
          cliente_email || '',
          cliente_telefono || '',
          amount,
          chargeStatus === 'COMPLETADO' ? 'PENDIENTE' : chargeStatus,
          openpayChargeId,
          url3ds,
          cfg.isSandbox,
          JSON.stringify(openpayResponse || {}),
        ]
      );

      let intencion = intRows[0];
      let movimiento = null;

      if (chargeStatus === 'COMPLETADO') {
        const settled = await liquidarIntencion(client, intencion, openpayResponse);
        intencion = settled.intencion;
        movimiento = settled.movimiento;
      }

      return { intencion, movimiento };
    });

    res.status(201).json({
      ...result,
      requires_3ds: Boolean(url3ds),
      url_3ds: url3ds,
    });
  } catch (error) {
    console.error('Error en cargo-tarjeta BBVA:', error);
    res.status(error.status || 500).json({ error: error.message || 'Error al procesar cargo con tarjeta' });
  }
});

// 3. Generar Referencia / CLABE SPEI BBVA
router.post('/referencia-spei', async (req, res) => {
  const {
    desarrollo_id,
    lote_id,
    plan_pago_id,
    amortizacion_id,
    cliente_id,
    cliente_nombre,
    cliente_email,
    cliente_telefono,
    monto,
    tipo_operacion = 'ABONO',
  } = req.body;

  try {
    const amount = Number(monto || 0);
    if (!desarrollo_id || amount <= 0) {
      return res.status(400).json({ error: 'desarrollo_id y monto > 0 son obligatorios.' });
    }

    const cfg = getOpenpayConfig();
    const orderId = `BBVA-SPEI-${Date.now()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    let openpayChargeId = `tr_spei_${crypto.randomBytes(6).toString('hex')}`;
    let clabeSpei = `01218000${String(Math.floor(1000000000 + Math.random() * 8999999999))}`.slice(0, 18);
    let referenciaSpei = `INV${String(Math.floor(1000000 + Math.random() * 8999999))}`;
    let openpayResponse = { id: openpayChargeId, clabe: clabeSpei, name: referenciaSpei, simulated: true };

    if (cfg.configured) {
      openpayResponse = await callOpenpay('/charges', {
        method: 'bank_account',
        amount: +amount.toFixed(2),
        description: `${tipo_operacion} Invertickets SAPI (${orderId})`,
        order_id: orderId,
        customer: {
          name: cliente_nombre || 'Cliente Invertickets',
          email: cliente_email || 'pagos@invertickets.com',
          phone_number: cliente_telefono || '3312345678',
        },
      });
      openpayChargeId = openpayResponse.id;
      clabeSpei = openpayResponse.payment_method?.clabe || clabeSpei;
      referenciaSpei = openpayResponse.payment_method?.name || orderId;
    }

    const { rows } = await db.query(
      `INSERT INTO pagos_online_intenciones (
        order_id, provider, metodo, tipo_operacion, desarrollo_id, lote_id, plan_pago_id, amortizacion_id,
        cliente_id, cliente_nombre, cliente_email, cliente_telefono, monto, estatus, openpay_charge_id,
        clabe_spei, referencia_spei, modo_sandbox, payload_respuesta
      ) VALUES ($1,'OPENPAY_BBVA','SPEI',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'PENDIENTE',$12,$13,$14,$15,$16)
      RETURNING *`,
      [
        orderId,
        tipo_operacion,
        desarrollo_id,
        lote_id || null,
        plan_pago_id || null,
        amortizacion_id || null,
        cliente_id || null,
        cliente_nombre || 'Cliente',
        cliente_email || '',
        cliente_telefono || '',
        amount,
        openpayChargeId,
        clabeSpei,
        referenciaSpei,
        cfg.isSandbox,
        JSON.stringify(openpayResponse),
      ]
    );

    res.status(201).json({
      intencion: rows[0],
      banco_destino: 'BBVA México (Openpay)',
      clabe_spei: clabeSpei,
      referencia_spei: referenciaSpei,
      monto: amount,
    });
  } catch (error) {
    console.error('Error en referencia-spei BBVA:', error);
    res.status(error.status || 500).json({ error: error.message || 'Error al generar referencia SPEI BBVA' });
  }
});

// 4. Consultar estado de una orden
router.get('/estado/:orderId', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM pagos_online_intenciones WHERE order_id = $1', [req.params.orderId]);
    if (rows.length === 0) return res.status(404).json({ error: 'Orden no encontrada' });
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al consultar orden' });
  }
});

// 5. Webhook oficial de Openpay by BBVA (idempotente)
router.post('/webhook', async (req, res) => {
  try {
    const event = req.body || {};

    // Verificación inicial de Webhook por Openpay
    if (event.type === 'verification' && event.verification_code) {
      console.log('Openpay Webhook verification_code:', event.verification_code);
      return res.json({ status: 'ok', verification_code: event.verification_code });
    }

    const tx = event.transaction || {};
    const orderId = tx.order_id;
    const chargeId = tx.id;

    if (!orderId && !chargeId) {
      return res.status(200).json({ received: true, ignored: true });
    }

    if (event.type === 'charge.succeeded' || tx.status === 'completed') {
      await db.withTransaction(async (client) => {
        const { rows } = await client.query(
          `SELECT * FROM pagos_online_intenciones
           WHERE order_id = $1 OR openpay_charge_id = $2
           FOR UPDATE`,
          [orderId || '', chargeId || '']
        );
        if (rows.length === 0) return;
        await liquidarIntencion(client, rows[0], { webhook_event: event.type, tx_id: chargeId });
      });
    } else if (event.type === 'charge.failed' || event.type === 'charge.cancelled') {
      await db.query(
        `UPDATE pagos_online_intenciones
         SET estatus = 'FALLIDO', payload_respuesta = COALESCE(payload_respuesta, '{}'::jsonb) || $1::jsonb, updated_at = NOW()
         WHERE (order_id = $2 OR openpay_charge_id = $3) AND estatus != 'COMPLETADO'`,
        [JSON.stringify({ webhook_event: event.type, error: tx.error_message || null }), orderId || '', chargeId || '']
      );
    }

    res.status(200).json({ received: true });
  } catch (error) {
    console.error('Error en webhook BBVA:', error);
    res.status(500).json({ error: 'Error procesando webhook' });
  }
});

// 6. Simulador de confirmación SPEI / 3DS (solo disponible en modo Sandbox)
router.post('/simular-confirmacion', async (req, res) => {
  const cfg = getOpenpayConfig();
  if (!cfg.isSandbox) {
    return res.status(403).json({ error: 'La simulación solo está permitida en modo Sandbox.' });
  }

  const { order_id } = req.body;
  if (!order_id) return res.status(400).json({ error: 'order_id es obligatorio.' });

  try {
    const result = await db.withTransaction(async (client) => {
      const { rows } = await client.query('SELECT * FROM pagos_online_intenciones WHERE order_id = $1 FOR UPDATE', [
        order_id,
      ]);
      if (rows.length === 0) {
        const err = new Error('Intención de pago no encontrada');
        err.status = 404;
        throw err;
      }
      return liquidarIntencion(client, rows[0], { simulated_confirmation: true, confirmed_at: new Date().toISOString() });
    });

    res.json(result);
  } catch (error) {
    console.error('Error en simular-confirmacion:', error);
    res.status(error.status || 500).json({ error: error.message || 'Error al simular confirmación' });
  }
});

module.exports = router;
