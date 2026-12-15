const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const db = require('./db');

function buildBosquesSvgAndLots(desarrolloId, planoId) {
  // 512 lotes en 5 etapas exactas según especificación:
  // Etapa 1: 80 (15x25=375m2) + 32 (15x30=450m2) = 112
  // Etapa 2: 80 (15x25=375m2) = 80
  // Etapa 3: 96 (15x30=450m2) = 96
  // Etapa 4: 80 (15x25=375m2) + 32 (15x30=450m2) = 112
  // Etapa 5: 80 (15x25=375m2) + 32 (15x30=450m2) = 112
  const stages = [
    { name: 'Etapa 1', specs: [{ count: 80, w: 15, h: 25, m2: 375, price: 2400 }, { count: 32, w: 15, h: 30, m2: 450, price: 2500 }], yOffset: 40 },
    { name: 'Etapa 2', specs: [{ count: 80, w: 15, h: 25, m2: 375, price: 2300 }], yOffset: 240 },
    { name: 'Etapa 3', specs: [{ count: 96, w: 15, h: 30, m2: 450, price: 2450 }], yOffset: 400 },
    { name: 'Etapa 4', specs: [{ count: 80, w: 15, h: 25, m2: 375, price: 2200 }, { count: 32, w: 15, h: 30, m2: 450, price: 2350 }], yOffset: 580 },
    { name: 'Etapa 5', specs: [{ count: 80, w: 15, h: 25, m2: 375, price: 2150 }, { count: 32, w: 15, h: 30, m2: 450, price: 2300 }], yOffset: 780 },
  ];

  const lots = [];
  const svgGroups = [];
  let globalLotNum = 1;

  stages.forEach((stage, sIdx) => {
    const stageRects = [];
    let col = 0;
    let row = 0;
    const colsPerRow = 28;
    const cellW = 36;
    const cellH = 26;

    // Etiqueta de etapa
    stageRects.push(
      `<text x="30" y="${stage.yOffset - 10}" font-family="sans-serif" font-size="14" font-weight="800" fill="#1c1917">${stage.name.toUpperCase()}</text>`
    );

    stage.specs.forEach((spec) => {
      for (let i = 0; i < spec.count; i++) {
        const codigo = `BA-${String(globalLotNum).padStart(3, '0')}`;
        const x = 30 + col * (cellW + 4);
        const y = stage.yOffset + row * (cellH + 5);
        const h = spec.m2 === 450 ? 28 : 24;

        stageRects.push(
          `<rect id="${codigo}" data-etapa="${stage.name}" x="${x}" y="${y}" width="${cellW}" height="${h}" rx="3" fill="rgba(16, 185, 129, 0.28)" stroke="#059669" stroke-width="0.9" class="lote-hotspot cursor-pointer" />`
        );
        stageRects.push(
          `<text x="${x + cellW / 2}" y="${y + h / 2 + 3}" text-anchor="middle" font-family="sans-serif" font-size="7" font-weight="700" fill="#1c1917" pointer-events="none">${globalLotNum}</text>`
        );

        lots.push({
          plano_id: planoId,
          desarrollo_id: desarrolloId,
          codigo,
          manzana: `E${sIdx + 1}-M${Math.floor(i / 16) + 1}`,
          numero_lote: String(globalLotNum),
          etapa: stage.name,
          superficie_m2: spec.m2,
          precio_m2: spec.price,
          medidas_frente_fondo: `${spec.w}m x ${spec.h}m`,
          estado: 'Disponible',
          titulo: `Bosques del Águila · ${stage.name} · Lote ${globalLotNum}`,
          descripcion: `Medidas: ${spec.w}.00 m de frente x ${spec.h}.00 m de fondo.\nColindancia general: Desarrollo Bosques del Águila, Ameca, Jalisco (${stage.name}).`,
        });

        globalLotNum++;
        col++;
        if (col >= colsPerRow) {
          col = 0;
          row++;
        }
      }
    });

    svgGroups.push(`<g data-etapa-group="${stage.name}">\n${stageRects.join('\n')}\n</g>`);
  });

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1180 980" class="w-full h-full select-none">
  <rect width="1180" height="980" fill="#FAFAFA" rx="16" />
  ${svgGroups.join('\n')}
</svg>`;

  return { svg, lots };
}

async function run() {
  try {
    const sqlPath = path.join(__dirname, 'migrations', '001_multi_desarrollo.sql');
    const sqlContent = fs.readFileSync(sqlPath, 'utf8');
    await db.query(sqlContent);
    console.log('1. Esquema SQL 001_multi_desarrollo aplicado.');

    // 2. Seed jerarquias_config
    const jerarquias = [
      { nombre_rango: 'Asesor', minimo_agentes_red: 0, porcentaje_bono_grupo: 0, orden_nivel: 1 },
      { nombre_rango: 'Líder de Grupo', minimo_agentes_red: 3, porcentaje_bono_grupo: 0.5, orden_nivel: 2 },
      { nombre_rango: 'Coordinador', minimo_agentes_red: 8, porcentaje_bono_grupo: 1.0, orden_nivel: 3 },
      { nombre_rango: 'Director', minimo_agentes_red: 20, porcentaje_bono_grupo: 1.5, orden_nivel: 4 },
    ];
    for (const j of jerarquias) {
      await db.query(
        `INSERT INTO jerarquias_config (nombre_rango, minimo_agentes_red, porcentaje_bono_grupo, orden_nivel)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (nombre_rango) DO NOTHING`,
        [j.nombre_rango, j.minimo_agentes_red, j.porcentaje_bono_grupo, j.orden_nivel]
      );
    }
    const { rows: jRows } = await db.query('SELECT id, nombre_rango FROM jerarquias_config ORDER BY orden_nivel ASC');
    const asesorRankId = jRows[0]?.id || null;
    const liderRankId = jRows[1]?.id || asesorRankId;

    // 3. Seed usuarios por rol
    const adminPass = await bcrypt.hash('admin123', 10);
    await db.query(
      `UPDATE usuarios SET rol = 'ADMIN', codigo_referido = COALESCE(codigo_referido, 'ADMIN1K6'), whatsapp_numero = COALESCE(whatsapp_numero, '523312345678')
       WHERE email = 'admin@1k6.com'`
    );

    const asesorPass = await bcrypt.hash('asesor123', 10);
    let asesor1 = (await db.query('SELECT id FROM usuarios WHERE email = $1', ['asesor@1k6.com'])).rows[0];
    if (!asesor1) {
      asesor1 = (
        await db.query(
          `INSERT INTO usuarios (nombre, email, password_hash, rol, whatsapp_numero, codigo_referido, jerarquia_id)
           VALUES ($1, $2, $3, 'ASESOR', $4, $5, $6) RETURNING id`,
          ['Rodolfo Asesor', 'asesor@1k6.com', asesorPass, '523312345678', 'RODOLFO01', liderRankId]
        )
      ).rows[0];
    }

    let asesor2 = (await db.query('SELECT id FROM usuarios WHERE email = $1', ['asesor2@1k6.com'])).rows[0];
    if (!asesor2) {
      asesor2 = (
        await db.query(
          `INSERT INTO usuarios (nombre, email, password_hash, rol, whatsapp_numero, codigo_referido, patrocinador_id, jerarquia_id)
           VALUES ($1, $2, $3, 'ASESOR', $4, $5, $6, $7) RETURNING id`,
          ['Sofía Ventas', 'asesor2@1k6.com', asesorPass, '523398765432', 'SOFIA02', asesor1.id, asesorRankId]
        )
      ).rows[0];
    }

    const propPass = await bcrypt.hash('prop123', 10);
    let propUser = (await db.query('SELECT id FROM usuarios WHERE email = $1', ['propietario@1k6.com'])).rows[0];
    if (!propUser) {
      propUser = (
        await db.query(
          `INSERT INTO usuarios (nombre, email, password_hash, rol, whatsapp_numero, codigo_referido)
           VALUES ($1, $2, $3, 'PROPIETARIO_APORTANTE', $4, $5) RETURNING id`,
          ['Propietario Aportante', 'propietario@1k6.com', propPass, '523311223344', 'PROP01']
        )
      ).rows[0];
    }
    console.log('2. Jerarquías y usuarios por rol listos.');

    // 4. Migrar Barra de Navidad como DEMO
    const bnLegacy = (await db.query("SELECT * FROM proyectos WHERE nombre ILIKE '%Barra%' LIMIT 1")).rows[0];
    let bnDev = (await db.query("SELECT * FROM desarrollos WHERE slug = 'barra-de-navidad'")).rows[0];
    if (!bnDev) {
      bnDev = (
        await db.query(
          `INSERT INTO desarrollos (nombre, slug, ubicacion, municipio_estado, tipo_esquema, estatus, descripcion_corta, imagen_portada_url, proyecto_legacy_id)
           VALUES ($1, 'barra-de-navidad', $2, 'Barra de Navidad, Jalisco', 'PROPIO', 'DEMO', $3, '/planos/barra-navidad.png', $4)
           RETURNING *`,
          [
            bnLegacy?.nombre || 'Barra de Navidad',
            bnLegacy?.ubicacion || 'Barra de Navidad, Jalisco, Méx.',
            bnLegacy?.descripcion || 'Desarrollo demo con 615 lotes para pruebas internas.',
            bnLegacy?.id || null,
          ]
        )
      ).rows[0];
    }
    if (bnLegacy) {
      const { rows: bnPlanos } = await db.query('SELECT id FROM planos WHERE proyecto_id = $1', [bnLegacy.id]);
      for (const p of bnPlanos) {
        await db.query('UPDATE planos SET desarrollo_id = $1 WHERE id = $2 AND desarrollo_id IS NULL', [bnDev.id, p.id]);
        await db.query('UPDATE lotes SET desarrollo_id = $1 WHERE plano_id = $2 AND desarrollo_id IS NULL', [bnDev.id, p.id]);
      }
    }

    // 5. Seed Bosques del Águila (512 lotes en 5 etapas + KML GeoJSON)
    let bosquesDev = (await db.query("SELECT * FROM desarrollos WHERE slug = 'bosques-del-aguila'")).rows[0];
    if (!bosquesDev) {
      const kmlLayers = [
        {
          name: 'POL LADO P BOLA_polygon.kml',
          color: '#b91c1c',
          type: 'polygon',
          coordinates: [
            [20.5485, -104.0512],
            [20.5538, -104.0415],
            [20.5462, -104.0368],
            [20.5414, -104.0471],
          ],
        },
        {
          name: 'ACCESO 2 A PREDIO.kml',
          color: '#059669',
          type: 'polyline',
          coordinates: [
            [20.5390, -104.0540],
            [20.5425, -104.0495],
            [20.5450, -104.0462],
          ],
        },
        {
          name: 'ANP PIEDRAS BOLAS.kml',
          color: '#d97706',
          type: 'polygon',
          coordinates: [
            [20.5542, -104.0425],
            [20.5610, -104.0340],
            [20.5510, -104.0295],
            [20.5465, -104.0365],
          ],
        },
      ];

      bosquesDev = (
        await db.query(
          `INSERT INTO desarrollos (
            nombre, slug, ubicacion, municipio_estado, tipo_esquema, estatus,
            superficie_total_has, descripcion_corta, amenidades, coordenadas_centro, capas_kml,
            agente_captador_id, porcentaje_comision_venta_default, porcentaje_comision_captacion_default, porcentaje_comision_red_default
          ) VALUES ($1, 'bosques-del-aguila', $2, 'Ameca, Jalisco', 'PROPIO', 'ACTIVO', $3, $4, $5, $6, $7, $8, 3.50, 1.00, 1.00)
          RETURNING *`,
          [
            'Bosques del Águila',
            'Ameca, Jalisco (Colindante Ejido Santa Cruz de Bárcenas y Ejido El Portezuelo)',
            35.0,
            'Desarrollo campestre y de aventura de 512 lotes divididos en 5 etapas, colindante con el ANP Piedras Bolas en Ameca, Jalisco.',
            JSON.stringify([
              'Pista para RZR (Raizer)',
              'Pista de bicicletas de montaña',
              'Pista de motocross',
              'Colindancia con ANP Piedras Bolas',
              'Acceso controlado y brechas ecológicas',
            ]),
            JSON.stringify({ lat: 20.5475, lng: -104.0445 }),
            JSON.stringify(kmlLayers),
            asesor1.id,
          ]
        )
      ).rows[0];

      // Crear proyecto legacy espejo para compatibilidad con vistas de proyectos
      const bosquesLegacyProj = (
        await db.query(
          'INSERT INTO proyectos (nombre, ubicacion, descripcion) VALUES ($1, $2, $3) RETURNING id',
          [bosquesDev.nombre, bosquesDev.ubicacion, bosquesDev.descripcion_corta]
        )
      ).rows[0];
      await db.query('UPDATE desarrollos SET proyecto_legacy_id = $1 WHERE id = $2', [bosquesLegacyProj.id, bosquesDev.id]);

      const bosquesPlano = (
        await db.query(
          'INSERT INTO planos (proyecto_id, desarrollo_id, nombre_etapa, archivo_svg) VALUES ($1, $2, $3, $4) RETURNING id',
          [bosquesLegacyProj.id, bosquesDev.id, 'Planta General (Etapas 1 a 5)', '<svg></svg>']
        )
      ).rows[0];

      const { svg, lots } = buildBosquesSvgAndLots(bosquesDev.id, bosquesPlano.id);
      await db.query('UPDATE planos SET archivo_svg = $1 WHERE id = $2', [svg, bosquesPlano.id]);

      const chunkSize = 50;
      for (let i = 0; i < lots.length; i += chunkSize) {
        const chunk = lots.slice(i, i + chunkSize);
        const vals = [];
        const ph = chunk.map((l, idx) => {
          const b = idx * 11;
          vals.push(
            l.plano_id, l.desarrollo_id, l.codigo, l.manzana, l.numero_lote,
            l.etapa, l.superficie_m2, l.precio_m2, l.medidas_frente_fondo, l.estado, l.descripcion
          );
          return `($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7}, $${b + 8}, $${b + 9}, $${b + 10}, $${b + 11})`;
        });
        await db.query(
          `INSERT INTO lotes (plano_id, desarrollo_id, codigo, manzana, numero_lote, etapa, superficie_m2, precio_m2, medidas_frente_fondo, estado, descripcion)
           VALUES ${ph.join(', ')} ON CONFLICT (codigo) DO NOTHING`,
          vals
        );
      }
      console.log(`3. Bosques del Águila creado con ${lots.length} lotes en 5 etapas.`);
    }

    // 6. Seed Fraccionamiento Senior Plus
    let seniorDev = (await db.query("SELECT * FROM desarrollos WHERE slug = 'senior-plus'")).rows[0];
    if (!seniorDev) {
      seniorDev = (
        await db.query(
          `INSERT INTO desarrollos (
            nombre, slug, ubicacion, municipio_estado, tipo_esquema, estatus,
            superficie_total_has, superficie_neta_has, descripcion_corta, amenidades,
            coordenadas_centro, agente_captador_id,
            porcentaje_comision_venta_default, porcentaje_comision_captacion_default, porcentaje_comision_red_default
          ) VALUES ($1, 'senior-plus', $2, 'Jalisco, México', 'APORTACION', 'PREVENTA', 70.00, 61.50, $3, $4, $5, $6, 4.00, 1.00, 1.00)
          RETURNING *`,
          [
            'Fraccionamiento Senior Plus',
            'Zona Metropolitana / Ribera, Jalisco',
            'Primer Desarrollo Habitacional Plus para personas de la tercera edad en retiro, 100% ecológico, 100% digital y accesible sobre 70 hectáreas (61.5 ha netas).',
            JSON.stringify([
              'Gran Plaza Amiga con la Naturaleza (restaurantes gourmet, cafetería, gym senior, cine plus)',
              'Núcleo Médico de Primer Nivel (geriatría, rehabilitación, urgencias, helipuerto/ambulancia 24/7)',
              'Cotos Privados con viviendas 75–120 m², casa club, alberca terapéutica y mini plaza',
              'Club Deportivo Central (alberca olímpica climatizada 29°C, huerto orgánico, andadores 800m)',
              'Complejo Eco-Digital (energía solar, biodigestores, velocidad 20 km/h, carritos eléctricos, domótica SOS)',
            ]),
            JSON.stringify({ lat: 20.6597, lng: -103.3496 }),
            asesor1.id,
          ]
        )
      ).rows[0];

      // Acuerdo de aportación ejemplo para Senior Plus
      await db.query(
        `INSERT INTO desarrollo_aportantes (desarrollo_id, propietario_usuario_id, porcentaje_participacion, base_calculo, frecuencia_liquidacion, notas_acuerdo)
         VALUES ($1, $2, 35.00, 'FLUJO_COBRADO', 'MENSUAL', 'Acuerdo inicial de aportación de tierra sobre 70 ha totales.')`,
        [seniorDev.id, propUser.id]
      );

      // Recursos ejemplo
      await db.query(
        `INSERT INTO recursos_desarrollo (desarrollo_id, categoria, titulo, descripcion, archivo_url, tipo_archivo)
         VALUES
         ($1, 'KIT_PUBLICITARIO', 'Presentación Ejecutiva Senior Plus', 'Brochure comercial del complejo eco-digital para retiro.', 'https://sistema-inmobiliario-six.vercel.app/#/desarrollos/senior-plus', 'PDF'),
         ($1, 'CONTRATOS_LEGAL', 'Machote Promesa de Compraventa', 'Formato base autorizado por Invertickets SAPI.', 'https://sistema-inmobiliario-six.vercel.app/#/desarrollos/senior-plus', 'DOCX')`,
        [seniorDev.id]
      );
      console.log('4. Fraccionamiento Senior Plus, acuerdo de aportación y recursos creados.');
    }

    console.log('Migración Multi-Desarrollo completada con éxito.');
    process.exit(0);
  } catch (err) {
    console.error('Error en migrateMultiDesarrollo:', err);
    process.exit(1);
  }
}

run();
