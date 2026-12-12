/* SIGA — routes/cartas.js (validaciones + borrado lógico) */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const V = require('../utils/validaciones');

const FILTRO_PAREJA = `(usuario_id = $1 OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1))`;

function validarCarta(b) {
  return V.primero(
    V.opcionalMax(b.titulo, 'El título', 255),
    V.requerido(b.contenido, 'El contenido de la carta', { min: 10, max: 20000 }),
    V.fechaOpcional(b.fecha, 'La fecha')
  );
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT id, titulo, fecha, creado_en FROM cartas
      WHERE ${FILTRO_PAREJA} AND eliminado_en IS NULL
      ORDER BY creado_en DESC
    `, [req.user.id]);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT * FROM cartas
      WHERE id = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}
    `, [req.user.id, req.params.id]);
    res.json(result.rows[0] || null);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', requireAuth, async (req, res) => {
  const b = req.body || {};
  const error = validarCarta(b);
  if (error) return res.status(400).json({ error });

  const id = crypto.randomUUID();
  try {
    await pool.query(
      'INSERT INTO cartas (id, titulo, contenido, fecha, usuario_id) VALUES ($1, $2, $3, $4, $5)',
      [id, V.texto(b.titulo) || 'Sin título', V.texto(b.contenido), V.texto(b.fecha) || null, req.user.id]
    );
    res.json({ ok: true, id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  const b = req.body || {};
  const error = validarCarta(b);
  if (error) return res.status(400).json({ error });

  try {
    const result = await pool.query(
      `UPDATE cartas SET titulo = $2, contenido = $3, fecha = $4
       WHERE id = $5 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [req.user.id, V.texto(b.titulo) || 'Sin título', V.texto(b.contenido), V.texto(b.fecha) || null, req.params.id]
    );
    const afectados = result.rowCount ?? result.affectedRows ?? 0;
    if (afectados === 0) return res.status(404).json({ error: 'No encontrado o sin permisos' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Borrado lógico
router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE cartas SET eliminado_en = NOW()
       WHERE id = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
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
