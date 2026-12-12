const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { calcularNivelRelacion } = require('../utils/nivel');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const V = require('../utils/validaciones');

function rowsOf(result) {
  if (Array.isArray(result) && Array.isArray(result[0])) return result[0];
  if (result && Array.isArray(result.rows)) return result.rows;
  return Array.isArray(result) ? result : [];
}

function protegerAdmin(handler) {
  return [
    requireAuth,
    requireAdmin,
    async (req, res) => {
      try {
        return await handler(req, res);
      } catch (err) {
        console.error('Error admin:', err);
        return res.status(500).json({
          ok: false,
          error: 'Error en panel admin: ' + err.message
        });
      }
    }
  ];
}

function normalizarFuente(fuente) {
  const f = String(fuente || '').trim().toLowerCase();

  const permitidas = [
    'misiones',
    'misiones_trigger',
    'coincidencias',
    'planes',
    'recuerdos',
    'playlist',
    'razones',
    'promesas',
    'cajita',
    'calma',
    'espacio',
    'ajuste_admin'
  ];

  return permitidas.includes(f) ? f : 'ajuste_admin';
}

// GET /api/admin/resumen
router.get('/resumen', ...protegerAdmin(async (req, res) => {
  const puntosResumen = rowsOf(await pool.query(
    `SELECT
        CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos,
        CAST(COUNT(*) AS INTEGER) AS registros,
        CAST(COALESCE(SUM(CASE WHEN DATE(fecha) = CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS hoy,
        CAST(COALESCE(SUM(CASE WHEN DATE(fecha) >= (CURRENT_DATE - INTERVAL '7 days') THEN 1 ELSE 0 END), 0) AS INTEGER) AS ultimos_7
     FROM puntos_conexion
     WHERE eliminado_en IS NULL`
  ));

  const porFuente = rowsOf(await pool.query(
    `SELECT
        fuente,
        CAST(COUNT(*) AS INTEGER) AS total,
        CAST(COALESCE(SUM(puntos), 0) AS INTEGER) AS puntos
     FROM puntos_conexion
     WHERE eliminado_en IS NULL
     GROUP BY fuente
     ORDER BY puntos DESC, total DESC`
  ));

  const recientes = rowsOf(await pool.query(
    `SELECT
        pc.*,
        COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS usuario_nombre,
        u.rol AS usuario_rol
     FROM puntos_conexion pc
     LEFT JOIN usuarios u ON u.id = pc.usuario_id
     WHERE pc.eliminado_en IS NULL
     ORDER BY pc.creado_en DESC
     LIMIT 30`
  ));

  const accesosResumen = rowsOf(await pool.query(
    `SELECT
        CAST(COUNT(*) AS INTEGER) AS total,
        CAST(COALESCE(SUM(CASE WHEN creado_en >= (NOW() - INTERVAL '30 days') THEN 1 ELSE 0 END), 0) AS INTEGER) AS ultimos_30,
        CAST(COALESCE(SUM(CASE WHEN DATE(creado_en) = CURRENT_DATE THEN 1 ELSE 0 END), 0) AS INTEGER) AS hoy,
        MAX(creado_en) AS ultimo
     FROM accesos_sistema
     WHERE eliminado_en IS NULL`
  ));

  const accesosRecientes = rowsOf(await pool.query(
    `SELECT
        a.*,
        COALESCE(u.display_name, u.nombre, u.usuario, a.nombre_visible, a.usuario, 'Sin usuario') AS usuario_nombre
     FROM accesos_sistema a
     LEFT JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.eliminado_en IS NULL
     ORDER BY a.creado_en DESC
     LIMIT 30`
  ));

  const accesosPorUsuario = rowsOf(await pool.query(
    `SELECT
        COALESCE(u.display_name, u.nombre, u.usuario, a.nombre_visible, a.usuario, 'Sin usuario') AS usuario_nombre,
        CAST(COUNT(a.id) AS INTEGER) AS total,
        MAX(a.creado_en) AS ultimo
     FROM accesos_sistema a
     LEFT JOIN usuarios u ON u.id = a.usuario_id
     WHERE a.creado_en >= (NOW() - INTERVAL '30 days')
       AND a.eliminado_en IS NULL
     GROUP BY usuario_nombre
     ORDER BY total DESC`
  ));

  const usuarios = rowsOf(await pool.query(
    `SELECT id, usuario, nombre, display_name, rol, pareja_id, activo
     FROM usuarios
     WHERE eliminado_en IS NULL
     ORDER BY nombre ASC`
  ));

  const total = Number(puntosResumen[0]?.puntos || 0);

  res.json({
    ok: true,
    puntos: {
      resumen: puntosResumen[0] || {},
      nivel: calcularNivelRelacion(total),
      por_fuente: porFuente,
      recientes
    },
    accesos: {
      resumen: accesosResumen[0] || {},
      recentes: accesosRecientes,
      por_usuario: accesosPorUsuario
    },
    usuarios
  });
}));

// GET /api/admin/detalle/:fuente
router.get('/detalle/:fuente', ...protegerAdmin(async (req, res) => {
  const fuente = String(req.params.fuente || '').toLowerCase();

  if (fuente === 'accesos') {
    const items = rowsOf(await pool.query(
      `SELECT
          a.*,
          COALESCE(u.display_name, u.nombre, u.usuario, a.nombre_visible, a.usuario, 'Sin usuario') AS usuario_nombre
       FROM accesos_sistema a
       LEFT JOIN usuarios u ON u.id = a.usuario_id
       WHERE a.eliminado_en IS NULL
       ORDER BY a.creado_en DESC
       LIMIT 250`
    ));

    return res.json({
      ok: true,
      tipo: 'accesos',
      items
    });
  }

  const tablasMapeadas = {
    recuerdos: 'recuerdos',
    playlist: 'playlist',
    razones: 'razones',
    promesas: 'promesas',
    cajita: 'cajita',
    cartas: 'cartas'
  };

  if (tablasMapeadas[fuente]) {
    const tablaReal = tablasMapeadas[fuente];
    const items = rowsOf(await pool.query(
      `SELECT t.*, COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS creador_nombre
       FROM ${tablaReal} t
       LEFT JOIN usuarios u ON u.id = t.usuario_id
       WHERE t.eliminado_en IS NULL
       ORDER BY t.id DESC LIMIT 200`
    ));
    return res.json({
      ok: true,
      tipo: fuente,
      items
    });
  }

  const valores = [];
  let where = 'WHERE pc.eliminado_en IS NULL';

  if (fuente !== 'todos') {
    valores.push(fuente);
    where += ' AND pc.fuente = ?';
  }

  const items = rowsOf(await pool.query(
    `SELECT
        pc.*,
        COALESCE(u.display_name, u.nombre, u.usuario, 'Sin usuario') AS usuario_nombre,
        u.rol AS usuario_rol
     FROM puntos_conexion pc
     LEFT JOIN usuarios u ON u.id = pc.usuario_id
     ${where}
     ORDER BY pc.creado_en DESC
     LIMIT 250`,
    valores
  ));

  res.json({
    ok: true,
    tipo: fuente,
    items
  });
}));

// POST /api/admin/ajuste
router.post('/ajuste', ...protegerAdmin(async (req, res) => {
  const {
    usuario_afectado_id,
    puntos,
    descripcion,
    fuente
  } = req.body;

  const puntosNumero = Number(puntos);

  if (!Number.isFinite(puntosNumero) || puntosNumero === 0) {
    return res.status(400).json({
      ok: false,
      error: 'Los puntos deben ser un número diferente de 0.'
    });
  }

  const fuenteFinal = normalizarFuente(fuente || 'ajuste_admin');
  const descripcionFinal = String(descripcion || '').trim()
    || (puntosNumero > 0 ? 'Ajuste manual de puntos' : 'Descuento manual de puntos');

  if (Math.abs(puntosNumero) > 1000 || !Number.isInteger(puntosNumero)) {
    return res.status(400).json({ ok: false, error: 'Los puntos deben ser un número entero entre -1000 y 1000.' });
  }
  if (descripcionFinal.length > 300) {
    return res.status(400).json({ ok: false, error: 'La descripción no puede superar 300 caracteres.' });
  }

  const insertedId = crypto.randomUUID();
  await pool.query(
    `INSERT INTO puntos_conexion
       (id, usuario_id, fuente, accion, referencia_id, descripcion, puntos)
     VALUES (?, ?, ?, 'Ajuste del administrador', NULL, ?, ?)`,
    [
      insertedId,
      usuario_afectado_id || null,
      fuenteFinal,
      descripcionFinal,
      puntosNumero
    ]
  );
  await registrarAuditoria(req, 'ajuste_puntos', 'puntos_conexion', insertedId, `${puntosNumero} pts · ${descripcionFinal}`);
  let itemCreado = null;

  if (insertedId) {
    const fetchNew = rowsOf(await pool.query(
      `SELECT * FROM puntos_conexion WHERE id = ?`,
      [insertedId]
    ));
    itemCreado = fetchNew[0] || null;
  }

  res.json({
    ok: true,
    item: itemCreado
  });
}));

// DELETE /api/admin/puntos/:id  → ANULACIÓN lógica (el registro se conserva)
router.delete('/puntos/:id', ...protegerAdmin(async (req, res) => {
  const prev = rowsOf(await pool.query(
    `SELECT * FROM puntos_conexion WHERE id = ? AND eliminado_en IS NULL`,
    [req.params.id]
  ));

  if (!prev.length) {
    return res.status(404).json({ ok: false, error: 'Registro no encontrado.' });
  }

  await pool.query(
    `UPDATE puntos_conexion
     SET puntos_originales = COALESCE(puntos_originales, puntos), puntos = 0, eliminado_en = NOW()
     WHERE id = ?`,
    [req.params.id]
  );
  await registrarAuditoria(req, 'anular_puntos', 'puntos_conexion', req.params.id, `${prev[0].puntos} pts · ${prev[0].descripcion || ''}`);

  res.json({ ok: true, anulado: prev[0] });
}));

// DELETE /api/admin/accesos/:id  → se oculta del historial (borrado lógico)
router.delete('/accesos/:id', ...protegerAdmin(async (req, res) => {
  const prev = rowsOf(await pool.query(
    `SELECT * FROM accesos_sistema WHERE id = ? AND eliminado_en IS NULL`,
    [req.params.id]
  ));

  if (!prev.length) {
    return res.status(404).json({ ok: false, error: 'Acceso no encontrado.' });
  }

  await pool.query(`UPDATE accesos_sistema SET eliminado_en = NOW() WHERE id = ?`, [req.params.id]);
  await registrarAuditoria(req, 'ocultar_acceso', 'accesos_sistema', req.params.id, prev[0].usuario || '');

  res.json({ ok: true, ocultado: prev[0] });
}));

/* ======================================================
   GESTIÓN DE USUARIOS Y PAREJAS (borrado lógico)
   - agregar       → INSERT
   - desactivar    → activo = 0 (no puede iniciar sesión)
   - activar       → activo = 1
   - quitar        → eliminado_en = NOW() (oculto, se conserva en BD)
   - restaurar     → eliminado_en = NULL
   - desvincular   → pareja_id = NULL en ambos + historial
   Nunca se ejecuta DELETE.
   ====================================================== */

const ROLES_PERMITIDOS = ['user', 'admin', 'ella', 'yo'];

async function registrarAuditoria(req, accion, entidad, entidadId, detalle) {
  try {
    await pool.query(
      `INSERT INTO admin_auditoria (id, admin_id, accion, entidad, entidad_id, detalle)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), req.user?.id || null, accion, entidad, entidadId || null, detalle ? String(detalle).slice(0, 1000) : null]
    );
  } catch (err) {
    console.warn('No se pudo registrar auditoría admin:', err.message);
  }
}

async function registrarHistorialPareja(req, usuarioA, usuarioB, accion, motivo) {
  try {
    await pool.query(
      `INSERT INTO parejas_historial (id, usuario_a, usuario_b, accion, realizado_por, motivo)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), usuarioA, usuarioB || null, accion, req.user?.id || null, motivo || null]
    );
  } catch (err) {
    console.warn('No se pudo registrar historial de pareja:', err.message);
  }
}

async function obtenerUsuario(id) {
  const rows = rowsOf(await pool.query(
    `SELECT id, usuario, nombre, display_name, rol, email, pareja_id, activo, eliminado_en
     FROM usuarios WHERE id = ?`,
    [id]
  ));
  return rows[0] || null;
}

async function desvincularInterno(req, usuario, motivo) {
  if (!usuario.pareja_id) return false;
  const parejaId = usuario.pareja_id;
  await pool.query(`UPDATE usuarios SET pareja_id = NULL WHERE id = ?`, [usuario.id]);
  await pool.query(`UPDATE usuarios SET pareja_id = NULL WHERE id = ? AND pareja_id = ?`, [parejaId, usuario.id]);
  // Las misiones asignadas a la pareja dejan de estar vigentes (no se borran)
  await pool.query(
    `UPDATE misiones_asignadas SET estado = 'reemplazada'
     WHERE pareja_clave = ? AND estado = 'asignada'`,
    [[String(usuario.id), String(parejaId)].sort().join('|')]
  );
  await registrarHistorialPareja(req, usuario.id, parejaId, 'desvinculada', motivo || 'Desvinculación por administrador');
  return true;
}

// GET /api/admin/usuarios?eliminados=1
router.get('/usuarios', ...protegerAdmin(async (req, res) => {
  const incluirEliminados = String(req.query.eliminados || '') === '1';
  const usuarios = rowsOf(await pool.query(
    `SELECT u.id, u.usuario, u.nombre, u.display_name, u.email, u.rol, u.activo,
            u.eliminado_en, u.desactivado_en, u.motivo_estado, u.pareja_id, u.fecha_relacion,
            COALESCE(p.display_name, p.nombre, p.usuario) AS pareja_nombre,
            p.activo AS pareja_activo,
            (SELECT COUNT(*) FROM denuncias d WHERE d.denunciado_id = u.id AND d.eliminado_en IS NULL) AS denuncias_recibidas,
            (SELECT MAX(a.creado_en) FROM accesos_sistema a WHERE a.usuario_id = u.id) AS ultimo_acceso
     FROM usuarios u
     LEFT JOIN usuarios p ON p.id = u.pareja_id
     ${incluirEliminados ? '' : 'WHERE u.eliminado_en IS NULL'}
     ORDER BY (u.eliminado_en IS NOT NULL) ASC, u.activo DESC, u.nombre ASC`
  ));

  const historial = rowsOf(await pool.query(
    `SELECT h.*, COALESCE(a.display_name, a.nombre, a.usuario) AS nombre_a,
            COALESCE(b.display_name, b.nombre, b.usuario) AS nombre_b
     FROM parejas_historial h
     LEFT JOIN usuarios a ON a.id = h.usuario_a
     LEFT JOIN usuarios b ON b.id = h.usuario_b
     ORDER BY h.creado_en DESC
     LIMIT 20`
  ));

  res.json({ ok: true, usuarios, historial_parejas: historial });
}));

// POST /api/admin/usuarios → agregar usuario
router.post('/usuarios', ...protegerAdmin(async (req, res) => {
  const { nombre, usuario, email, password, rol } = req.body || {};
  const rolFinal = V.texto(rol) || 'user';

  const error = V.primero(
    V.requerido(nombre, 'El nombre', { min: 2, max: 150 }),
    V.usuarioValido(usuario),
    V.esEmailValido(email) ? null : 'El correo electrónico no es válido.',
    V.passwordValida(password),
    V.enLista(rolFinal, ROLES_PERMITIDOS, 'El rol')
  );
  if (error) return res.status(400).json({ ok: false, error });

  const usuarioLimpio = V.texto(usuario).toLowerCase();
  const emailLimpio = V.texto(email).toLowerCase();

  const duplicado = rowsOf(await pool.query(
    `SELECT id, eliminado_en FROM usuarios WHERE LOWER(usuario) = ? OR LOWER(email) = ? LIMIT 1`,
    [usuarioLimpio, emailLimpio]
  ));
  if (duplicado.length) {
    return res.status(409).json({
      ok: false,
      error: duplicado[0].eliminado_en
        ? 'Ya existe una cuenta quitada con ese usuario o correo. Puedes restaurarla desde la lista.'
        : 'Ese usuario o correo ya está registrado.'
    });
  }

  const id = crypto.randomUUID();
  const hash = await bcrypt.hash(V.texto(password), 10);
  const codigo = crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();

  await pool.query(
    `INSERT INTO usuarios (id, usuario, contrasena, nombre, display_name, email, rol, verificado, codigo_pareja, activo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, 1)`,
    [id, usuarioLimpio, hash, V.texto(nombre), V.texto(nombre), emailLimpio, rolFinal, codigo]
  );
  await registrarAuditoria(req, 'crear_usuario', 'usuarios', id, `${usuarioLimpio} (${rolFinal})`);

  res.json({ ok: true, id, codigo_pareja: codigo });
}));

// PUT /api/admin/usuarios/:id/estado  { accion: desactivar | activar | quitar | restaurar, motivo }
router.put('/usuarios/:id/estado', ...protegerAdmin(async (req, res) => {
  const { accion, motivo } = req.body || {};
  const errAccion = V.enLista(accion, ['desactivar', 'activar', 'quitar', 'restaurar'], 'La acción');
  if (errAccion) return res.status(400).json({ ok: false, error: errAccion });
  if (V.texto(motivo).length > 255) return res.status(400).json({ ok: false, error: 'El motivo no puede superar 255 caracteres.' });

  const usuario = await obtenerUsuario(req.params.id);
  if (!usuario) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });

  if (String(usuario.id) === String(req.user.id) && ['desactivar', 'quitar'].includes(accion)) {
    return res.status(400).json({ ok: false, error: 'No puedes desactivar ni quitar tu propia cuenta de administrador.' });
  }

  const motivoLimpio = V.texto(motivo) || null;

  if (accion === 'desactivar') {
    if (Number(usuario.activo) !== 1) return res.status(409).json({ ok: false, error: 'El usuario ya está desactivado.' });
    await pool.query(
      `UPDATE usuarios SET activo = 0, desactivado_en = NOW(), motivo_estado = ? WHERE id = ?`,
      [motivoLimpio, usuario.id]
    );
  } else if (accion === 'activar') {
    if (usuario.eliminado_en) return res.status(409).json({ ok: false, error: 'Primero restaura al usuario.' });
    await pool.query(
      `UPDATE usuarios SET activo = 1, desactivado_en = NULL, motivo_estado = ? WHERE id = ?`,
      [motivoLimpio, usuario.id]
    );
  } else if (accion === 'quitar') {
    if (usuario.eliminado_en) return res.status(409).json({ ok: false, error: 'El usuario ya fue quitado.' });
    await desvincularInterno(req, usuario, 'Usuario quitado por el administrador');
    await pool.query(
      `UPDATE usuarios SET activo = 0, eliminado_en = NOW(), desactivado_en = COALESCE(desactivado_en, NOW()), motivo_estado = ?
       WHERE id = ?`,
      [motivoLimpio, usuario.id]
    );
  } else if (accion === 'restaurar') {
    if (!usuario.eliminado_en) return res.status(409).json({ ok: false, error: 'El usuario no está quitado.' });
    await pool.query(
      `UPDATE usuarios SET eliminado_en = NULL, activo = 1, desactivado_en = NULL, motivo_estado = ? WHERE id = ?`,
      [motivoLimpio, usuario.id]
    );
  }

  await registrarAuditoria(req, `${accion}_usuario`, 'usuarios', usuario.id, `${usuario.usuario}${motivoLimpio ? ' · ' + motivoLimpio : ''}`);
  res.json({ ok: true });
}));

// PUT /api/admin/usuarios/:id/desvincular
router.put('/usuarios/:id/desvincular', ...protegerAdmin(async (req, res) => {
  const usuario = await obtenerUsuario(req.params.id);
  if (!usuario) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
  if (!usuario.pareja_id) return res.status(409).json({ ok: false, error: 'Este usuario no tiene pareja vinculada.' });

  const motivo = V.texto((req.body || {}).motivo).slice(0, 255) || null;
  await desvincularInterno(req, usuario, motivo);
  await registrarAuditoria(req, 'desvincular_pareja', 'usuarios', usuario.id, motivo || '');
  res.json({ ok: true });
}));

// POST /api/admin/parejas/vincular { usuario_a, usuario_b }
router.post('/parejas/vincular', ...protegerAdmin(async (req, res) => {
  const { usuario_a, usuario_b, fecha_relacion } = req.body || {};
  if (!usuario_a || !usuario_b || String(usuario_a) === String(usuario_b)) {
    return res.status(400).json({ ok: false, error: 'Elige dos usuarios distintos.' });
  }
  const errFecha = V.fechaNoFutura(fecha_relacion, 'La fecha de inicio de la relación');
  if (errFecha) return res.status(400).json({ ok: false, error: errFecha });

  const a = await obtenerUsuario(usuario_a);
  const b = await obtenerUsuario(usuario_b);
  if (!a || !b) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
  if (a.eliminado_en || b.eliminado_en || Number(a.activo) !== 1 || Number(b.activo) !== 1) {
    return res.status(409).json({ ok: false, error: 'Ambos usuarios deben estar activos.' });
  }
  if (a.pareja_id || b.pareja_id) {
    return res.status(409).json({ ok: false, error: 'Alguno de los usuarios ya tiene pareja. Desvincúlalo primero.' });
  }

  const fecha = V.texto(fecha_relacion) || V.hoyISO();
  await pool.query(`UPDATE usuarios SET pareja_id = ?, fecha_relacion = ? WHERE id = ?`, [b.id, fecha, a.id]);
  await pool.query(`UPDATE usuarios SET pareja_id = ?, fecha_relacion = ? WHERE id = ?`, [a.id, fecha, b.id]);
  await registrarHistorialPareja(req, a.id, b.id, 'vinculada', 'Vinculación por administrador');
  await registrarAuditoria(req, 'vincular_pareja', 'usuarios', a.id, `${a.usuario} ↔ ${b.usuario}`);
  res.json({ ok: true });
}));

// PUT /api/admin/parejas/:id/estado { accion: desactivar | activar } → afecta a ambos miembros
router.put('/parejas/:id/estado', ...protegerAdmin(async (req, res) => {
  const { accion, motivo } = req.body || {};
  const errAccion = V.enLista(accion, ['desactivar', 'activar'], 'La acción');
  if (errAccion) return res.status(400).json({ ok: false, error: errAccion });

  const a = await obtenerUsuario(req.params.id);
  if (!a || !a.pareja_id) return res.status(404).json({ ok: false, error: 'Pareja no encontrada.' });
  const ids = [a.id, a.pareja_id];

  if (accion === 'desactivar' && ids.map(String).includes(String(req.user.id))) {
    return res.status(400).json({ ok: false, error: 'No puedes desactivar la pareja que incluye tu cuenta de administrador.' });
  }

  const motivoLimpio = V.texto(motivo).slice(0, 255) || null;
  if (accion === 'desactivar') {
    await pool.query(
      `UPDATE usuarios SET activo = 0, desactivado_en = NOW(), motivo_estado = ? WHERE id IN (?, ?) AND eliminado_en IS NULL`,
      [motivoLimpio, ids[0], ids[1]]
    );
  } else {
    await pool.query(
      `UPDATE usuarios SET activo = 1, desactivado_en = NULL, motivo_estado = ? WHERE id IN (?, ?) AND eliminado_en IS NULL`,
      [motivoLimpio, ids[0], ids[1]]
    );
  }
  await registrarHistorialPareja(req, ids[0], ids[1], accion === 'desactivar' ? 'desactivada' : 'reactivada', motivoLimpio);
  await registrarAuditoria(req, `${accion}_pareja`, 'usuarios', ids[0], motivoLimpio || '');
  res.json({ ok: true });
}));

/* ======================================================
   DENUNCIAS PROTOCOLARES (revisión del administrador)
   ====================================================== */

const ESTADOS_DENUNCIA = ['pendiente', 'en_revision', 'resuelta', 'descartada'];
const PRIORIDADES = ['baja', 'media', 'alta'];

// GET /api/admin/denuncias?estado=&archivadas=1
router.get('/denuncias', ...protegerAdmin(async (req, res) => {
  const estado = V.texto(req.query.estado);
  const archivadas = String(req.query.archivadas || '') === '1';
  const filtros = [archivadas ? 'd.eliminado_en IS NOT NULL' : 'd.eliminado_en IS NULL'];
  const valores = [];
  if (estado && ESTADOS_DENUNCIA.includes(estado)) {
    filtros.push('d.estado = ?');
    valores.push(estado);
  }

  const items = rowsOf(await pool.query(
    `SELECT d.*,
            COALESCE(a.display_name, a.nombre, a.usuario) AS denunciante_nombre, a.usuario AS denunciante_usuario,
            COALESCE(b.display_name, b.nombre, b.usuario) AS denunciado_nombre, b.usuario AS denunciado_usuario,
            b.activo AS denunciado_activo,
            COALESCE(r.display_name, r.nombre, r.usuario) AS revisor_nombre
     FROM denuncias d
     LEFT JOIN usuarios a ON a.id = d.denunciante_id
     LEFT JOIN usuarios b ON b.id = d.denunciado_id
     LEFT JOIN usuarios r ON r.id = d.revisado_por
     WHERE ${filtros.join(' AND ')}
     ORDER BY CASE d.estado WHEN 'pendiente' THEN 0 WHEN 'en_revision' THEN 1 ELSE 2 END,
              CASE d.prioridad WHEN 'alta' THEN 0 WHEN 'media' THEN 1 ELSE 2 END,
              d.creado_en DESC
     LIMIT 200`,
    valores
  ));

  const resumen = rowsOf(await pool.query(
    `SELECT estado, CAST(COUNT(*) AS INTEGER) AS total
     FROM denuncias WHERE eliminado_en IS NULL GROUP BY estado`
  ));

  res.json({ ok: true, items, resumen });
}));

// PUT /api/admin/denuncias/:id  { estado, prioridad, respuesta_admin }
router.put('/denuncias/:id', ...protegerAdmin(async (req, res) => {
  const { estado, prioridad, respuesta_admin } = req.body || {};
  const error = V.primero(
    V.enLista(estado, ESTADOS_DENUNCIA, 'El estado'),
    prioridad ? V.enLista(prioridad, PRIORIDADES, 'La prioridad') : null,
    V.opcionalMax(respuesta_admin, 'La respuesta', 2000),
    ['resuelta', 'descartada'].includes(estado) && V.texto(respuesta_admin).length < 5
      ? 'Escribe una respuesta o resolución (mínimo 5 caracteres) para cerrar la denuncia.'
      : null
  );
  if (error) return res.status(400).json({ ok: false, error });

  const prev = rowsOf(await pool.query(`SELECT id, prioridad FROM denuncias WHERE id = ?`, [req.params.id]));
  if (!prev.length) return res.status(404).json({ ok: false, error: 'Denuncia no encontrada.' });

  await pool.query(
    `UPDATE denuncias
     SET estado = ?, prioridad = ?, respuesta_admin = ?, revisado_por = ?, revisado_en = NOW()
     WHERE id = ?`,
    [estado, prioridad || prev[0].prioridad, V.texto(respuesta_admin) || null, req.user.id, req.params.id]
  );
  await registrarAuditoria(req, 'gestionar_denuncia', 'denuncias', req.params.id, estado);
  res.json({ ok: true });
}));

// PUT /api/admin/denuncias/:id/archivar  (borrado lógico) — { restaurar: true } la devuelve
router.put('/denuncias/:id/archivar', ...protegerAdmin(async (req, res) => {
  const restaurar = !!(req.body && req.body.restaurar);
  const result = await pool.query(
    restaurar
      ? `UPDATE denuncias SET eliminado_en = NULL WHERE id = ?`
      : `UPDATE denuncias SET eliminado_en = NOW() WHERE id = ? AND eliminado_en IS NULL`,
    [req.params.id]
  );
  if (!(result.rowCount ?? 0)) return res.status(404).json({ ok: false, error: 'Denuncia no encontrada.' });
  await registrarAuditoria(req, restaurar ? 'restaurar_denuncia' : 'archivar_denuncia', 'denuncias', req.params.id, '');
  res.json({ ok: true });
}));

// GET /api/admin/auditoria
router.get('/auditoria', ...protegerAdmin(async (req, res) => {
  const items = rowsOf(await pool.query(
    `SELECT au.*, COALESCE(u.display_name, u.nombre, u.usuario) AS admin_nombre
     FROM admin_auditoria au
     LEFT JOIN usuarios u ON u.id = au.admin_id
     ORDER BY au.creado_en DESC
     LIMIT 60`
  ));
  res.json({ ok: true, items });
}));

module.exports = router;
