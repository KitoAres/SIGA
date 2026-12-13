const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

function rowsOf(result) {
  if (Array.isArray(result) && Array.isArray(result[0])) return result[0];
  if (result && Array.isArray(result.rows)) return result.rows;
  return Array.isArray(result) ? result : [];
}

// GET /api/dashboard/resumen
router.get('/resumen', requireAuth, async (req, res) => {
  try {
    const uid = req.user.id;

    // Busca la fecha de la relación del usuario o de su pareja vinculada
    const diasRows = rowsOf(await pool.query(
      `SELECT
         COALESCE(u.fecha_relacion, p.fecha_relacion) AS fecha_relacion,
         CAST(COALESCE(CURRENT_DATE - COALESCE(u.fecha_relacion, p.fecha_relacion)::date, 0) AS INTEGER) AS dias
       FROM usuarios u
       LEFT JOIN usuarios p ON p.id = u.pareja_id
       WHERE u.id = ?`,
      [uid]
    ));

    const recuerdosRows = rowsOf(await pool.query(
      `SELECT CAST(COUNT(*) AS INTEGER) AS recuerdos FROM recuerdos
       WHERE (usuario_id = ?
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
         AND eliminado_en IS NULL`,
      [uid, uid]
    ));

    const citasRows = rowsOf(await pool.query(
      `SELECT CAST(COUNT(*) AS INTEGER) AS citas FROM citas
       WHERE estado = 'pendiente'
         AND eliminado_en IS NULL
         AND (usuario_id = ? OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))`,
      [uid, uid]
    ));

    const razonesRows = rowsOf(await pool.query(
      `SELECT CAST(COUNT(*) AS INTEGER) AS razones FROM razones
       WHERE (usuario_id = ?
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = ?))
         AND eliminado_en IS NULL`,
      [uid, uid]
    ));

    // Vista vw_parejas_activas
    let parejaActiva = null;
    try {
      const parejasRows = rowsOf(await pool.query(
        `SELECT *
         FROM vw_parejas_activas
         WHERE usuario_id = ? OR pareja_id = ?
         LIMIT 1`,
        [uid, uid]
      ));
      parejaActiva = parejasRows[0] || null;
    } catch (errVista) {
      console.warn('Aviso vw_parejas_activas:', errVista.message);
    }

    // Vista vw_resumen_usuario
    let resumenUsuario = null;
    try {
      const resumenUsuarioRows = rowsOf(await pool.query(
        `SELECT id, nombre, rol, total_recuerdos, total_citas, total_razones, puntos_acumulados
         FROM vw_resumen_usuario
         WHERE id = ?`,
        [uid]
      ));
      resumenUsuario = resumenUsuarioRows[0] || null;
    } catch (errResumen) {
      console.warn('Aviso vw_resumen_usuario:', errResumen.message);
    }

    res.json({
      dias: Number(diasRows[0]?.dias || 0),
      fecha_relacion: diasRows[0]?.fecha_relacion || null,
      recuerdos: Number(recuerdosRows[0]?.recuerdos || 0),
      citas: Number(citasRows[0]?.citas || 0),
      razones: Number(razonesRows[0]?.razones || 0),
      pareja_activa: parejaActiva,
      resumen_usuario: resumenUsuario
    });
  } catch (err) {
    console.error('ERROR /api/dashboard/resumen:', err);
    res.status(500).json({ error: 'Error del servidor: ' + err.message });
  }
});

module.exports = router;
