const express = require('express');
const db = require('../db');
const authMiddleware = require('../middleware/auth');

const publicRouter = express.Router();
const adminRouter = express.Router();

// ==========================================
// RUTAS PÚBLICAS (CATÁLOGO VENTA Y RENTA)
// ==========================================
publicRouter.get('/', async (req, res) => {
  const { tipo_inmueble, tipo_operacion, precio_max, recamaras, q } = req.query;
  try {
    const params = [];
    let where = "WHERE p.estatus IN ('DISPONIBLE', 'EN_NEGOCIACION', 'APARTADA')";

    if (tipo_inmueble && tipo_inmueble !== 'TODOS') {
      params.push(tipo_inmueble);
      where += ` AND p.tipo_inmueble = $${params.length}`;
    }
    if (tipo_operacion && tipo_operacion !== 'TODOS') {
      params.push(tipo_operacion);
      where += ` AND (p.tipo_operacion = $${params.length} OR p.tipo_operacion = 'VENTA_Y_RENTA')`;
    }
    if (precio_max && Number(precio_max) > 0) {
      params.push(Number(precio_max));
      where += ` AND (COALESCE(p.precio_venta, 0) <= $${params.length} OR COALESCE(p.precio_renta_mensual, 0) <= $${params.length})`;
    }
    if (recamaras && Number(recamaras) > 0) {
      params.push(Number(recamaras));
      where += ` AND p.recamaras >= $${params.length}`;
    }
    if (q && q.trim()) {
      params.push(`%${q.trim()}%`);
      where += ` AND (p.titulo ILIKE $${params.length} OR p.colonia_municipio_estado ILIKE $${params.length} OR p.folio_propiedad ILIKE $${params.length})`;
    }

    // NUNCA expone propietario_nombre, propietario_telefono ni propietario_correo en rutas públicas
    const query = `
      SELECT
        p.id, p.folio_propiedad, p.titulo, p.tipo_inmueble, p.tipo_operacion, p.estatus,
        p.precio_venta, p.precio_renta_mensual, p.cuota_mantenimiento,
        p.superficie_terreno_m2, p.superficie_construccion_m2, p.recamaras, p.banos, p.estacionamientos,
        p.direccion_completa, p.colonia_municipio_estado, p.coordenadas_lat_lng,
        p.descripcion_comercial, p.galeria_fotos_urls, p.galeria_videos_urls, p.acepta_credito_hipotecario, p.created_at,
        u.nombre AS asesor_nombre, u.whatsapp_numero AS asesor_whatsapp, u.codigo_referido AS asesor_codigo_referido,
        c.tipo_exclusividad
      FROM propiedades_individuales p
      LEFT JOIN usuarios u ON u.id = p.asesor_captador_id
      LEFT JOIN LATERAL (
        SELECT tipo_exclusividad
        FROM contratos_intermediacion ci
        WHERE ci.propiedad_id = p.id AND ci.estatus_contrato IN ('VIGENTE', 'POR_VENCER')
        ORDER BY ci.created_at DESC LIMIT 1
      ) c ON TRUE
      ${where}
      ORDER BY p.created_at DESC
    `;

    const { rows } = await db.query(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error al listar propiedades públicas:', error);
    res.status(500).json({ error: 'Error al obtener propiedades' });
  }
});

// ==========================================
// RUTAS ADMINISTRATIVAS / ASESORES
// ==========================================

// 1. Listar propiedades con contrato vigente y alerta de vencimiento (15 días)
adminRouter.get('/', async (req, res) => {
  try {
    const role = (req.user?.rol || '').toUpperCase();
    const userId = req.user?.id;

    const { rows } = await db.query(`
      SELECT p.*,
        u.nombre AS captador_nombre,
        c.id AS contrato_id,
        c.tipo_exclusividad,
        c.porcentaje_comision_venta,
        c.meses_comision_renta,
        c.fecha_inicio_vigencia,
        c.fecha_fin_vigencia,
        c.estatus_contrato,
        c.archivo_contrato_firmado_url,
        (c.fecha_fin_vigencia - CURRENT_DATE)::int AS dias_para_vencer
      FROM propiedades_individuales p
      LEFT JOIN usuarios u ON u.id = p.asesor_captador_id
      LEFT JOIN LATERAL (
        SELECT * FROM contratos_intermediacion ci
        WHERE ci.propiedad_id = p.id
        ORDER BY ci.created_at DESC LIMIT 1
      ) c ON TRUE
      ORDER BY p.created_at DESC
    `);

    const sanitized = rows.map((row) => {
      if (role === 'ASESOR' && row.asesor_captador_id !== userId) {
        return {
          ...row,
          propietario_nombre: 'Confidencial (Otro captador)',
          propietario_telefono: 'Confidencial',
          propietario_correo: null,
          contacto_restringido: true,
        };
      }
      return { ...row, contacto_restringido: false };
    });

    res.json(sanitized);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener propiedades' });
  }
});

// 2. Crear propiedad individual (+ contrato inicial opcional)
adminRouter.post('/', async (req, res) => {
  const {
    titulo,
    tipo_inmueble,
    tipo_operacion,
    estatus,
    precio_venta,
    precio_renta_mensual,
    cuota_mantenimiento,
    superficie_terreno_m2,
    superficie_construccion_m2,
    recamaras,
    banos,
    estacionamientos,
    direccion_completa,
    colonia_municipio_estado,
    coordenadas_lat_lng,
    descripcion_comercial,
    galeria_fotos_urls,
    propietario_nombre,
    propietario_telefono,
    propietario_correo,
    asesor_captador_id,
    acepta_credito_hipotecario,
    contrato,
  } = req.body;

  try {
    const result = await db.withTransaction(async (client) => {
      const prefix = tipo_operacion === 'RENTA' ? 'PROP-R' : tipo_operacion === 'VENTA_Y_RENTA' ? 'PROP-VR' : 'PROP-V';
      const cntRes = await client.query('SELECT COUNT(*)::int AS total FROM propiedades_individuales');
      const nextNum = (cntRes.rows[0]?.total || 0) + 1;
      const folio = `${prefix}-${String(nextNum).padStart(3, '0')}-${Date.now().toString().slice(-3)}`;

      const fotos = Array.isArray(galeria_fotos_urls)
        ? galeria_fotos_urls
        : typeof galeria_fotos_urls === 'string' && galeria_fotos_urls.trim()
        ? galeria_fotos_urls
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [];

      const { rows } = await client.query(
        `INSERT INTO propiedades_individuales (
          folio_propiedad, titulo, tipo_inmueble, tipo_operacion, estatus,
          precio_venta, precio_renta_mensual, cuota_mantenimiento,
          superficie_terreno_m2, superficie_construccion_m2, recamaras, banos, estacionamientos,
          direccion_completa, colonia_municipio_estado, coordenadas_lat_lng,
          descripcion_comercial, galeria_fotos_urls,
          propietario_nombre, propietario_telefono, propietario_correo,
          asesor_captador_id, acepta_credito_hipotecario
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
        RETURNING *`,
        [
          folio,
          titulo,
          tipo_inmueble || 'CASA',
          tipo_operacion || 'VENTA',
          estatus || 'DISPONIBLE',
          precio_venta ? Number(precio_venta) : null,
          precio_renta_mensual ? Number(precio_renta_mensual) : null,
          Number(cuota_mantenimiento || 0),
          Number(superficie_terreno_m2 || 0),
          Number(superficie_construccion_m2 || 0),
          Number(recamaras || 0),
          Number(banos || 0),
          Number(estacionamientos || 0),
          direccion_completa || '',
          colonia_municipio_estado || '',
          coordenadas_lat_lng || null,
          descripcion_comercial || '',
          JSON.stringify(fotos),
          propietario_nombre || 'Propietario',
          propietario_telefono || '',
          propietario_correo || null,
          asesor_captador_id || req.user.id,
          acepta_credito_hipotecario !== false,
        ]
      );

      const propiedad = rows[0];

      if (contrato && contrato.tipo_exclusividad) {
        const inicio = contrato.fecha_inicio_vigencia || new Date().toISOString().slice(0, 10);
        const finDate = new Date();
        finDate.setDate(finDate.getDate() + 180);
        const fin = contrato.fecha_fin_vigencia || finDate.toISOString().slice(0, 10);

        await client.query(
          `INSERT INTO contratos_intermediacion (
            propiedad_id, tipo_exclusividad, porcentaje_comision_venta, meses_comision_renta,
            fecha_inicio_vigencia, fecha_fin_vigencia, renovacion_automatica,
            archivo_contrato_firmado_url, estatus_contrato, condiciones_especiales
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
          [
            propiedad.id,
            contrato.tipo_exclusividad,
            Number(contrato.porcentaje_comision_venta || 5),
            Number(contrato.meses_comision_renta || 1),
            inicio,
            fin,
            Boolean(contrato.renovacion_automatica),
            contrato.archivo_contrato_firmado_url || null,
            contrato.estatus_contrato || 'VIGENTE',
            contrato.condiciones_especiales || null,
          ]
        );
      }

      return propiedad;
    });

    res.status(201).json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Error al crear propiedad' });
  }
});

// 3. Actualizar propiedad
adminRouter.put('/:id', async (req, res) => {
  const { id } = req.params;
  const role = (req.user?.rol || '').toUpperCase();
  try {
    const existing = await db.query('SELECT asesor_captador_id FROM propiedades_individuales WHERE id = $1', [id]);
    if (existing.rows.length === 0) return res.status(404).json({ error: 'Propiedad no encontrada' });
    if (role === 'ASESOR' && existing.rows[0].asesor_captador_id !== req.user.id) {
      return res.status(403).json({ error: 'No tienes permiso para editar propiedades de otro asesor.' });
    }

    const {
      titulo,
      estatus,
      precio_venta,
      precio_renta_mensual,
      cuota_mantenimiento,
      descripcion_comercial,
      acepta_credito_hipotecario,
    } = req.body;

    const { rows } = await db.query(
      `UPDATE propiedades_individuales SET
        titulo = COALESCE($1, titulo),
        estatus = COALESCE($2, estatus),
        precio_venta = COALESCE($3, precio_venta),
        precio_renta_mensual = COALESCE($4, precio_renta_mensual),
        cuota_mantenimiento = COALESCE($5, cuota_mantenimiento),
        descripcion_comercial = COALESCE($6, descripcion_comercial),
        acepta_credito_hipotecario = COALESCE($7, acepta_credito_hipotecario)
       WHERE id = $8 RETURNING *`,
      [titulo, estatus, precio_venta, precio_renta_mensual, cuota_mantenimiento, descripcion_comercial, acepta_credito_hipotecario, id]
    );
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al actualizar propiedad' });
  }
});

// 4. Contratos de intermediación (Exclusiva / Sin Exclusiva)
adminRouter.get('/:id/contratos', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT *, (fecha_fin_vigencia - CURRENT_DATE)::int AS dias_para_vencer
       FROM contratos_intermediacion WHERE propiedad_id = $1 ORDER BY created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener contratos' });
  }
});

adminRouter.post('/:id/contratos', authMiddleware.requireRole('ADMIN', 'GERENTE', 'DOCUMENTACION', 'ASESOR'), async (req, res) => {
  const {
    tipo_exclusividad,
    porcentaje_comision_venta,
    meses_comision_renta,
    fecha_inicio_vigencia,
    fecha_fin_vigencia,
    renovacion_automatica,
    archivo_contrato_firmado_url,
    estatus_contrato,
    condiciones_especiales,
  } = req.body;

  try {
    const { rows } = await db.query(
      `INSERT INTO contratos_intermediacion (
        propiedad_id, tipo_exclusividad, porcentaje_comision_venta, meses_comision_renta,
        fecha_inicio_vigencia, fecha_fin_vigencia, renovacion_automatica,
        archivo_contrato_firmado_url, estatus_contrato, condiciones_especiales
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        req.params.id,
        tipo_exclusividad || 'EXCLUSIVA',
        Number(porcentaje_comision_venta || 5),
        Number(meses_comision_renta || 1),
        fecha_inicio_vigencia || new Date().toISOString().slice(0, 10),
        fecha_fin_vigencia || new Date(Date.now() + 180 * 86400000).toISOString().slice(0, 10),
        Boolean(renovacion_automatica),
        archivo_contrato_firmado_url || null,
        estatus_contrato || 'VIGENTE',
        condiciones_especiales || null,
      ]
    );
    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al crear contrato de intermediación' });
  }
});

// 5. Configuración editable de reparto de comisiones Brokerage (Admin)
adminRouter.get('/config/comisiones', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM brokerage_comisiones_config ORDER BY tipo_exclusividad ASC, tipo_cierre ASC');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: 'Error al obtener configuración de comisiones brokerage' });
  }
});

adminRouter.put('/config/comisiones/:id', authMiddleware.requireRole('ADMIN'), async (req, res) => {
  const { porcentaje_captador, porcentaje_cerrador, porcentaje_red } = req.body;
  try {
    const { rows } = await db.query(
      `UPDATE brokerage_comisiones_config
       SET porcentaje_captador = COALESCE($1, porcentaje_captador),
           porcentaje_cerrador = COALESCE($2, porcentaje_cerrador),
           porcentaje_red = COALESCE($3, porcentaje_red),
           updated_at = NOW()
       WHERE id = $4 RETURNING *`,
      [porcentaje_captador, porcentaje_cerrador, porcentaje_red, req.params.id]
    );
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar configuración brokerage' });
  }
});

// 6. Reporte de operaciones y comisiones Brokerage
adminRouter.get('/operaciones/comisiones', async (req, res) => {
  try {
    const role = (req.user?.rol || '').toUpperCase();
    const userId = req.user?.id;
    const params = [];
    let where = '';

    if (role === 'ASESOR') {
      params.push(userId);
      where = 'WHERE (o.asesor_captador_id = $1 OR o.asesor_cerrador_id = $1 OR o.patrocinador_id = $1)';
    }

    const { rows } = await db.query(
      `SELECT o.*,
        p.folio_propiedad, p.titulo AS propiedad_titulo,
        c.tipo_exclusividad,
        uc.nombre AS captador_nombre,
        uz.nombre AS cerrador_nombre,
        up.nombre AS patrocinador_nombre
       FROM operaciones_propiedades_comisiones o
       JOIN propiedades_individuales p ON p.id = o.propiedad_id
       LEFT JOIN contratos_intermediacion c ON c.id = o.contrato_id
       LEFT JOIN usuarios uc ON uc.id = o.asesor_captador_id
       LEFT JOIN usuarios uz ON uz.id = o.asesor_cerrador_id
       LEFT JOIN usuarios up ON up.id = o.patrocinador_id
       ${where}
       ORDER BY o.created_at DESC`,
      params
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener comisiones de propiedades' });
  }
});

// 7. Cerrar venta o renta de propiedad y calcular comisiones en cascada
adminRouter.post('/:id/cerrar-operacion', authMiddleware.requireRole('ADMIN', 'GERENTE', 'FINANZAS'), async (req, res) => {
  const { tipo_cierre, monto_operacion, asesor_cerrador_id, pct_captador_custom, pct_cerrador_custom, pct_red_custom } = req.body;

  try {
    const op = await db.withTransaction(async (client) => {
      const propRes = await client.query('SELECT * FROM propiedades_individuales WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (propRes.rows.length === 0) throw new Error('Propiedad no encontrada');
      const prop = propRes.rows[0];

      const contRes = await client.query(
        'SELECT * FROM contratos_intermediacion WHERE propiedad_id = $1 ORDER BY created_at DESC LIMIT 1',
        [prop.id]
      );
      const contrato = contRes.rows[0] || null;
      const tipoExcl = contrato?.tipo_exclusividad || 'SIN_EXCLUSIVA';
      const cierre = tipo_cierre === 'RENTA' ? 'RENTA' : 'VENTA';
      const montoOp = Number(monto_operacion || (cierre === 'RENTA' ? prop.precio_renta_mensual : prop.precio_venta) || 0);
      if (montoOp <= 0) throw new Error('Monto de operación inválido');

      const comisionTotal =
        cierre === 'RENTA'
          ? +(montoOp * Number(contrato?.meses_comision_renta || 1)).toFixed(2)
          : +((montoOp * Number(contrato?.porcentaje_comision_venta || 5)) / 100).toFixed(2);

      const cfgRes = await client.query(
        'SELECT * FROM brokerage_comisiones_config WHERE tipo_exclusividad = $1 AND tipo_cierre = $2',
        [tipoExcl, cierre]
      );
      const cfg = cfgRes.rows[0] || { porcentaje_captador: 40, porcentaje_cerrador: 40, porcentaje_red: 5 };

      const pctCap = pct_captador_custom !== undefined ? Number(pct_captador_custom) : Number(cfg.porcentaje_captador);
      const pctCer = pct_cerrador_custom !== undefined ? Number(pct_cerrador_custom) : Number(cfg.porcentaje_cerrador);
      const pctRed = pct_red_custom !== undefined ? Number(pct_red_custom) : Number(cfg.porcentaje_red);

      const captadorId = prop.asesor_captador_id || req.user.id;
      const cerradorId = Number(asesor_cerrador_id || captadorId);

      const cerradorUserRes = await client.query('SELECT patrocinador_id FROM usuarios WHERE id = $1', [cerradorId]);
      const patrocinadorId = cerradorUserRes.rows[0]?.patrocinador_id || null;

      const montoCap = +((comisionTotal * pctCap) / 100).toFixed(2);
      const montoCer = +((comisionTotal * pctCer) / 100).toFixed(2);
      const montoRed = patrocinadorId ? +((comisionTotal * pctRed) / 100).toFixed(2) : 0;

      const { rows } = await client.query(
        `INSERT INTO operaciones_propiedades_comisiones (
          propiedad_id, contrato_id, tipo_cierre, monto_operacion, comision_total_inmobiliaria,
          asesor_captador_id, porcentaje_captador, monto_captador,
          asesor_cerrador_id, porcentaje_cerrador, monto_cerrador,
          patrocinador_id, porcentaje_red, monto_red, estatus_liquidacion
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'PENDIENTE') RETURNING *`,
        [
          prop.id,
          contrato?.id || null,
          cierre,
          montoOp,
          comisionTotal,
          captadorId,
          pctCap,
          montoCap,
          cerradorId,
          pctCer,
          montoCer,
          patrocinadorId,
          patrocinadorId ? pctRed : 0,
          montoRed,
        ]
      );

      await client.query('UPDATE propiedades_individuales SET estatus = $1 WHERE id = $2', [
        cierre === 'RENTA' ? 'RENTADA' : 'VENDIDA',
        prop.id,
      ]);

      return rows[0];
    });

    res.status(201).json(op);
  } catch (error) {
    console.error(error);
    res.status(400).json({ error: error.message || 'Error al cerrar operación' });
  }
});

adminRouter.put('/operaciones/comisiones/:opId/estatus', authMiddleware.requireRole('ADMIN', 'FINANZAS'), async (req, res) => {
  const { estatus_liquidacion } = req.body;
  try {
    const { rows } = await db.query(
      'UPDATE operaciones_propiedades_comisiones SET estatus_liquidacion = $1 WHERE id = $2 RETURNING *',
      [estatus_liquidacion, req.params.opId]
    );
    res.json(rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Error al actualizar estatus de comisión' });
  }
});

// 8. Expediente Multimedia y Documentos (Fotos, Videos, Prediales, Pagos de Servicios, Libertades de Gravamen)
adminRouter.get('/:id/archivos', async (req, res) => {
  try {
    const { rows } = await db.query(
      `SELECT pa.*, u.nombre AS subido_por_nombre
       FROM propiedades_archivos pa
       LEFT JOIN usuarios u ON u.id = pa.subido_por_id
       WHERE pa.propiedad_id = $1
       ORDER BY pa.created_at DESC`,
      [req.params.id]
    );
    res.json(rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al obtener expediente de archivos' });
  }
});

adminRouter.post('/:id/archivos', async (req, res) => {
  const { categoria, titulo, archivo_url, mime_type, tamano_bytes } = req.body;
  if (!categoria || !titulo || !archivo_url) {
    return res.status(400).json({ error: 'Categoría, título y archivo/URL son obligatorios.' });
  }
  try {
    const { rows } = await db.query(
      `INSERT INTO propiedades_archivos (propiedad_id, categoria, titulo, archivo_url, mime_type, tamano_bytes, subido_por_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [req.params.id, categoria, titulo.trim(), archivo_url.trim(), mime_type || '', Number(tamano_bytes || 0), req.user?.id || null]
    );

    if (categoria === 'FOTO') {
      await db.query(
        `UPDATE propiedades_individuales
         SET galeria_fotos_urls = COALESCE(galeria_fotos_urls, '[]'::jsonb) || $1::jsonb
         WHERE id = $2`,
        [JSON.stringify([archivo_url.trim()]), req.params.id]
      );
    } else if (categoria === 'VIDEO') {
      await db.query(
        `UPDATE propiedades_individuales
         SET galeria_videos_urls = COALESCE(galeria_videos_urls, '[]'::jsonb) || $1::jsonb
         WHERE id = $2`,
        [JSON.stringify([archivo_url.trim()]), req.params.id]
      );
    }

    res.status(201).json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al subir archivo al expediente' });
  }
});

adminRouter.delete('/archivos/:archivoId', async (req, res) => {
  try {
    await db.query('DELETE FROM propiedades_archivos WHERE id = $1', [req.params.archivoId]);
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Error al eliminar archivo' });
  }
});

module.exports = { publicRouter, adminRouter };
