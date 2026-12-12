const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const JWT_SECRET_FINAL = process.env.JWT_SECRET || 'secreto_pause_mariadb_2026';

function getToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) return authHeader.slice(7);
  return null;
}

async function requireAuth(req, res, next) {
  try {
    const token = getToken(req);

    if (!token) {
      return res.status(401).json({
        ok: false,
        error: 'Sesión no válida. Vuelve a iniciar sesión.'
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET_FINAL);

    const [rows] = await pool.query(
      `SELECT
          id,
          usuario,
          nombre,
          rol,
          pareja_id,
          COALESCE(display_name, nombre, usuario) AS display_name,
          COALESCE(color_perfil, '#22d3ee') AS color_perfil,
          activo,
          eliminado_en
       FROM usuarios
       WHERE id = ?`,
      [decoded.id]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        error: 'Usuario no encontrado.'
      });
    }

    // Borrado lógico: cuentas desactivadas o quitadas por el admin no pueden operar
    if (Number(rows[0].activo) !== 1 || rows[0].eliminado_en) {
      return res.status(403).json({
        ok: false,
        error: 'Tu cuenta está desactivada. Contacta al administrador.'
      });
    }

    req.user = rows[0];
    next();
  } catch (err) {
    console.error('ERROR AUTH MIDDLEWARE:', err.message);
    return res.status(401).json({
      ok: false,
      error: 'Sesión expirada o inválida. Vuelve a iniciar sesión.'
    });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.rol !== 'admin') {
    return res.status(403).json({
      ok: false,
      error: 'No tienes permiso para esta acción.'
    });
  }

  next();
}

module.exports = {
  requireAuth,
  requireAdmin
};