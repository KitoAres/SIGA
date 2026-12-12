const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');
const { calcularNivelRelacion } = require('../utils/nivel');

// GET /api/puntos/progreso
router.get('/progreso', requireAuth, async (req, res) => {
  try {
    const resumen = await pool.query(
      `SELECT
          CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos,
          CAST(COUNT(*) AS INTEGER) AS registros,
          CAST(COALESCE(SUM(CASE WHEN DATE(fecha) = CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS hoy
       FROM puntos_conexion
       WHERE usuario_id = $1
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1)`,
      [req.user.id]
    );

    const porFuente = await pool.query(
      `SELECT
          fuente,
          CAST(COUNT(*) AS INTEGER) AS total,
          CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos
       FROM puntos_conexion
       WHERE usuario_id = $1
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1)
       GROUP BY fuente
       ORDER BY puntos DESC, total DESC`,
      [req.user.id]
    );

    const recientes = await pool.query(
      `SELECT id, fuente, accion, descripcion, puntos, fecha, creado_en
       FROM puntos_conexion
       WHERE usuario_id = $1
          OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1)
       ORDER BY creado_en DESC
       LIMIT 10`,
      [req.user.id]
    );

    const resumenUsuario = await pool.query(
      `SELECT id, nombre, rol, total_recuerdos, total_citas, total_razones, puntos_acumulados
       FROM vw_resumen_usuario
       WHERE id = $1`,
      [req.user.id]
    );

    const total = Number(resumen.rows[0]?.puntos || 0);

    res.json({
      ok: true,
      puntos: total,
      registros: Number(resumen.rows[0]?.registros || 0),
      hoy: Number(resumen.rows[0]?.hoy || 0),
      nivel: calcularNivelRelacion(total),
      por_fuente: porFuente.rows,
      recientes: recientes.rows,
      resumen_usuario: resumenUsuario.rows[0] || null
    });
  } catch (err) {
    console.error('Error GET /api/puntos/progreso:', err);
    res.status(500).json({ ok: false, error: 'Error al cargar puntos de conexión' });
  }
});

module.exports = router;