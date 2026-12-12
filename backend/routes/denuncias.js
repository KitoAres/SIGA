/* ======================================================
   SIGA — routes/denuncias.js
   Denuncia protocolar desde "Mi cuenta". Llega al panel
   del administrador para su revisión y gestión.
   ====================================================== */
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const V = require('../utils/validaciones');

const CATEGORIAS = [
  'violencia_psicologica',
  'violencia_fisica',
  'acoso_o_control',
  'amenazas',
  'contenido_inapropiado',
  'suplantacion_o_cuenta',
  'otro'
];

// Las categorías graves entran con prioridad alta automáticamente
const CATEGORIAS_ALTA = ['violencia_fisica', 'amenazas', 'violencia_psicologica'];

// POST /api/denuncias  → registrar una denuncia
router.post('/', requireAuth, async (req, res) => {
  const { categoria, descripcion, fecha_incidente, denunciar_pareja } = req.body || {};

  const error = V.primero(
    V.enLista(categoria, CATEGORIAS, 'La categoría'),
    V.requerido(descripcion, 'La descripción de los hechos', { min: 20, max: 3000 }),
    V.fechaNoFutura(fecha_incidente, 'La fecha del incidente')
  );
  if (error) return res.status(400).json({ ok: false, error });

  try {
    // Límite anti-abuso: máximo 5 denuncias por día por usuario
    const recientes = await pool.query(
      `SELECT COUNT(*) AS total FROM denuncias
       WHERE denunciante_id = $1 AND creado_en >= NOW() - INTERVAL '1 day'`,
      [req.user.id]
    );
    if (Number(recientes.rows[0]?.total || 0) >= 5) {
      return res.status(429).json({ ok: false, error: 'Ya registraste varias denuncias hoy. El administrador las revisará pronto.' });
    }

    const denunciadoId = denunciar_pareja && req.user.pareja_id ? req.user.pareja_id : null;
    const id = crypto.randomUUID();

    await pool.query(
      `INSERT INTO denuncias
        (id, denunciante_id, denunciado_id, categoria, descripcion, fecha_incidente, estado, prioridad)
       VALUES ($1, $2, $3, $4, $5, $6, 'pendiente', $7)`,
      [
        id,
        req.user.id,
        denunciadoId,
        V.texto(categoria),
        V.texto(descripcion),
        V.texto(fecha_incidente) || null,
        CATEGORIAS_ALTA.includes(V.texto(categoria)) ? 'alta' : 'media'
      ]
    );

    res.json({
      ok: true,
      id,
      mensaje: 'Tu denuncia fue registrada de forma confidencial y llegó al administrador.'
    });
  } catch (err) {
    console.error('Error POST /api/denuncias:', err);
    res.status(500).json({ ok: false, error: 'No se pudo registrar la denuncia: ' + err.message });
  }
});

// GET /api/denuncias/mias  → seguimiento de mis denuncias
router.get('/mias', requireAuth, async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT id, categoria, descripcion, fecha_incidente, estado, respuesta_admin, revisado_en, creado_en
       FROM denuncias
       WHERE denunciante_id = $1 AND eliminado_en IS NULL
       ORDER BY creado_en DESC
       LIMIT 20`,
      [req.user.id]
    );
    res.json({ ok: true, items: r.rows });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

module.exports = router;
