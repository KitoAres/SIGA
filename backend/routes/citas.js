/* ======================================================
   SIGA — routes/citas.js
   Planes / citas de la pareja + Buzón de solicitudes.
   ====================================================== */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const V = require('../utils/validaciones');

const ESTADOS_CITA = ['pendiente', 'cumplida', 'cancelada'];
const FILTRO_PAREJA = `(usuario_id::text = $1 OR usuario_id::text = (SELECT pareja_id::text FROM usuarios WHERE id::text = $1))`;

function fechaISO(valor) {
  if (!valor) return '';
  if (valor instanceof Date) {
    const y = valor.getFullYear();
    const m = String(valor.getMonth() + 1).padStart(2, '0');
    const d = String(valor.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(valor).slice(0, 10);
}

function validarCita(b, previo = null) {
  const estado = V.texto(b.estado) || 'pendiente';
  const fecha = V.texto(b.fecha);
  const hora = V.texto(b.hora);

  const base = V.primero(
    V.requerido(b.titulo, 'El título', { min: 2, max: 200 }),
    V.opcionalMax(b.lugar, 'El lugar', 200),
    V.opcionalMax(b.descripcion, 'La descripción', 3000),
    V.enLista(estado, ESTADOS_CITA, 'El estado'),
    V.fechaOpcional(fecha, 'La fecha'),
    hora && !V.esHoraValida(hora) ? 'La hora no tiene un formato válido (HH:MM).' : null
  );
  if (base) return base;

  if (fecha && estado === 'pendiente') {
    const fechaPrevia = previo && previo.fecha ? fechaISO(previo.fecha) : null;
    if (fecha < V.hoyISO()) {
      return fechaPrevia === fecha
        ? 'Este plan quedó en el pasado. Cambia la fecha o márcalo como cumplido o cancelado.'
        : 'No puedes agendar un plan en una fecha pasada.';
    }
    if (hora) {
      const err = V.momentoNoPasado(fecha, hora, 'El horario del plan');
      if (err) return err;
    }
  }

  if (fecha && estado === 'cumplida' && fecha > V.hoyISO()) {
    return 'No puedes marcar como cumplido un plan con fecha futura.';
  }

  return null;
}

// ── PLANES / CITAS ───────────────────────────────────────────
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, titulo, lugar, descripcion, fecha, hora, estado, usuario_id, propuesta_id
      FROM citas
      WHERE ${FILTRO_PAREJA} AND eliminado_en IS NULL
      ORDER BY (fecha IS NULL) ASC, fecha ASC, hora ASC
    `, [String(req.user.id)]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const b = req.body || {};
  const error = validarCita(b);
  if (error) return res.status(400).json({ error });

  const id = crypto.randomUUID();
  try {
    await pool.query(
      `INSERT INTO citas (id, titulo, lugar, descripcion, fecha, hora, estado, usuario_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        id,
        V.texto(b.titulo),
        V.texto(b.lugar) || null,
        V.texto(b.descripcion) || null,
        V.texto(b.fecha) || null,
        V.texto(b.hora) || null,
        V.texto(b.estado) || 'pendiente',
        String(req.user.id)
      ]
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  const b = req.body || {};
  try {
    const previoRes = await pool.query(
      `SELECT * FROM citas WHERE id::text = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [String(req.user.id), String(req.params.id)]
    );
    const previo = previoRes.rows[0];
    if (!previo) return res.status(404).json({ error: 'No encontrado o sin permisos' });

    // Permite actualizar solo el estado (ej. { estado: 'cumplida' }) sin perder título ni fecha
    const datos = {
      titulo: b.titulo !== undefined ? b.titulo : previo.titulo,
      lugar: b.lugar !== undefined ? b.lugar : previo.lugar,
      descripcion: b.descripcion !== undefined ? b.descripcion : previo.descripcion,
      fecha: b.fecha !== undefined ? b.fecha : fechaISO(previo.fecha),
      hora: b.hora !== undefined ? b.hora : (previo.hora ? String(previo.hora).slice(0, 5) : ''),
      estado: b.estado !== undefined ? b.estado : previo.estado
    };

    const error = validarCita(datos, previo);
    if (error) return res.status(400).json({ error });

    await pool.query(
      `UPDATE citas
       SET titulo = $2, lugar = $3, descripcion = $4, fecha = $5, hora = $6, estado = $7
       WHERE id::text = $8 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [
        String(req.user.id),
        V.texto(datos.titulo),
        V.texto(datos.lugar) || null,
        V.texto(datos.descripcion) || null,
        V.texto(datos.fecha) || null,
        V.texto(datos.hora) || null,
        V.texto(datos.estado) || 'pendiente',
        String(req.params.id)
      ]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Borrado lógico
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE citas SET eliminado_en = NOW()
       WHERE id::text = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [String(req.user.id), String(req.params.id)]
    );
    const afectados = result.rowCount ?? result.affectedRows ?? 0;
    if (afectados === 0) return res.status(404).json({ error: 'No encontrado o sin permisos' });
    res.json({ ok: true, ocultado: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// =========================================================
// BUZÓN DE SOLICITUDES DE CITAS (aislado por pareja)
// =========================================================

async function obtenerParejaActiva(usuarioId) {
  const r = await pool.query(
    `SELECT p.id, COALESCE(p.display_name, p.nombre, p.usuario) AS nombre
     FROM usuarios u
     JOIN usuarios p ON p.id::text = u.pareja_id::text
     WHERE u.id::text = $1
       AND p.activo::text IN ('1', 'true', 't')
       AND p.eliminado_en IS NULL`,
    [String(usuarioId)]
  );
  return r.rows[0] || null;
}

async function obtenerPropuesta(id, usuarioId) {
  const uid = String(usuarioId);
  const r = await pool.query(
    `SELECT * FROM siga_propuestas_citas
     WHERE id::text = $1 AND eliminado_en IS NULL
       AND (remitente_id::text = $2 OR destinatario_id::text = $2)`,
    [String(id), uid]
  );
  return r.rows[0] || null;
}

async function listarPropuestasHandler(req, res) {
  const uid = String(req.user.id);
  try {
    await pool.query(
      `UPDATE siga_propuestas_citas
       SET estado = 'vencida'
       WHERE estado IN ('pendiente', 'reagendada')
         AND fecha IS NOT NULL
         AND fecha::text < $1
         AND (remitente_id::text = $2 OR destinatario_id::text = $2)`,
      [V.hoyISO(), uid]
    );

    const result = await pool.query(`
      SELECT p.id, p.remitente_id, p.destinatario_id, p.turno_de, p.titulo, p.descripcion,
             p.lugar, p.fecha, p.hora, p.estado, p.ultimo_mensaje, p.cita_id, p.creado_en,
             COALESCE(r.display_name, r.nombre, r.usuario) AS remitente_nombre,
             COALESCE(d.display_name, d.nombre, d.usuario) AS destinatario_nombre
      FROM siga_propuestas_citas p
      LEFT JOIN usuarios r ON r.id::text = p.remitente_id::text
      LEFT JOIN usuarios d ON d.id::text = p.destinatario_id::text
      WHERE (p.remitente_id::text = $1 OR p.destinatario_id::text = $1)
        AND p.eliminado_en IS NULL
      ORDER BY CASE WHEN p.estado IN ('pendiente', 'reagendada') THEN 0 ELSE 1 END,
               p.creado_en DESC
      LIMIT 50
    `, [uid]);

    const pareja = await obtenerParejaActiva(uid);

    const items = result.rows.map(p => ({
      ...p,
      fecha: fechaISO(p.fecha),
      hora: p.hora ? String(p.hora).slice(0, 5) : null,
      soy_remitente: String(p.remitente_id) === uid,
      puedo_responder: ['pendiente', 'reagendada'].includes(p.estado) && String(p.turno_de) === uid,
      puedo_cancelar: ['pendiente', 'reagendada'].includes(p.estado) && String(p.turno_de) !== uid
    }));

    res.json({ ok: true, tiene_pareja: !!pareja, pareja, propuestas: items });
  } catch (err) {
    console.error('Error buzón GET:', err);
    res.status(500).json({ ok: false, error: 'No se pudo cargar el buzón: ' + err.message });
  }
}

async function crearPropuestaHandler(req, res) {
  const { titulo, descripcion, lugar, fecha, hora } = req.body || {};
  const uid = String(req.user.id);

  const error = V.primero(
    V.requerido(titulo, 'El título de la propuesta', { min: 2, max: 200 }),
    V.opcionalMax(descripcion, 'Los detalles', 1000),
    V.opcionalMax(lugar, 'El lugar', 200),
    V.momentoNoPasado(fecha, hora, 'La fecha y hora propuestas')
  );
  if (error) return res.status(400).json({ ok: false, error });

  try {
    const pareja = await obtenerParejaActiva(uid);
    if (!pareja) {
      return res.status(400).json({ ok: false, error: 'Necesitas estar vinculado con tu pareja para enviar propuestas.' });
    }

    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO siga_propuestas_citas
        (id, remitente_id, destinatario_id, turno_de, titulo, descripcion, lugar, fecha, hora, estado)
       VALUES ($1, $2, $3, $3, $4, $5, $6, $7, $8, 'pendiente')`,
      [
        id,
        uid,
        String(pareja.id),
        V.texto(titulo),
        V.texto(descripcion) || null,
        V.texto(lugar) || null,
        V.texto(fecha),
        V.texto(hora).slice(0, 5)
      ]
    );

    const propuesta = await obtenerPropuesta(id, uid);
    res.json({ ok: true, propuesta });
  } catch (err) {
    console.error('Error buzón POST:', err);
    res.status(500).json({ ok: false, error: 'No se pudo enviar la propuesta: ' + err.message });
  }
}

// Soporta tanto /api/citas/propuestas como /api/citas/propuestas/todas y /nueva
router.get('/propuestas', requireAuth, listarPropuestasHandler);
router.get('/propuestas/todas', requireAuth, listarPropuestasHandler);
router.post('/propuestas', requireAuth, crearPropuestaHandler);
router.post('/propuestas/nueva', requireAuth, crearPropuestaHandler);

// 3. Responder (aceptada / rechazada / reagendada)
router.put('/propuestas/:id/responder', requireAuth, async (req, res) => {
  const { estado, fecha, hora, mensaje } = req.body || {};
  const uid = String(req.user.id);

  const errBase = V.primero(
    V.enLista(estado, ['aceptada', 'rechazada', 'reagendada'], 'La respuesta'),
    V.opcionalMax(mensaje, 'El mensaje', 500)
  );
  if (errBase) return res.status(400).json({ ok: false, error: errBase });

  try {
    const p = await obtenerPropuesta(req.params.id, uid);
    if (!p) return res.status(404).json({ ok: false, error: 'Propuesta no encontrada.' });

    if (!['pendiente', 'reagendada'].includes(p.estado)) {
      return res.status(409).json({ ok: false, error: `Esta propuesta ya fue ${p.estado}.` });
    }
    if (String(p.turno_de) !== uid) {
      return res.status(403).json({ ok: false, error: 'Estás esperando la respuesta de tu pareja; no puedes responder tu propia propuesta.' });
    }

    const mensajeLimpio = V.texto(mensaje) || null;
    const otro = String(p.remitente_id) === uid ? String(p.destinatario_id) : String(p.remitente_id);

    if (estado === 'reagendada') {
      const errFecha = V.momentoNoPasado(fecha, hora, 'La nueva fecha y hora');
      if (errFecha) return res.status(400).json({ ok: false, error: errFecha });

      await pool.query(
        `UPDATE siga_propuestas_citas
         SET estado = 'reagendada', fecha = $1, hora = $2, ultimo_mensaje = $3,
             respondido_por = $4, turno_de = $5
         WHERE id::text = $6`,
        [V.texto(fecha), V.texto(hora).slice(0, 5), mensajeLimpio, uid, otro, String(p.id)]
      );
    } else if (estado === 'aceptada') {
      const fechaProp = fechaISO(p.fecha);
      const horaProp = p.hora ? String(p.hora).slice(0, 5) : '';
      const errFecha = V.momentoNoPasado(fechaProp, horaProp, 'La fecha propuesta');
      if (errFecha) {
        return res.status(400).json({ ok: false, error: errFecha + ' Puedes reagendarla en lugar de aceptarla.' });
      }

      const citaId = crypto.randomUUID();
      const descripcion = [p.descripcion, mensajeLimpio ? `Mensaje: ${mensajeLimpio}` : null]
        .filter(Boolean).join('\n\n') || null;

      await pool.query(
        `INSERT INTO citas (id, titulo, lugar, descripcion, fecha, hora, estado, usuario_id, propuesta_id)
         VALUES ($1, $2, $3, $4, $5, $6, 'pendiente', $7, $8)`,
        [citaId, p.titulo, p.lugar || null, descripcion, fechaProp, horaProp, String(p.remitente_id), String(p.id)]
      );
      await pool.query(
        `UPDATE siga_propuestas_citas
         SET estado = 'aceptada', ultimo_mensaje = $1, respondido_por = $2, cita_id = $3, turno_de = NULL
         WHERE id::text = $4`,
        [mensajeLimpio, uid, citaId, String(p.id)]
      );
    } else {
      await pool.query(
        `UPDATE siga_propuestas_citas
         SET estado = 'rechazada', ultimo_mensaje = $1, respondido_por = $2, turno_de = NULL
         WHERE id::text = $3`,
        [mensajeLimpio, uid, String(p.id)]
      );
    }

    const propuesta = await obtenerPropuesta(p.id, uid);
    res.json({ ok: true, propuesta });
  } catch (err) {
    console.error('Error buzón responder:', err);
    res.status(500).json({ ok: false, error: 'No se pudo responder la propuesta: ' + err.message });
  }
});

// 4. Cancelar una propuesta propia que aún espera respuesta
router.put('/propuestas/:id/cancelar', requireAuth, async (req, res) => {
  const uid = String(req.user.id);
  try {
    const p = await obtenerPropuesta(req.params.id, uid);
    if (!p) return res.status(404).json({ ok: false, error: 'Propuesta no encontrada.' });
    if (!['pendiente', 'reagendada'].includes(p.estado)) {
      return res.status(409).json({ ok: false, error: `Esta propuesta ya fue ${p.estado}.` });
    }
    if (String(p.turno_de) === uid) {
      return res.status(403).json({ ok: false, error: 'Te toca responder esta propuesta: acéptala, recházala o reagéndala.' });
    }

    await pool.query(
      `UPDATE siga_propuestas_citas
       SET estado = 'cancelada', respondido_por = $1, turno_de = NULL
       WHERE id::text = $2`,
      [uid, String(p.id)]
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: 'No se pudo cancelar la propuesta: ' + err.message });
  }
});

module.exports = router;
