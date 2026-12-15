const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const db = require('./db');

async function run() {
  try {
    const sqlPath = path.join(__dirname, 'migrations', '002_pagos_cobranza.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    await db.query(sql);
    console.log('1. Esquema SQL 002_pagos_cobranza aplicado.');

    // Seed demo si no existen planes aún
    const existing = await db.query('SELECT COUNT(*)::int AS c FROM planes_pago_venta');
    if (existing.rows[0].c === 0) {
      const devRes = await db.query("SELECT id FROM desarrollos WHERE slug = 'bosques-del-aguila' LIMIT 1");
      const devId = devRes.rows[0]?.id;
      const asesorRes = await db.query("SELECT id FROM usuarios WHERE email = 'asesor@1k6.com' LIMIT 1");
      const asesorId = asesorRes.rows[0]?.id || null;
      const adminRes = await db.query("SELECT id FROM usuarios WHERE email = 'admin@1k6.com' LIMIT 1");
      const adminId = adminRes.rows[0]?.id || null;

      if (devId) {
        // Crear 2 compradores demo
        const c1 = (
          await db.query(
            "INSERT INTO compradores (nombre, telefono, email) VALUES ('Carlos Mendoza', '523315551122', 'carlos@cliente.com') RETURNING id"
          )
        ).rows[0];
        const c2 = (
          await db.query(
            "INSERT INTO compradores (nombre, telefono, email) VALUES ('Laura Navarro', '523318884455', 'laura@cliente.com') RETURNING id"
          )
        ).rows[0];

        const lote1 = (await db.query("SELECT id, superficie_m2, precio_m2 FROM lotes WHERE codigo = 'BA-002' LIMIT 1")).rows[0];
        const lote2 = (await db.query("SELECT id, superficie_m2, precio_m2 FROM lotes WHERE codigo = 'BA-003' LIMIT 1")).rows[0];

        if (lote1 && lote2) {
          // Plan 1: Al corriente (BA-002)
          const p1Total = Number(lote1.superficie_m2) * Number(lote1.precio_m2 || 2400);
          const p1Eng = +(p1Total * 0.2).toFixed(2);
          const p1Saldo = +(p1Total - p1Eng).toFixed(2);
          const plan1 = (
            await db.query(
              `INSERT INTO planes_pago_venta (lote_id, desarrollo_id, cliente_id, asesor_id, precio_lista, precio_final, monto_enganche, saldo_a_financiar, numero_mensualidades, dia_corte_mensual, estatus_financiero)
               VALUES ($1, $2, $3, $4, $5, $5, $6, $7, 24, 15, 'AL_CORRIENTE') RETURNING id`,
              [lote1.id, devId, c1.id, asesorId, p1Total, p1Eng, p1Saldo]
            )
          ).rows[0];

          const a1Eng = (
            await db.query(
              `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, monto_pagado, saldo_parcialidad, estatus, fecha_ultimo_pago)
               VALUES ($1, $2, 0, 'Enganche 20%', CURRENT_DATE - INTERVAL '10 days', $3, $3, 0, 'PAGADO', NOW()) RETURNING id`,
              [plan1.id, devId, p1Eng]
            )
          ).rows[0];

          await db.query(
            `INSERT INTO pagos_movimientos (folio_recibo, plan_pago_id, amortizacion_id, desarrollo_id, cliente_id, monto_abonado, metodo_pago, referencia_bancaria, fecha_pago, registrado_por_id, notas)
             VALUES ('REC-BDA-0001', $1, $2, $3, $4, $5, 'TRANSFERENCIA', 'SPEI-994812', CURRENT_DATE - INTERVAL '10 days', $6, 'Pago de enganche inicial')`,
            [plan1.id, a1Eng.id, devId, c1.id, p1Eng, adminId]
          );

          const mens1 = +(p1Saldo / 24).toFixed(2);
          for (let m = 1; m <= 24; m++) {
            const d = new Date();
            d.setMonth(d.getMonth() + m);
            await db.query(
              `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, saldo_parcialidad, estatus)
               VALUES ($1, $2, $3, $4, $5, $6, $6, 'PENDIENTE')`,
              [plan1.id, devId, m, `Mensualidad ${m}/24`, d.toISOString().slice(0, 10), mens1]
            );
          }
          await db.query("UPDATE lotes SET estado = 'Apartado' WHERE id = $1", [lote1.id]);

          // Plan 2: Atrasado con mensualidad vencida (BA-003)
          const p2Total = Number(lote2.superficie_m2) * Number(lote2.precio_m2 || 2400);
          const p2Eng = +(p2Total * 0.2).toFixed(2);
          const p2Saldo = +(p2Total - p2Eng).toFixed(2);
          const plan2 = (
            await db.query(
              `INSERT INTO planes_pago_venta (lote_id, desarrollo_id, cliente_id, asesor_id, precio_lista, precio_final, monto_enganche, saldo_a_financiar, numero_mensualidades, dia_corte_mensual, estatus_financiero)
               VALUES ($1, $2, $3, $4, $5, $5, $6, $7, 12, 10, 'ATRASADO') RETURNING id`,
              [lote2.id, devId, c2.id, asesorId, p2Total, p2Eng, p2Saldo]
            )
          ).rows[0];

          const a2Eng = (
            await db.query(
              `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, monto_pagado, saldo_parcialidad, estatus, fecha_ultimo_pago)
               VALUES ($1, $2, 0, 'Enganche 20%', CURRENT_DATE - INTERVAL '45 days', $3, $3, 0, 'PAGADO', NOW()) RETURNING id`,
              [plan2.id, devId, p2Eng]
            )
          ).rows[0];

          await db.query(
            `INSERT INTO pagos_movimientos (folio_recibo, plan_pago_id, amortizacion_id, desarrollo_id, cliente_id, monto_abonado, metodo_pago, referencia_bancaria, fecha_pago, registrado_por_id, notas)
             VALUES ('REC-BDA-0002', $1, $2, $3, $4, $5, 'DEPOSITO', 'DEP-102938', CURRENT_DATE - INTERVAL '45 days', $6, 'Enganche')`,
            [plan2.id, a2Eng.id, devId, c2.id, p2Eng, adminId]
          );

          const mens2 = +(p2Saldo / 12).toFixed(2);
          for (let m = 1; m <= 12; m++) {
            const d = new Date();
            if (m === 1) {
              d.setDate(d.getDate() - 15);
            } else {
              d.setMonth(d.getMonth() + (m - 1));
            }
            const est = m === 1 ? 'VENCIDO' : 'PENDIENTE';
            await db.query(
              `INSERT INTO amortizaciones_cobranza (plan_pago_id, desarrollo_id, numero_parcialidad, concepto, fecha_vencimiento, monto_programado, saldo_parcialidad, estatus)
               VALUES ($1, $2, $3, $4, $5, $6, $6, $7)`,
              [plan2.id, devId, m, `Mensualidad ${m}/12`, d.toISOString().slice(0, 10), mens2, est]
            );
          }
          await db.query("UPDATE lotes SET estado = 'Apartado' WHERE id = $1", [lote2.id]);
          console.log('2. Planes de pago demo creados (1 Al Corriente, 1 Atrasado).');
        }
      }
    }
    console.log('Migración de Pagos y Cobranza completada.');
    process.exit(0);
  } catch (err) {
    console.error('Error en migratePagosCobranza:', err);
    process.exit(1);
  }
}

run();
