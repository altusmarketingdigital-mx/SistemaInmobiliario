const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const { rows } = await db.query('SELECT * FROM usuarios WHERE email = $1', [email]);
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    const token = jwt.sign(
      { id: user.id, rol: user.rol, nombre: user.nombre }, 
      process.env.JWT_SECRET || 'supersecretkey123', 
      { expiresIn: '12h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol || 'ADMIN',
        whatsapp_numero: user.whatsapp_numero || '',
        codigo_referido: user.codigo_referido || ''
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: `Error en el login: ${error.message}` });
  }
});

// Consultar patrocinador por código de referido (público para pantalla de registro)
router.get('/patrocinador/:codigo', async (req, res) => {
  try {
    const code = String(req.params.codigo || '').trim();
    if (!code) return res.status(400).json({ error: 'Código requerido' });
    const { rows } = await db.query(
      'SELECT id, nombre, codigo_referido FROM usuarios WHERE UPPER(codigo_referido) = UPPER($1) AND activo = TRUE LIMIT 1',
      [code]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Patrocinador no encontrado' });
    res.json(rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al verificar patrocinador' });
  }
});

// Registro público de nuevo agente comercial (ASESOR) con liga de patrocinio opcional
router.post('/registro-agente', async (req, res) => {
  const { nombre, email, password, whatsapp_numero, codigo_referido, codigo_patrocinador } = req.body;

  try {
    const cleanNombre = String(nombre || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(whatsapp_numero || '').trim();
    const rawPass = String(password || '');

    if (!cleanNombre || !cleanEmail || rawPass.length < 6 || !cleanPhone) {
      return res.status(400).json({
        error: 'Nombre, correo electrónico, WhatsApp y contraseña (mínimo 6 caracteres) son obligatorios.',
      });
    }

    const existing = await db.query('SELECT id FROM usuarios WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: 'Este correo electrónico ya está registrado en el sistema.' });
    }

    let patrocinadorId = null;
    if (codigo_patrocinador && String(codigo_patrocinador).trim()) {
      const patRes = await db.query(
        'SELECT id FROM usuarios WHERE UPPER(codigo_referido) = UPPER($1) AND activo = TRUE LIMIT 1',
        [String(codigo_patrocinador).trim()]
      );
      if (patRes.rows.length > 0) {
        patrocinadorId = patRes.rows[0].id;
      }
    }

    const baseCode = (codigo_referido || cleanNombre.replace(/[^a-zA-Z0-9]/g, '').slice(0, 6) || 'AGENTE')
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    let finalCode = baseCode || `AG${Date.now().toString().slice(-4)}`;
    const codeExists = await db.query('SELECT id FROM usuarios WHERE UPPER(codigo_referido) = UPPER($1)', [finalCode]);
    if (codeExists.rows.length > 0) {
      finalCode = `${finalCode.slice(0, 8)}${Math.floor(10 + Math.random() * 89)}`;
    }

    const baseRankRes = await db.query(
      'SELECT id FROM jerarquias_config ORDER BY minimo_agentes_red ASC, orden_nivel ASC LIMIT 1'
    );
    const jerarquiaId = baseRankRes.rows[0]?.id || null;

    const hash = await bcrypt.hash(rawPass, 10);
    const { rows } = await db.query(
      `INSERT INTO usuarios (nombre, email, password_hash, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id, activo)
       VALUES ($1, $2, $3, 'ASESOR', $4, $5, $6, $7, TRUE)
       RETURNING id, nombre, email, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id`,
      [cleanNombre, cleanEmail, hash, cleanPhone, finalCode, patrocinadorId, jerarquiaId]
    );
    const newUser = rows[0];

    // Sincronizar en tabla legacy agentes para que aparezca también en "Agentes y Ventas"
    try {
      const agExists = await db.query('SELECT id FROM agentes WHERE LOWER(email) = LOWER($1)', [cleanEmail]);
      if (agExists.rows.length === 0) {
        await db.query(
          'INSERT INTO agentes (nombre, telefono, email, jerarquia, porcentaje_comision) VALUES ($1, $2, $3, $4, 0)',
          [cleanNombre, cleanPhone, cleanEmail, 'Asesor']
        );
      }
    } catch (syncErr) {
      console.warn('No se pudo sincronizar en tabla agentes:', syncErr.message);
    }

    // Recalcular jerarquía del patrocinador si alcanzó la meta
    if (patrocinadorId) {
      try {
        const countRes = await db.query(
          'SELECT COUNT(*)::int AS total FROM usuarios WHERE patrocinador_id = $1 AND activo = TRUE',
          [patrocinadorId]
        );
        const totalRed = countRes.rows[0]?.total || 0;
        const { rows: ranks } = await db.query(
          'SELECT id FROM jerarquias_config WHERE minimo_agentes_red <= $1 ORDER BY minimo_agentes_red DESC, orden_nivel DESC LIMIT 1',
          [totalRed]
        );
        if (ranks.length > 0) {
          await db.query('UPDATE usuarios SET jerarquia_id = $1 WHERE id = $2', [ranks[0].id, patrocinadorId]);
        }
      } catch (rankErr) {
        console.warn('No se pudo recalcular jerarquía de patrocinador:', rankErr.message);
      }
    }

    const token = jwt.sign(
      { id: newUser.id, rol: newUser.rol, nombre: newUser.nombre },
      process.env.JWT_SECRET || 'supersecretkey123',
      { expiresIn: '12h' }
    );

    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        nombre: newUser.nombre,
        email: newUser.email,
        rol: newUser.rol,
        whatsapp_numero: newUser.whatsapp_numero || '',
        codigo_referido: newUser.codigo_referido || '',
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Error al registrar nuevo agente comercial' });
  }
});

module.exports = router;
