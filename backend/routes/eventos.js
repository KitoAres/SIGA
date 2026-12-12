/* ============================================================
   SIGA — routes/eventos.js
   Módulo: Misiones de conexión + gamificación (PostgreSQL / Supabase)
   ============================================================ */

const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { calcularNivelRelacion } = require('../utils/nivel');

function generarUuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizarTexto(valor) {
  if (valor === undefined || valor === null) return null;
  const limpio = String(valor).trim();
  return limpio || null;
}

function validarTipo(tipo) {
  const permitidos = ['pregunta', 'actividad', 'reto', 'intimidad', 'cita', 'juego', 'detalle', 'guia'];
  return permitidos.includes(tipo) ? tipo : 'pregunta';
}

function validarNivel(nivel) {
  const mapa = {
    suave: 'facil',
    fácil: 'facil',
    facil: 'facil',
    medio: 'medio',
    dificil: 'dificil',
    difícil: 'dificil',
    profundo: 'dificil',
    hardcore: 'hardcore',
    legendaria: 'hardcore',
    especial: 'hardcore'
  };
  const key = normalizarTexto(nivel)?.toLowerCase();
  return mapa[key] || 'facil';
}

function validarModo(modo) {
  const permitidos = ['simple', 'guia'];
  return permitidos.includes(modo) ? modo : 'simple';
}

function puntosPorNivel(nivel) {
  const n = validarNivel(nivel);
  return { facil: 10, medio: 25, dificil: 50, hardcore: 100 }[n] || 10;
}

function calcularPromedioDiasEntreFechas(fechas) {
  const limpias = fechas
    .map(f => f ? new Date(String(f).substring(0, 10) + 'T12:00:00') : null)
    .filter(f => f && !isNaN(f.getTime()))
    .sort((a, b) => a - b);

  if (limpias.length < 2) return null;

  let total = 0;
  for (let i = 1; i < limpias.length; i++) {
    total += Math.round((limpias[i] - limpias[i - 1]) / (1000 * 60 * 60 * 24));
  }

  return Math.round(total / (limpias.length - 1));
}

function limpiarItems(items) {
  if (!Array.isArray(items)) return [];

  return items
    .map((item, index) => ({
      orden: Number(item.orden || index + 1),
      bloque: normalizarTexto(item.bloque) || null,
      tipo_item: normalizarTexto(item.tipo_item) || 'pregunta',
      contenido: normalizarTexto(item.contenido)
    }))
    .filter(item => item.contenido);
}

async function guardarItems(conn, eventoId, items) {
  // Borrado lógico: los pasos anteriores se desactivan, no se eliminan
  await conn.query('UPDATE evento_items SET activo = 0 WHERE evento_id = ? AND activo = 1', [eventoId]);

  const limpios = limpiarItems(items);

  for (const item of limpios) {
    await conn.query(
      `INSERT INTO evento_items
        (id, evento_id, orden, bloque, tipo_item, contenido)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [generarUuid(), eventoId, item.orden, item.bloque, item.tipo_item, item.contenido]
    );
  }
}

// GET /api/eventos/progreso
router.get('/progreso', requireAuth, async (req, res) => {
  try {
    const uid = req.user.id;

    const [resumen] = await pool.query(
      `SELECT
          CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos,
          CAST(COUNT(*) AS INTEGER) AS completadas,
          CAST(COALESCE(SUM(CASE WHEN DATE(creado_en) = CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS hoy
       FROM puntos_conexion
       WHERE (usuario_id = ?
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
         AND eliminado_en IS NULL`,
      [uid, uid]
    );

    const [porNivel] = await pool.query(
      `SELECT
          fuente AS nivel,
          CAST(COUNT(*) AS INTEGER) AS total,
          CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos
       FROM puntos_conexion
       WHERE (usuario_id = ?
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
         AND eliminado_en IS NULL
       GROUP BY fuente`,
      [uid, uid]
    );

    const [ultimas] = await pool.query(
      `SELECT
          id,
          referencia_id AS evento_id,
          COALESCE(accion, fuente) AS titulo,
          'medio' AS nivel,
          puntos,
          descripcion AS comentario,
          DATE(creado_en) AS fecha,
          creado_en
       FROM puntos_conexion
       WHERE (usuario_id = ?
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
         AND eliminado_en IS NULL
       ORDER BY creado_en DESC
       LIMIT 5`,
      [uid, uid]
    );

    const [progresoMisiones] = await pool.query(
      `SELECT evento_id, titulo, categoria, nivel, total_completadas, puntos_generados
       FROM vw_progreso_misiones
       ORDER BY total_completadas DESC, titulo ASC`
    );

    const [historialDetalle] = await pool.query(
      `SELECT id, usuario, mision, nivel, puntos, comentario, fecha
       FROM vw_historial_misiones_detalle
       ORDER BY fecha DESC, id DESC
       LIMIT 10`
    );

    const total = Number(resumen[0]?.puntos || 0);

    res.json({
      puntos: total,
      completadas: Number(resumen[0]?.completadas || 0),
      hoy: Number(resumen[0]?.hoy || 0),
      nivel: calcularNivelRelacion(total),
      por_nivel: porNivel,
      ultimas,
      progreso_misiones: progresoMisiones,
      historial_detalle: historialDetalle
    });
  } catch (err) {
    console.error('Error GET /api/eventos/progreso:', err);
    res.status(500).json({ error: 'Error al cargar progreso de misiones' });
  }
});

// GET /api/eventos?q=&tipo=&nivel=
router.get('/', requireAuth, async (req, res) => {
  const { q, tipo, nivel } = req.query;
  const uid = req.user.id;

  const filtros = ['e.activo = 1'];
  const valores = [uid, uid, claveParejaDe(uid, req.user.pareja_id)];

  if (tipo) {
    valores.push(tipo);
    filtros.push(`e.tipo = ?`);
  }

  if (nivel) {
    valores.push(validarNivel(nivel));
    filtros.push(`e.nivel = ?`);
  }

  if (q) {
    const patron = `%${q}%`;
    valores.push(patron, patron, patron, patron);
    filtros.push(`(
      e.titulo ILIKE ?
      OR e.descripcion ILIKE ?
      OR e.categoria ILIKE ?
      OR EXISTS (
        SELECT 1 FROM evento_items ei
        WHERE ei.evento_id = e.id
        AND ei.activo = 1
        AND ei.contenido ILIKE ?
      )
    )`);
  }

  try {
    const [rows] = await pool.query(
      `SELECT
          e.id,
          e.titulo,
          e.tipo,
          e.categoria,
          e.nivel,
          e.duracion,
          e.descripcion,
          COALESCE(e.modo, 'simple') AS modo,
          e.instrucciones,
          e.fuente,
          e.activo,
          e.creado_por,
          e.creado_en,
          CAST(COUNT(ei.id) AS INTEGER) AS total_items,
          COALESCE((
            SELECT CAST(COUNT(*) AS INTEGER)
            FROM misiones_completadas mc
            WHERE mc.evento_id = e.id
              AND mc.eliminado_en IS NULL
              AND (mc.usuario_id = ? OR mc.usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
          ), 0) AS completada_total,
          (
            SELECT CAST(COUNT(*) AS INTEGER)
            FROM misiones_asignadas ma
            WHERE ma.evento_id = e.id
              AND ma.pareja_clave = ?
              AND ma.estado = 'asignada'
              AND ma.eliminado_en IS NULL
          ) AS asignada_sternberg
       FROM eventos_preguntas e
       LEFT JOIN evento_items ei ON ei.evento_id = e.id AND ei.activo = 1
       WHERE ${filtros.join(' AND ')}
       GROUP BY e.id
       ORDER BY
        asignada_sternberg DESC,
        CASE e.nivel
          WHEN 'facil' THEN 1
          WHEN 'medio' THEN 2
          WHEN 'dificil' THEN 3
          WHEN 'hardcore' THEN 4
          ELSE 5
        END,
        e.titulo ASC`,
      valores
    );

    res.json(rows);
  } catch (err) {
    console.error('Error GET /api/eventos:', err);
    res.status(500).json({ error: 'Error al cargar misiones' });
  }
});

// GET /api/eventos/aleatorio?tipo=&nivel=
router.get('/aleatorio', requireAuth, async (req, res) => {
  const { tipo, nivel } = req.query;
  const uid = req.user.id;

  const filtros = ['e.activo = 1'];
  const valores = [uid, uid];

  if (tipo) {
    valores.push(tipo);
    filtros.push(`e.tipo = ?`);
  }

  if (nivel) {
    valores.push(validarNivel(nivel));
    filtros.push(`e.nivel = ?`);
  }

  try {
    const [rows] = await pool.query(
      `SELECT
          e.id,
          e.titulo,
          e.tipo,
          e.categoria,
          e.nivel,
          e.duracion,
          e.descripcion,
          COALESCE(e.modo, 'simple') AS modo,
          e.instrucciones,
          e.fuente,
          CAST(COUNT(ei.id) AS INTEGER) AS total_items,
          COALESCE((
            SELECT CAST(COUNT(*) AS INTEGER)
            FROM misiones_completadas mc
            WHERE mc.evento_id = e.id
              AND mc.eliminado_en IS NULL
              AND (mc.usuario_id = ? OR mc.usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
          ), 0) AS completada_total
       FROM eventos_preguntas e
       LEFT JOIN evento_items ei ON ei.evento_id = e.id AND ei.activo = 1
       WHERE ${filtros.join(' AND ')}
       GROUP BY e.id
       ORDER BY RANDOM()
       LIMIT 1`,
      valores
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'No hay misiones disponibles' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error('Error GET /api/eventos/aleatorio:', err);
    res.status(500).json({ error: 'Error al sugerir una misión' });
  }
});

// Clave estable de la pareja (independiente de quién consulte)
function claveParejaDe(usuarioId, parejaId) {
  return [String(usuarioId), String(parejaId || '')].sort().join('|');
}

const MAX_IMAGEN_CHARS = 6 * 1024 * 1024; // ~4.5 MB reales en base64
const REGEX_IMAGEN = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

async function yaCompletadaHoy(eventoId, usuarioId) {
  const [rows] = await pool.query(
    `SELECT id FROM misiones_completadas
     WHERE evento_id = ? AND usuario_id = ? AND fecha = CURRENT_DATE
     LIMIT 1`,
    [eventoId, usuarioId]
  );
  return rows.length > 0;
}

// GET /api/eventos/:id/puede-completar  → se consulta ANTES de pedir la foto
router.get('/:id/puede-completar', requireAuth, async (req, res) => {
  try {
    const [evento] = await pool.query(
      `SELECT id, titulo, nivel FROM eventos_preguntas WHERE id = ? AND activo = 1`,
      [req.params.id]
    );
    if (!evento.length) return res.status(404).json({ ok: false, error: 'Misión no encontrada' });

    const repetida = await yaCompletadaHoy(req.params.id, req.user.id);
    res.json({
      ok: true,
      puede: !repetida,
      mensaje: repetida ? 'Ya marcaste esta misión como cumplida hoy. Mañana vuelve a sumar ♡' : null,
      puntos: puntosPorNivel(evento[0].nivel)
    });
  } catch (err) {
    console.error('Error GET /api/eventos/:id/puede-completar:', err);
    res.status(500).json({ ok: false, error: 'No se pudo verificar la misión' });
  }
});

// POST /api/eventos/:id/completar
// Requiere una fotografía de evidencia: se guarda en misiones_evidencias y
// además se crea un recuerdo compartido para la pareja con esa foto.
router.post('/:id/completar', requireAuth, async (req, res) => {
  const { comentario, imagen } = req.body || {};
  const usuario_id = req.user.id;
  const pareja_id = req.user.pareja_id || null;

  const imagenLimpia = typeof imagen === 'string' ? imagen.trim() : '';
  if (!imagenLimpia) {
    return res.status(400).json({ error: 'Debes subir una fotografía como evidencia para marcar la misión como cumplida.' });
  }
  if (!REGEX_IMAGEN.test(imagenLimpia)) {
    return res.status(400).json({ error: 'El archivo debe ser una imagen JPG, PNG o WEBP.' });
  }
  if (imagenLimpia.length > MAX_IMAGEN_CHARS) {
    return res.status(413).json({ error: 'La foto es demasiado pesada. Intenta con una imagen más liviana.' });
  }
  const comentarioLimpio = normalizarTexto(comentario);
  if (comentarioLimpio && comentarioLimpio.length > 1000) {
    return res.status(400).json({ error: 'El comentario no puede superar 1000 caracteres.' });
  }

  let conn;
  try {
    const [eventoResult] = await pool.query(
      `SELECT id, titulo, nivel
       FROM eventos_preguntas
       WHERE id = ? AND activo = 1`,
      [req.params.id]
    );

    if (!eventoResult.length) {
      return res.status(404).json({ error: 'Misión no encontrada' });
    }

    const evento = eventoResult[0];
    const nivel = validarNivel(evento.nivel);
    const puntos = puntosPorNivel(nivel);

    if (await yaCompletadaHoy(evento.id, usuario_id)) {
      const [progreso] = await pool.query(
        `SELECT CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS total
         FROM puntos_conexion
         WHERE usuario_id = ? OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?)`,
        [usuario_id, usuario_id]
      );
      return res.json({
        ok: true,
        repetida: true,
        mensaje: 'Esta misión ya fue marcada como cumplida hoy por este usuario.',
        progreso: calcularNivelRelacion(progreso[0]?.total || 0)
      });
    }

    const misionCompletadaId = generarUuid();
    const evidenciaId = generarUuid();
    const recuerdoId = generarUuid();
    const mime = (imagenLimpia.match(/^data:(image\/[a-z]+);/) || [])[1] || 'image/jpeg';
    const tamano = Math.round((imagenLimpia.length - imagenLimpia.indexOf(',') - 1) * 3 / 4);

    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Misión cumplida → el trigger trg_after_insert_mision_completada acredita los puntos
    await conn.query(
      `INSERT INTO misiones_completadas
        (id, evento_id, usuario_id, titulo, nivel, puntos, comentario)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [misionCompletadaId, evento.id, usuario_id, evento.titulo, nivel, puntos, comentarioLimpio]
    );

    // 2. Evidencia fotográfica compartida por la pareja
    await conn.query(
      `INSERT INTO misiones_evidencias
        (id, mision_completada_id, evento_id, usuario_id, pareja_id, recuerdo_id, imagen_base64, mime_type, tamano_bytes, comentario)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [evidenciaId, misionCompletadaId, evento.id, usuario_id, pareja_id, recuerdoId, imagenLimpia, mime, tamano, comentarioLimpio]
    );

    // 3. Recuerdo compartido (aparece en "Recuerdos" con la foto)
    await conn.query(
      `INSERT INTO recuerdos (id, titulo, descripcion, fecha, usuario_id, imagen_url, enlace_url, evidencia_id, origen)
       VALUES (?, ?, ?, CURRENT_DATE, ?, NULL, NULL, ?, 'mision')`,
      [
        recuerdoId,
        `Misión cumplida: ${evento.titulo}`.slice(0, 200),
        comentarioLimpio || `Evidencia de la misión "${evento.titulo}" (+${puntos} pts).`,
        usuario_id,
        evidenciaId
      ]
    );

    // 4. Si era una misión asignada por el análisis de Sternberg, se marca como cumplida
    if (pareja_id) {
      await conn.query(
        `UPDATE misiones_asignadas
         SET estado = 'cumplida', cumplida_en = NOW()
         WHERE pareja_clave = ? AND evento_id = ? AND estado = 'asignada' AND eliminado_en IS NULL`,
        [claveParejaDe(usuario_id, pareja_id), evento.id]
      );
    }

    await conn.commit();
    conn.release();
    conn = null;

    const [progreso] = await pool.query(
      `SELECT CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS total
       FROM puntos_conexion
       WHERE usuario_id = ? OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?)`,
      [usuario_id, usuario_id]
    );

    return res.json({
      ok: true,
      repetida: false,
      trigger: 'trg_after_insert_mision_completada',
      completada: { id: misionCompletadaId, evento_id: evento.id, titulo: evento.titulo, nivel, puntos },
      evidencia_id: evidenciaId,
      recuerdo_id: recuerdoId,
      progreso: calcularNivelRelacion(progreso[0]?.total || 0)
    });
  } catch (err) {
    if (conn) {
      try { await conn.rollback(); } catch {}
      conn.release();
    }
    if (err.code === '23505' || err.code === 'ER_DUP_ENTRY') {
      return res.json({
        ok: true,
        repetida: true,
        mensaje: 'Esta misión ya fue marcada como cumplida hoy por este usuario.'
      });
    }
    console.error('Error POST /api/eventos/:id/completar:', err);
    res.status(500).json({ error: 'Error al completar la misión: ' + err.message });
  }
});

// Endpoint administrativo de consulta global
router.get('/admin/resumen', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [misionesResumen] = await pool.query(`
      SELECT
        CAST(COUNT(*) AS INTEGER) AS total,
        CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos,
        CAST(COALESCE(SUM(CASE WHEN fecha >= CURRENT_DATE - INTERVAL '7 days' THEN 1 ELSE 0 END), 0) AS INTEGER) AS ultimos_7,
        CAST(COALESCE(SUM(CASE WHEN fecha >= CURRENT_DATE - INTERVAL '30 days' THEN 1 ELSE 0 END), 0) AS INTEGER) AS ultimos_30
      FROM misiones_completadas
      WHERE eliminado_en IS NULL
    `);

    const [misionesRecientes] = await pool.query(`
      SELECT mc.id, mc.evento_id, mc.titulo, mc.nivel, mc.puntos, mc.fecha, mc.creado_en, mc.usuario_id,
             COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS usuario_nombre, u.rol AS usuario_rol
      FROM misiones_completadas mc
      LEFT JOIN usuarios u ON u.id = mc.usuario_id
      ORDER BY mc.creado_en DESC LIMIT 20
    `);

    const [misionesPorUsuario] = await pool.query(`
      SELECT COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS usuario_nombre, u.rol,
             CAST(COUNT(mc.id) AS INTEGER) AS total,
             CAST(COALESCE(SUM(mc.puntos), 0) AS INTEGER) AS puntos,
             MAX(mc.creado_en) AS ultima
      FROM misiones_completadas mc
      LEFT JOIN usuarios u ON u.id = mc.usuario_id
      GROUP BY usuario_nombre, u.rol
      ORDER BY puntos DESC, total DESC
    `);

    const [misionesPorNivel] = await pool.query(`
      SELECT nivel,
             CAST(COUNT(*) AS INTEGER) AS total,
             CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos
      FROM misiones_completadas
      GROUP BY nivel
      ORDER BY CASE nivel WHEN 'facil' THEN 1 WHEN 'medio' THEN 2 WHEN 'dificil' THEN 3 WHEN 'hardcore' THEN 4 ELSE 5 END
    `);

    const [misionesPorDia] = await pool.query(`
      SELECT fecha,
             CAST(COUNT(*) AS INTEGER) AS total,
             CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos
      FROM misiones_completadas
      WHERE fecha >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY fecha
      ORDER BY fecha ASC
    `);

    const [calmaResumen] = await pool.query(`
      SELECT CAST(COUNT(*) AS INTEGER) AS total,
             CAST(COALESCE(SUM(CASE WHEN activo = 1 THEN 1 ELSE 0 END), 0) AS INTEGER) AS activas,
             CAST(COALESCE(SUM(GREATEST(1, (COALESCE(fecha_fin, CURRENT_DATE) - COALESCE(fecha_inicio, CURRENT_DATE)) + 1)), 0) AS INTEGER) AS dias_programados,
             MAX(creado_en) AS ultima
      FROM modo_calma
    `);

    const [calmaPorUsuario] = await pool.query(`
      SELECT COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS usuario_nombre,
             CAST(COUNT(mc.id) AS INTEGER) AS total,
             CAST(COALESCE(SUM(GREATEST(1, (COALESCE(mc.fecha_fin, CURRENT_DATE) - COALESCE(mc.fecha_inicio, CURRENT_DATE)) + 1)), 0) AS INTEGER) AS dias,
             MAX(mc.creado_en) AS ultima
      FROM modo_calma mc
      LEFT JOIN usuarios u ON u.id = mc.usuario_id
      GROUP BY usuario_nombre
      ORDER BY dias DESC, total DESC
    `);

    const [citasResumen] = await pool.query(`
      SELECT CAST(COUNT(*) AS INTEGER) AS total,
             CAST(COALESCE(SUM(CASE WHEN estado = 'pendiente' THEN 1 ELSE 0 END), 0) AS INTEGER) AS pendientes,
             CAST(COALESCE(SUM(CASE WHEN estado = 'cumplida' THEN 1 ELSE 0 END), 0) AS INTEGER) AS cumplidas,
             CAST(COALESCE(SUM(CASE WHEN estado = 'cancelada' THEN 1 ELSE 0 END), 0) AS INTEGER) AS canceladas,
             CAST(COALESCE(SUM(CASE WHEN fecha >= CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS proximas,
             MAX(fecha) AS ultima_fecha
      FROM citas
      WHERE eliminado_en IS NULL
    `);

    const [citasFechas] = await pool.query(`
      SELECT fecha FROM citas WHERE fecha IS NOT NULL AND eliminado_en IS NULL AND estado IN ('pendiente', 'cumplida') ORDER BY fecha ASC
    `);

    const [accesosResumen] = await pool.query(`
      SELECT CAST(COUNT(*) AS INTEGER) AS total,
             CAST(COALESCE(SUM(CASE WHEN creado_en >= NOW() - INTERVAL '30 days' THEN 1 ELSE 0 END), 0) AS INTEGER) AS ultimos_30,
             CAST(COALESCE(SUM(CASE WHEN DATE(creado_en) = CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS hoy,
             MAX(creado_en) AS ultimo
      FROM accesos_sistema
    `);

    const [accesosRecientes] = await pool.query(`
      SELECT a.id, a.usuario_id, a.usuario, a.nombre_visible, a.rol, a.ip, a.user_agent, a.creado_en,
             COALESCE(u.display_name, u.nombre, u.usuario, a.nombre_visible, a.usuario, 'Sin usuario') AS usuario_nombre
      FROM accesos_sistema a
      LEFT JOIN usuarios u ON u.id = a.usuario_id
      ORDER BY a.creado_en DESC LIMIT 20
    `);

    const [accesosPorUsuario] = await pool.query(`
      SELECT COALESCE(u.display_name, u.nombre, u.usuario, a.nombre_visible, a.usuario, 'Sin usuario') AS usuario_nombre,
             CAST(COUNT(a.id) AS INTEGER) AS total,
             MAX(a.creado_en) AS ultimo
      FROM accesos_sistema a
      LEFT JOIN usuarios u ON u.id = a.usuario_id
      WHERE a.creado_en >= NOW() - INTERVAL '30 days'
      GROUP BY usuario_nombre
      ORDER BY total DESC
    `);

    const promedioDiasPlanes = calcularPromedioDiasEntreFechas(citasFechas.map(r => r.fecha));

    res.json({
      ok: true,
      misiones: {
        resumen: misionesResumen[0] || {},
        recientes: misionesRecientes,
        por_usuario: misionesPorUsuario,
        por_nivel: misionesPorNivel,
        por_dia: misionesPorDia
      },
      calma: {
        resumen: calmaResumen[0] || {},
        por_usuario: calmaPorUsuario
      },
      citas: {
        resumen: { ...(citasResumen[0] || {}), promedio_dias_entre_planes: promedioDiasPlanes }
      },
      accesos: {
        resumen: accesosResumen[0] || {},
        recientes: accesosRecientes,
        por_usuario: accesosPorUsuario
      }
    });
  } catch (err) {
    console.error('Error:', err);
    res.status(500).json({ error: 'Error al cargar panel admin' });
  }
});

router.delete('/admin/completadas/:id', requireAuth, requireAdmin, async (req, res) => {
  // Borrado lógico: la misión cumplida se anula y sus puntos quedan en 0 (se conserva el valor original)
  try {
    const [previa] = await pool.query(
      `SELECT id, evento_id, usuario_id, titulo, puntos, fecha
       FROM misiones_completadas WHERE id = ? AND eliminado_en IS NULL`,
      [req.params.id]
    );
    if (!previa.length) {
      return res.status(404).json({ error: 'Registro de misión no encontrado.' });
    }
    const mc = previa[0];

    await pool.query(`UPDATE misiones_completadas SET eliminado_en = NOW() WHERE id = ?`, [mc.id]);
    await pool.query(
      `UPDATE puntos_conexion
       SET puntos_originales = COALESCE(puntos_originales, puntos), puntos = 0, eliminado_en = NOW()
       WHERE fuente = 'misiones_trigger' AND usuario_id = ? AND referencia_id = ? AND fecha = ?
         AND eliminado_en IS NULL`,
      [mc.usuario_id, mc.evento_id, mc.fecha]
    );
    await pool.query(
      `UPDATE misiones_evidencias SET eliminado_en = NOW() WHERE mision_completada_id = ? AND eliminado_en IS NULL`,
      [mc.id]
    );

    const [progreso] = await pool.query(
      `SELECT CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS total FROM puntos_conexion`
    );

    res.json({
      ok: true,
      anulado: mc,
      progreso: calcularNivelRelacion(progreso[0]?.total || 0)
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al anular misión cumplida' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const [eventoResult] = await pool.query(
      `SELECT id, titulo, tipo, categoria, nivel, duracion, descripcion, COALESCE(modo, 'simple') AS modo, instrucciones, fuente, activo, creado_por, creado_en,
              COALESCE((SELECT CAST(COUNT(*) AS INTEGER) FROM misiones_completadas mc WHERE mc.evento_id = eventos_preguntas.id AND mc.eliminado_en IS NULL), 0) AS completada_total
       FROM eventos_preguntas
       WHERE id = ? AND activo = 1`,
      [req.params.id]
    );

    if (!eventoResult.length) {
      return res.status(404).json({ error: 'Misión no encontrada' });
    }

    const [itemsResult] = await pool.query(
      `SELECT id, evento_id, orden, bloque, tipo_item, contenido
       FROM evento_items
       WHERE evento_id = ? AND activo = 1
       ORDER BY orden ASC, id ASC`,
      [req.params.id]
    );

    res.json({
      ...eventoResult[0],
      puntos: puntosPorNivel(eventoResult[0].nivel),
      items: itemsResult
    });
  } catch (err) {
    res.status(500).json({ error: 'Error al cargar la misión' });
  }
});

// PROTEGIDO DESDE EL BACKEND: Solo cuentas administrativas modifican el catálogo global
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const { titulo, tipo, categoria, nivel, duracion, descripcion, modo, instrucciones, fuente, creado_por, items } = req.body;
  if (!normalizarTexto(titulo) || !normalizarTexto(descripcion)) {
    return res.status(400).json({ error: 'Título y descripción son obligatorios.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const eventoId = generarUuid();
    await conn.query(
      `INSERT INTO eventos_preguntas (id, titulo, tipo, categoria, nivel, duracion, descripcion, modo, instrucciones, fuente, creado_por)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [eventoId, normalizarTexto(titulo), validarTipo(tipo), normalizarTexto(categoria), validarNivel(nivel), normalizarTexto(duracion), normalizarTexto(descripcion), validarModo(modo), normalizarTexto(instrucciones), normalizarTexto(fuente), creado_por || null]
    );
    await guardarItems(conn, eventoId, items);
    await conn.commit();
    res.json({ ok: true, id: eventoId });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Error al guardar la misión' });
  } finally {
    conn.release();
  }
});

// PROTEGIDO DESDE EL BACKEND: Solo cuentas administrativas editan misiones base
router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const { titulo, tipo, categoria, nivel, duracion, descripcion, modo, instrucciones, fuente, items } = req.body;
  if (!normalizarTexto(titulo) || !normalizarTexto(descripcion)) {
    return res.status(400).json({ error: 'Título y descripción son obligatorios.' });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      `UPDATE eventos_preguntas
       SET titulo = ?, tipo = ?, categoria = ?, nivel = ?, duracion = ?, descripcion = ?, modo = ?, instrucciones = ?, fuente = ?
       WHERE id = ?`,
      [normalizarTexto(titulo), validarTipo(tipo), normalizarTexto(categoria), validarNivel(nivel), normalizarTexto(duracion), normalizarTexto(descripcion), validarModo(modo), normalizarTexto(instrucciones), normalizarTexto(fuente), req.params.id]
    );
    if (!result.affectedRows) {
      await conn.rollback();
      return res.status(404).json({ error: 'Misión no encontrada' });
    }
    await guardarItems(conn, req.params.id, items);
    await conn.commit();
    res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ error: 'Error al actualizar la misión' });
  } finally {
    conn.release();
  }
});

// PROTEGIDO DESDE EL BACKEND: Solo cuentas administrativas eliminan del catálogo
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const [result] = await pool.query(
      `UPDATE eventos_preguntas SET activo = 0 WHERE id = ?`,
      [req.params.id]
    );
    if (!result.affectedRows) {
      return res.status(404).json({ error: 'Misión no encontrada' });
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar la misión' });
  }
});

module.exports = router;