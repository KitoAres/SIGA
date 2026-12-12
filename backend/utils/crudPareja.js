/* ======================================================
   SIGA — utils/crudPareja.js
   Fábrica de rutas CRUD para el contenido compartido de
   la pareja (playlist, razones, promesas, cajita...).

   - Solo ve y edita contenido propio o de su pareja.
   - Valida los datos antes de guardarlos.
   - DELETE es un borrado LÓGICO (eliminado_en = NOW()).
     Ningún registro se elimina físicamente.
   ====================================================== */

const express = require('express');
const crypto = require('crypto');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const FILTRO_PAREJA = `(usuario_id = $1 OR usuario_id = (SELECT pareja_id FROM usuarios WHERE id = $1))`;

function crearRouterPareja({ tabla, columnas, seleccion, orden, validar, normalizar }) {
  const router = express.Router();

  async function obtenerPrevio(id, usuarioId) {
    const r = await pool.query(
      `SELECT * FROM ${tabla}
       WHERE id = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
      [usuarioId, id]
    );
    return r.rows[0] || null;
  }

  router.get('/', requireAuth, async (req, res) => {
    try {
      const result = await pool.query(
        `SELECT ${seleccion} FROM ${tabla}
         WHERE ${FILTRO_PAREJA} AND eliminado_en IS NULL
         ORDER BY ${orden}`,
        [req.user.id]
      );
      res.json(result.rows);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/', requireAuth, async (req, res) => {
    const body = req.body || {};
    const error = validar(body, { esEdicion: false, previo: null });
    if (error) return res.status(400).json({ error });

    const datos = normalizar(body);
    const id = crypto.randomUUID();
    const valores = columnas.map(c => datos[c] ?? null);

    try {
      const placeholders = ['$1', ...columnas.map((_, i) => `$${i + 2}`), `$${columnas.length + 2}`];
      await pool.query(
        `INSERT INTO ${tabla} (id, ${columnas.join(', ')}, usuario_id)
         VALUES (${placeholders.join(', ')})`,
        [id, ...valores, req.user.id]
      );
      res.json({ ok: true, id, ...datos });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.put('/:id', requireAuth, async (req, res) => {
    const body = req.body || {};
    try {
      const previo = await obtenerPrevio(req.params.id, req.user.id);
      if (!previo) return res.status(404).json({ error: 'No encontrado o sin permisos' });

      const error = validar(body, { esEdicion: true, previo });
      if (error) return res.status(400).json({ error });

      const datos = normalizar(body, previo);
      const sets = columnas.map((c, i) => `${c} = $${i + 3}`).join(', ');
      await pool.query(
        `UPDATE ${tabla} SET ${sets}
         WHERE id = $2 AND eliminado_en IS NULL AND ${FILTRO_PAREJA}`,
        [req.user.id, req.params.id, ...columnas.map(c => datos[c] ?? null)]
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
        `UPDATE ${tabla} SET eliminado_en = NOW()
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

  return router;
}

module.exports = { crearRouterPareja, FILTRO_PAREJA };
