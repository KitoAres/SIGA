const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const V = require('../utils/validaciones');

// Validación de un bloque de disponibilidad: no se aceptan fechas/horas pasadas
function validarDisponibilidad(b) {
  const fecha = V.texto(b.fecha);
  const inicio = V.texto(b.hora_inicio).slice(0, 5);
  const fin = V.texto(b.hora_fin).slice(0, 5);

  return V.primero(
    V.fechaNoPasada(fecha, 'La fecha'),
    V.esHoraValida(inicio) ? null : 'La hora de inicio no es válida.',
    V.esHoraValida(fin) ? null : 'La hora de fin no es válida.',
    inicio >= fin ? 'La hora de inicio debe ser menor que la hora de fin.' : null,
    fecha === V.hoyISO() && fin <= V.ahoraHHMM() ? 'Ese horario de hoy ya pasó. Elige una hora de fin posterior a la actual.' : null,
    V.opcionalMax(b.lugar, 'El lugar', 150),
    V.opcionalMax(b.mensaje, 'El mensaje', 300)
  );
}

const {
  enviarEmail,
  registrarNotificacionSiNoExiste,
  htmlBase,
  escapeHtml
} = require('../utils/email');

async function obtenerUsuario(usuario_id) {
  const r = await pool.query(
    'SELECT id, usuario, nombre, rol, pareja_id FROM usuarios WHERE id=$1',
    [usuario_id]
  );
  return r.rows[0] || null;
}

async function columnaExiste(tabla, columna) {
  const r = await pool.query(
    `SELECT COUNT(*) AS existe
     FROM information_schema.columns
     WHERE table_schema = current_schema()
       AND table_name = $1
       AND column_name = $2`,
    [tabla, columna]
  );
  return Number(r.rows[0]?.existe || 0) > 0;
}

function normalizarFecha(value) {
  if (!value) return '';
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  return String(value).slice(0, 10);
}

function normalizarHora(value) {
  if (!value) return '';
  return String(value).slice(0, 5);
}

async function notificarMatchesPorEmail(coincidencias) {
  try {
    const matches = (coincidencias || []).filter(c => c.hay_coincidencia);

    for (const m of matches) {
      const fecha = normalizarFecha(m.fecha);
      const inicio = normalizarHora(m.inicio_coincidencia);
      const fin = normalizarHora(m.fin_coincidencia);

      if (!fecha || !inicio || !fin) continue;

      const clave = `match_tiempo_${fecha}_${inicio}_${fin}`;
      const asunto = 'SIGA encontró un match de tiempo ✨';

      const registro = await registrarNotificacionSiNoExiste(pool, {
        tipo: 'match_tiempo',
        clave,
        usuario_id: null,
        enviado_a: process.env.EMAIL_MATCH_TO || process.env.EMAIL_TO,
        asunto
      });

      if (!registro.nuevo) continue;

      await enviarEmail({
        to: process.env.EMAIL_MATCH_TO || process.env.EMAIL_TO,
        subject: asunto,
        html: htmlBase({
          titulo: 'SIGA encontró un match de tiempo ✨',
          cuerpo: `
            <p>Hay una coincidencia para verse.</p>
            <p><strong>Fecha:</strong> ${escapeHtml(fecha)}</p>
            <p><strong>Hora:</strong> ${escapeHtml(inicio)} — ${escapeHtml(fin)}</p>
            <p>Entra a SIGA para revisar los detalles.</p>
          `
        }),
        text: `SIGA encontró un match de tiempo. Fecha: ${fecha}. Hora: ${inicio} — ${fin}.`
      });
    }
  } catch (err) {
    console.error('No se pudo enviar email de match:', err);
  }
}

// GET /api/tiempo/disponibilidad
router.get('/disponibilidad', requireAuth, async (req, res) => {
  const usuario_id = req.user.id;

  try {
    const usuario = await obtenerUsuario(usuario_id);

    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado'
      });
    }

    let r;

    if (usuario.rol === 'admin') {
      r = await pool.query(`
        SELECT
          td.*,
          u.nombre,
          u.usuario,
          u.rol,
          COALESCE(u.display_name,u.nombre,u.usuario) AS display_name,
          COALESCE(u.color_perfil,'#22d3ee') AS color_perfil
        FROM tiempo_disponibilidad td
        JOIN usuarios u ON u.id=td.usuario_id
        WHERE td.eliminado_en IS NULL
        ORDER BY td.fecha ASC, td.hora_inicio ASC
      `);
    } else {
      r = await pool.query(`
        SELECT
          td.*,
          u.nombre,
          u.usuario,
          u.rol,
          COALESCE(u.display_name,u.nombre,u.usuario) AS display_name,
          COALESCE(u.color_perfil,'#22d3ee') AS color_perfil
        FROM tiempo_disponibilidad td
        JOIN usuarios u ON u.id=td.usuario_id
        WHERE td.usuario_id=$1 AND td.eliminado_en IS NULL
        ORDER BY td.fecha ASC, td.hora_inicio ASC
      `, [usuario_id]);
    }

    res.json(r.rows);

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

// POST /api/tiempo/disponibilidad
router.post('/disponibilidad', requireAuth, async (req, res) => {
  const usuario_id = req.user.id;
  const {
    fecha,
    hora_inicio,
    hora_fin,
    mensaje,
    lugar
  } = req.body;

  if (!fecha || !hora_inicio || !hora_fin) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios'
    });
  }

  const errorValidacion = validarDisponibilidad(req.body);
  if (errorValidacion) {
    return res.status(400).json({ error: errorValidacion });
  }

  try {
    const tieneLugar = await columnaExiste('tiempo_disponibilidad', 'lugar');

    const r = tieneLugar
      ? await pool.query(
          `INSERT INTO tiempo_disponibilidad
            (usuario_id,fecha,hora_inicio,hora_fin,lugar,mensaje)
           VALUES($1,$2,$3,$4,$5,$6)`,
          [
            usuario_id,
            fecha,
            hora_inicio,
            hora_fin,
            lugar || null,
            mensaje || null
          ]
        )
      : await pool.query(
          `INSERT INTO tiempo_disponibilidad
            (usuario_id,fecha,hora_inicio,hora_fin,mensaje)
           VALUES($1,$2,$3,$4,$5)`,
          [
            usuario_id,
            fecha,
            hora_inicio,
            hora_fin,
            mensaje || null
          ]
        );

    const insertedId = r.rows?.[0]?.id || r.insertId;

    res.json({
      id: insertedId,
      usuario_id,
      fecha,
      hora_inicio,
      hora_fin,
      lugar: lugar || null,
      mensaje: mensaje || null
    });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

// PUT /api/tiempo/disponibilidad/:id
router.put('/disponibilidad/:id', requireAuth, async (req, res) => {
  const usuario_id = req.user.id;
  const {
    fecha,
    hora_inicio,
    hora_fin,
    mensaje,
    lugar
  } = req.body;

  if (!fecha || !hora_inicio || !hora_fin) {
    return res.status(400).json({
      error: 'Faltan campos obligatorios'
    });
  }

  const errorValidacion = validarDisponibilidad(req.body);
  if (errorValidacion) {
    return res.status(400).json({ error: errorValidacion });
  }

  try {
    const usuario = await obtenerUsuario(usuario_id);

    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado'
      });
    }

    const tieneLugar = await columnaExiste('tiempo_disponibilidad', 'lugar');

    let r;

    if (tieneLugar) {
      r = usuario.rol === 'admin'
        ? await pool.query(
            `UPDATE tiempo_disponibilidad
             SET fecha=$1,hora_inicio=$2,hora_fin=$3,lugar=$4,mensaje=$5
             WHERE id=$6 AND eliminado_en IS NULL`,
            [
              fecha,
              hora_inicio,
              hora_fin,
              lugar || null,
              mensaje || null,
              req.params.id
            ]
          )
        : await pool.query(
            `UPDATE tiempo_disponibilidad
             SET fecha=$1,hora_inicio=$2,hora_fin=$3,lugar=$4,mensaje=$5
             WHERE id=$6 AND usuario_id=$7 AND eliminado_en IS NULL`,
            [
              fecha,
              hora_inicio,
              hora_fin,
              lugar || null,
              mensaje || null,
              req.params.id,
              usuario_id
            ]
          );
    } else {
      r = usuario.rol === 'admin'
        ? await pool.query(
            `UPDATE tiempo_disponibilidad
             SET fecha=$1,hora_inicio=$2,hora_fin=$3,mensaje=$4
             WHERE id=$5 AND eliminado_en IS NULL`,
            [
              fecha,
              hora_inicio,
              hora_fin,
              mensaje || null,
              req.params.id
            ]
          )
        : await pool.query(
            `UPDATE tiempo_disponibilidad
             SET fecha=$1,hora_inicio=$2,hora_fin=$3,mensaje=$4
             WHERE id=$5 AND usuario_id=$6 AND eliminado_en IS NULL`,
            [
              fecha,
              hora_inicio,
              hora_fin,
              mensaje || null,
              req.params.id,
              usuario_id
            ]
          );
    }

    const afectados = r.rowCount ?? r.affectedRows ?? 0;
    if (afectados === 0) {
      return res.status(403).json({
        error: 'Sin permiso o registro inexistente'
      });
    }

    res.json({
      ok: true
    });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

// DELETE /api/tiempo/disponibilidad/:id
router.delete('/disponibilidad/:id', requireAuth, async (req, res) => {
  const usuario_id = req.user.id;

  try {
    const usuario = await obtenerUsuario(usuario_id);

    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado'
      });
    }

    const r = usuario.rol === 'admin'
      ? await pool.query(
          'UPDATE tiempo_disponibilidad SET eliminado_en = NOW() WHERE id=$1 AND eliminado_en IS NULL',
          [req.params.id]
        )
      : await pool.query(
          'UPDATE tiempo_disponibilidad SET eliminado_en = NOW() WHERE id=$1 AND usuario_id=$2 AND eliminado_en IS NULL',
          [req.params.id, usuario_id]
        );

    const afectados = r.rowCount ?? r.affectedRows ?? 0;
    if (afectados === 0) {
      return res.status(403).json({
        error: 'Sin permiso o registro inexistente'
      });
    }

    res.json({
      ok: true
    });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

// GET /api/tiempo/coincidencias
router.get('/coincidencias', requireAuth, async (req, res) => {
  const usuario_id = req.user.id;

  try {
    const usuario = await obtenerUsuario(usuario_id);

    if (!usuario) {
      return res.status(404).json({
        error: 'Usuario no encontrado'
      });
    }

    const tieneLugar = await columnaExiste('tiempo_disponibilidad', 'lugar');
    const vigente = `(a.fecha + LEAST(a.hora_fin, b.hora_fin)) >= LOCALTIMESTAMP`;

    if (usuario.rol === 'admin') {
      const ur = await pool.query(
        `SELECT id FROM usuarios WHERE pareja_id IS NOT NULL ORDER BY id ASC LIMIT 2`
      );

      const userA = ur.rows[0];
      const userB = ur.rows[1];

      if (!userA || !userB) {
        return res.json({
          coincidencias: [],
          sin_par: true
        });
      }

      const r = await pool.query(
        `SELECT
            a.fecha,
            a.hora_inicio AS yo_inicio,
            a.hora_fin AS yo_fin,
            ${tieneLugar ? 'a.lugar AS yo_lugar,' : 'NULL AS yo_lugar,'}
            a.mensaje AS yo_mensaje,
            b.hora_inicio AS ella_inicio,
            b.hora_fin AS ella_fin,
            ${tieneLugar ? 'b.lugar AS ella_lugar,' : 'NULL AS ella_lugar,'}
            b.mensaje AS ella_mensaje,
            GREATEST(a.hora_inicio,b.hora_inicio) AS inicio_coincidencia,
            LEAST(a.hora_fin,b.hora_fin) AS fin_coincidencia
         FROM tiempo_disponibilidad a
         JOIN tiempo_disponibilidad b
           ON a.fecha=b.fecha
          AND a.usuario_id=$1
          AND b.usuario_id=$2
         WHERE GREATEST(a.hora_inicio,b.hora_inicio)<LEAST(a.hora_fin,b.hora_fin)
         AND a.eliminado_en IS NULL AND b.eliminado_en IS NULL
         AND ${vigente}
         ORDER BY a.fecha ASC,inicio_coincidencia ASC`,
        [userA.id, userB.id]
      );

      const coincidencias = r.rows.map(x => ({
        fecha: x.fecha,
        hay_coincidencia: true,
        inicio_coincidencia: x.inicio_coincidencia,
        fin_coincidencia: x.fin_coincidencia,
        yo: {
          hora_inicio: x.yo_inicio,
          hora_fin: x.yo_fin,
          lugar: x.yo_lugar,
          mensaje: x.yo_mensaje
        },
        ella: {
          hora_inicio: x.ella_inicio,
          hora_fin: x.ella_fin,
          lugar: x.ella_lugar,
          mensaje: x.ella_mensaje
        }
      }));

      await notificarMatchesPorEmail(coincidencias);

      return res.json({
        coincidencias
      });
    }

    if (!usuario.pareja_id) {
      return res.json({
        coincidencias: [],
        sin_par: true
      });
    }

    const otro_id = usuario.pareja_id;

    const r = await pool.query(
      `SELECT
          a.fecha,

          a.hora_inicio AS mi_inicio,
          a.hora_fin AS mi_fin,
          ${tieneLugar ? 'a.lugar AS mi_lugar,' : 'NULL AS mi_lugar,'}
          a.mensaje AS mi_mensaje,

          b.hora_inicio AS otro_inicio,
          b.hora_fin AS otro_fin,
          ${tieneLugar ? 'b.lugar AS otro_lugar,' : 'NULL AS otro_lugar,'}
          b.mensaje AS otro_mensaje,

          GREATEST(a.hora_inicio,b.hora_inicio) AS inicio_coincidencia,
          LEAST(a.hora_fin,b.hora_fin) AS fin_coincidencia
       FROM tiempo_disponibilidad a
       JOIN tiempo_disponibilidad b
         ON a.fecha=b.fecha
        AND a.usuario_id=$1
        AND b.usuario_id=$2
       WHERE GREATEST(a.hora_inicio,b.hora_inicio)<LEAST(a.hora_fin,b.hora_fin)
       AND a.eliminado_en IS NULL AND b.eliminado_en IS NULL
       AND ${vigente}
       ORDER BY a.fecha ASC,inicio_coincidencia ASC`,
      [usuario_id, otro_id]
    );

    const coincidencias = r.rows.map(x => ({
      fecha: x.fecha,
      hay_coincidencia: true,
      inicio_coincidencia: x.inicio_coincidencia,
      fin_coincidencia: x.fin_coincidencia,

      mi_disponibilidad: {
        hora_inicio: x.mi_inicio,
        hora_fin: x.mi_fin,
        lugar: x.mi_lugar,
        mensaje: x.mi_mensaje
      },

      otra_disponibilidad: {
        hora_inicio: x.otro_inicio,
        hora_fin: x.otro_fin,
        lugar: x.otro_lugar,
        mensaje: x.otro_mensaje
      }
    }));

    await notificarMatchesPorEmail(coincidencias);

    res.json({
      coincidencias
    });

  } catch (err) {
    res.status(500).json({
      error: err.message
    });
  }
});

module.exports = router;