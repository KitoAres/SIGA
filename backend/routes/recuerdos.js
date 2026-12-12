/* ======================================================
   SIGA — routes/recuerdos.js
   Recuerdos compartidos (incluye las fotos de evidencia
   de misiones cumplidas). Validaciones + borrado lógico.
   ====================================================== */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const V = require('../utils/validaciones');

const FILTRO_PAREJA = `(r.usuario_id = $1 OR r.usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1))`;

function validarRecuerdo(b) {
  const imagen = V.texto(b.imagen_url);
  return V.primero(
    V.requerido(b.titulo, 'El título', { min: 2, max: 200 }),
    V.opcionalMax(b.descripcion, 'La descripción', 3000),
    V.fechaNoFutura(b.fecha, 'La fecha del recuerdo'),
    imagen && !imagen.startsWith('data:image/') ? V.urlOpcional(imagen, 'La URL de imagen') : null,
    V.urlOpcional(b.enlace_url, 'La URL especial')
  );
}

function limpiarImagen(valor) {
  const v = V.texto(valor);
  // Las fotos de misiones se sirven desde misiones_evidencias; no se duplican aquí
  if (!v || v.startsWith('data:image/')) return null;
  return v;
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.id, r.titulo, r.descripcion, r.fecha,
             COALESCE(r.imagen_url, ev.imagen_base64) AS imagen_url,
             r.enlace_url, r.origen, r.evidencia_id, r.usuario_id
      FROM recuerdos r
      LEFT JOIN misiones_evidencias ev ON ev.id = r.evidencia_id AND ev.eliminado_en IS NULL
      WHERE ${FILTRO_PAREJA}
        AND r.eliminado_en IS NULL
      ORDER BY (r.fecha IS NULL) ASC, r.fecha DESC, r.id DESC
    `, [req.user.id]);

    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const b = req.body || {};
  const error = validarRecuerdo(b);
  if (error) return res.status(400).json({ error });

  const id = crypto.randomUUID();
  try {
    await pool.query(
      `INSERT INTO recuerdos (id, titulo, descripcion, fecha, imagen_url, enlace_url, usuario_id, origen)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'manual')`,
      [id, V.texto(b.titulo), V.texto(b.descripcion) || null, V.texto(b.fecha) || null,
       limpiarImagen(b.imagen_url), V.texto(b.enlace_url) || null, req.user.id]
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  const b = req.body || {};
  const error = validarRecuerdo(b);
  if (error) return res.status(400).json({ error });

  try {
    const result = await pool.query(
      `UPDATE recuerdos r
       SET titulo = $2, descripcion = $3, fecha = $4, imagen_url = $5, enlace_url = $6
       WHERE r.id = $7 AND r.eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [req.user.id, V.texto(b.titulo), V.texto(b.descripcion) || null, V.texto(b.fecha) || null,
       limpiarImagen(b.imagen_url), V.texto(b.enlace_url) || null, req.params.id]
    );

    const afectados = result.rowCount ?? result.affectedRows ?? 0;
    if (afectados === 0) return res.status(404).json({ error: 'No encontrado o sin permisos' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Borrado lógico: el recuerdo se oculta pero sigue en la base de datos
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE recuerdos r SET eliminado_en = NOW()
       WHERE r.id = $2 AND r.eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [req.user.id, req.params.id]
    );

    const afectados = result.rowCount ?? result.affectedRows ?? 0;
    if (afectados === 0) return res.status(404).json({ error: 'No encontrado o sin permisos' });
    res.json({ ok: true, ocultado: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
