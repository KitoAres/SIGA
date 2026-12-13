const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { requireAuth } = require('../middleware/auth');

const { enviarEmail, htmlBase, escapeHtml } = require('../utils/email');
const V = require('../utils/validaciones');
const crypto = require('crypto');

// Almacén temporal en memoria para códigos de recuperación (expira en 15 minutos)
const codigosRecuperacion = new Map();

function crearToken(usuario) {
  if (!process.env.JWT_SECRET) {
    console.warn('⚠️ ADVERTENCIA: Falta JWT_SECRET en .env. Usando uno por defecto.');
  }
  return jwt.sign(
    { id: String(usuario.id), rol: usuario.rol },
    process.env.JWT_SECRET || 'secreto_pause_mariadb_2026',
    { expiresIn: '7d' }
  );
}

function pareceHashBcrypt(valor) {
  return typeof valor === 'string' && (valor.startsWith('$2a$') || valor.startsWith('$2b$') || valor.startsWith('$2y$'));
}

async function validarPassword(contrasenaIngresada, contrasenaGuardada) {
  if (!contrasenaGuardada) return false;
  if (pareceHashBcrypt(contrasenaGuardada)) {
    return bcrypt.compare(contrasenaIngresada, contrasenaGuardada);
  }
  return contrasenaIngresada === contrasenaGuardada;
}

async function actualizarPasswordPlanoAHashSiHaceFalta(usuarioId, contrasenaIngresada, contrasenaGuardada) {
  if (pareceHashBcrypt(contrasenaGuardada)) return;
  try {
    const hash = await bcrypt.hash(contrasenaIngresada, 10);
    await pool.query('UPDATE usuarios SET contrasena = ? WHERE id = ?', [hash, String(usuarioId)]);
  } catch (err) {
    console.error('Error al actualizar hash:', err);
  }
}

async function registrarAcceso(req, usuario) {
  try {
    if (usuario.rol === 'admin') return;
    const ipRaw = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || null;
    const ip = ipRaw ? String(ipRaw).split(',')[0].trim() : null;
    const userAgent = req.headers['user-agent'] || null;

    await pool.query(
      `INSERT INTO accesos_sistema (usuario_id, usuario, nombre_visible, rol, ip, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [String(usuario.id), usuario.usuario, usuario.display_name || usuario.nombre || usuario.usuario, usuario.rol, ip, userAgent]
    );
  } catch (err) {
    console.warn('No se pudo registrar acceso:', err.message);
  }
}

async function registrarDebugLogin(usuario) {
  try {
    if (process.env.DEBUG_LOGIN !== 'true') return;
    await pool.query(
      `INSERT INTO email_notificaciones (tipo, clave, usuario_id, enviado_a, asunto)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (clave) DO NOTHING`,
      ['debug_login', `debug_login_${usuario.id}_${Date.now()}`, String(usuario.id), process.env.EMAIL_TO || null, 'DEBUG login ejecutado']
    );
  } catch (err) {
    console.error('ERROR DEBUG LOGIN:', err.message);
  }
}

async function notificarAccesoElla(usuario) {
  try {
    if (process.env.NOTIFICAR_ACCESO_ELLA !== 'true') return;
    if (String(usuario.rol).toLowerCase().trim() !== 'ella') return;

    const nombreVisible = usuario.display_name || usuario.nombre || usuario.usuario;
    const ahora = new Date();
    const minuto = ahora.toISOString().slice(0, 16);
    const clave = `acceso_ella_${usuario.id}_${minuto}`;
    const asunto = `${nombreVisible} entró a SIGA 🌿`;

    const [insertResult] = await pool.query(
      `INSERT INTO email_notificaciones (tipo, clave, usuario_id, enviado_a, asunto)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (clave) DO NOTHING`,
      ['acceso_ella', clave, String(usuario.id), process.env.EMAIL_TO || null, asunto]
    );

    if (insertResult.affectedRows === 0) return;

    const fechaBonita = ahora.toLocaleString('es-BO', { timeZone: 'America/La_Paz', dateStyle: 'medium', timeStyle: 'short' });

    await enviarEmail({
      to_name: nombreVisible,
      subject: asunto,
      title: asunto,
      message: `${nombreVisible} entró a SIGA. Hora: ${fechaBonita}`,
      html: htmlBase({
        titulo: `${nombreVisible} entró a SIGA 🌿`,
        cuerpo: `<p>Se registró una nueva entrada al sistema.</p><p><strong>Usuario:</strong> ${escapeHtml(nombreVisible)}</p><p><strong>Hora:</strong> ${escapeHtml(fechaBonita)}</p>`
      }),
      text: `${nombreVisible} entró a SIGA. Hora: ${fechaBonita}`
    });
  } catch (err) {
    console.error('ERROR notificarAccesoElla:', err.message);
  }
}

router.get('/ping', (req, res) => {
  res.json({ ok: true, mensaje: 'Auth vivo 💜' });
});

// ==========================================
// SESIÓN ACTUAL (GET /api/auth/me)
// ==========================================
router.get('/me', requireAuth, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.usuario, u.nombre, u.rol, u.codigo_pareja, u.pareja_id,
              COALESCE(u.fecha_relacion, p.fecha_relacion) AS fecha_relacion,
              COALESCE(u.display_name, u.nombre, u.usuario) AS display_name,
              COALESCE(u.color_perfil, '#22d3ee') AS color_perfil
       FROM usuarios u
       LEFT JOIN usuarios p ON p.id = u.pareja_id
       WHERE u.id = ? AND u.eliminado_en IS NULL
       LIMIT 1`,
      [String(req.user.id)]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    const u = rows[0];
    return res.json({
      ok: true,
      id: String(u.id),
      usuario_id: String(u.id),
      usuario: u.usuario,
      nombre: u.nombre,
      display_name: u.display_name,
      color_perfil: u.color_perfil,
      rol: u.rol,
      codigo_pareja: u.codigo_pareja,
      pareja_id: u.pareja_id ? String(u.pareja_id) : null,
      fecha_relacion: u.fecha_relacion
    });
  } catch (err) {
    console.error('ERROR /api/auth/me:', err);
    return res.status(500).json({ ok: false, error: 'Error al obtener sesión: ' + err.message });
  }
});

// ==========================================
// LOGOUT (POST /api/auth/logout)
// ==========================================
router.post('/logout', (req, res) => {
  res.json({ ok: true });
});

// ==========================================
// LOGIN
// ==========================================
router.post('/login', async (req, res) => {
  const { usuario, contrasena } = req.body || {};

  if (!usuario || !contrasena) {
    return res.status(400).json({ ok: false, error: 'Faltan credenciales' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.usuario, u.contrasena, u.nombre, u.rol, u.email, u.activo, u.eliminado_en,
              u.codigo_pareja, u.pareja_id,
              COALESCE(u.fecha_relacion, p.fecha_relacion) AS fecha_relacion,
              COALESCE(u.display_name, u.nombre, u.usuario) AS display_name,
              COALESCE(u.color_perfil, '#22d3ee') AS color_perfil
       FROM usuarios u
       LEFT JOIN usuarios p ON p.id = u.pareja_id
       WHERE LOWER(u.usuario) = ? OR LOWER(u.email) = ?
       LIMIT 1`,
      [usuario.trim().toLowerCase(), usuario.trim().toLowerCase()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ ok: false, error: 'Credenciales incorrectas' });
    }

    const u = rows[0];
    const passwordOk = await validarPassword(contrasena, u.contrasena);

    if (!passwordOk) {
      return res.status(401).json({ ok: false, error: 'Credenciales incorrectas' });
    }

    if (u.eliminado_en) {
      return res.status(403).json({ ok: false, error: 'Esta cuenta ya no está disponible. Contacta al administrador.' });
    }
    if (Number(u.activo) !== 1) {
      return res.status(403).json({ ok: false, error: 'Tu cuenta está desactivada. Contacta al administrador.' });
    }

    await actualizarPasswordPlanoAHashSiHaceFalta(u.id, contrasena, u.contrasena);
    const token = crearToken(u);

    await registrarAcceso(req, u);
    await registrarDebugLogin(u);
    await notificarAccesoElla(u);

    return res.json({
      ok: true,
      token,
      usuario_id: String(u.id),
      id: String(u.id),
      usuario: u.usuario,
      nombre: u.nombre,
      display_name: u.display_name || u.nombre || u.usuario,
      color_perfil: u.color_perfil || '#22d3ee',
      rol: u.rol,
      codigo_pareja: u.codigo_pareja,
      pareja_id: u.pareja_id ? String(u.pareja_id) : null,
      fecha_relacion: u.fecha_relacion
    });

  } catch (err) {
    console.error('ERROR LOGIN REAL:', err);
    res.status(500).json({ ok: false, error: 'Error login real: ' + err.message });
  }
});

// ==========================================
// RECUPERACIÓN DE CUENTA (PASO 1: ENVIAR CÓDIGO)
// ==========================================
router.post('/recuperar/solicitar', async (req, res) => {
  const { identificador } = req.body || {};

  if (!identificador || !String(identificador).trim()) {
    return res.status(400).json({ ok: false, error: 'Ingresa tu correo electrónico o usuario.' });
  }

  const limpio = String(identificador).trim().toLowerCase();

  try {
    const [rows] = await pool.query(
      `SELECT id, usuario, nombre, email
       FROM usuarios
       WHERE (LOWER(email) = ? OR LOWER(usuario) = ?)
         AND eliminado_en IS NULL
       LIMIT 1`,
      [limpio, limpio]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'No encontramos ninguna cuenta con ese correo o usuario.' });
    }

    const user = rows[0];

    if (!user.email) {
      return res.status(400).json({
        ok: false,
        error: 'Esta cuenta no tiene un correo electrónico asociado para recuperar la contraseña.'
      });
    }

    const codigo = String(Math.floor(100000 + Math.random() * 900000));
    codigosRecuperacion.set(user.email.toLowerCase(), {
      codigo,
      userId: String(user.id),
      expira: Date.now() + 15 * 60 * 1000
    });

    const nombreUsuario = user.nombre || user.usuario;
    const mensajeCorreo = `Hola ${nombreUsuario}, tu código de recuperación para SIGA es: ${codigo}. Este código expira en 15 minutos. Si no solicitaste este cambio, ignora este mensaje.`;

    const envio = await enviarEmail({
      to: user.email,
      to_name: nombreUsuario,
      subject: 'Recuperación de cuenta — SIGA',
      title: 'Código de recuperación de cuenta',
      message: mensajeCorreo,
      text: mensajeCorreo
    });

    if (!envio.ok) {
      return res.status(500).json({
        ok: false,
        error: 'No se pudo enviar el correo: ' + (envio.error || envio.reason || 'revisa tu configuración de EmailJS')
      });
    }

    await pool.query(
      `INSERT INTO email_notificaciones (tipo, clave, usuario_id, enviado_a, asunto)
       VALUES (?, ?, ?, ?, ?)`,
      ['recuperacion_cuenta', `recup_${user.id}_${Date.now()}`, String(user.id), user.email, 'Código de recuperación enviado']
    );

    const [parteUser, dominio] = user.email.split('@');
    const emailEnmascarado = `${parteUser.slice(0, 2)}***@${dominio}`;

    return res.json({
      ok: true,
      email: user.email,
      email_enmascarado: emailEnmascarado,
      mensaje: `Enviamos un código de 6 dígitos a ${emailEnmascarado}`
    });
  } catch (err) {
    console.error('ERROR RECUPERAR SOLICITAR:', err);
    return res.status(500).json({ ok: false, error: 'Error al procesar la solicitud: ' + err.message });
  }
});

// ==========================================
// RECUPERACIÓN DE CUENTA (PASO 2: VERIFICAR CÓDIGO Y CAMBIAR CONTRASEÑA)
// ==========================================
router.post('/recuperar/confirmar', async (req, res) => {
  const { email, codigo, nueva_contrasena } = req.body || {};

  if (!email || !codigo || !nueva_contrasena) {
    return res.status(400).json({ ok: false, error: 'Completa el correo, el código y la nueva contraseña.' });
  }

  const errPass = V.passwordValida(nueva_contrasena);
  if (errPass) {
    return res.status(400).json({ ok: false, error: errPass });
  }

  const claveEmail = String(email).trim().toLowerCase();
  const registro = codigosRecuperacion.get(claveEmail);

  if (!registro) {
    return res.status(400).json({ ok: false, error: 'No hay un código activo para este correo. Solicita uno nuevo.' });
  }

  if (Date.now() > registro.expira) {
    codigosRecuperacion.delete(claveEmail);
    return res.status(400).json({ ok: false, error: 'El código ha expirado. Solicita uno nuevo.' });
  }

  if (String(codigo).trim() !== registro.codigo) {
    return res.status(400).json({ ok: false, error: 'El código ingresado es incorrecto.' });
  }

  try {
    const hash = await bcrypt.hash(String(nueva_contrasena).trim(), 10);
    await pool.query('UPDATE usuarios SET contrasena = ? WHERE id = ?', [hash, String(registro.userId)]);

    codigosRecuperacion.delete(claveEmail);

    return res.json({
      ok: true,
      mensaje: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.'
    });
  } catch (err) {
    console.error('ERROR RECUPERAR CONFIRMAR:', err);
    return res.status(500).json({ ok: false, error: 'Error al actualizar la contraseña: ' + err.message });
  }
});

// ==========================================
// PERFIL (GET y PUT)
// ==========================================
router.get('/perfil/:id', requireAuth, async (req, res) => {
  try {
    const solicitadoId = String(req.params.id);
    const esPropioPerfil = solicitadoId === String(req.user.id);
    const esAdmin = req.user.rol === 'admin';

    if (!esPropioPerfil && !esAdmin) {
      return res.status(403).json({ ok: false, error: 'No puedes ver el perfil de otro usuario.' });
    }

    const [rows] = await pool.query(
      `SELECT u.id, u.usuario, u.nombre, u.rol, u.codigo_pareja, u.pareja_id,
              COALESCE(u.fecha_relacion, p.fecha_relacion) AS fecha_relacion,
              COALESCE(u.display_name, u.nombre, u.usuario) AS display_name,
              COALESCE(u.color_perfil, '#22d3ee') AS color_perfil
       FROM usuarios u
       LEFT JOIN usuarios p ON p.id = u.pareja_id
       WHERE u.id = ?`,
      [solicitadoId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }

    res.json({ ok: true, usuario: rows[0] });
  } catch (err) {
    console.error('ERROR PERFIL:', err);
    res.status(500).json({ ok: false, error: 'Error al obtener perfil: ' + err.message });
  }
});

router.put('/perfil/:id', requireAuth, async (req, res) => {
  const { usuario, nombre, display_name, color_perfil, fecha_relacion, contrasena_actual, nueva_contrasena } = req.body || {};
  const solicitadoId = String(req.params.id);
  const esPropioPerfil = solicitadoId === String(req.user.id);
  const esAdmin = req.user.rol === 'admin';

  if (!esPropioPerfil && !esAdmin) {
    return res.status(403).json({ ok: false, error: 'No puedes editar el perfil de otro usuario.' });
  }

  if (!usuario || !usuario.trim() || !nombre || !nombre.trim()) {
    return res.status(400).json({ ok: false, error: 'El usuario y el nombre no pueden estar vacíos' });
  }

  const errPerfil = V.primero(
    V.usuarioValido(usuario),
    V.requerido(nombre, 'El nombre visible', { min: 2, max: 150 }),
    V.colorValido(color_perfil),
    V.fechaNoFutura(fecha_relacion, 'La fecha de inicio de la relación'),
    (nueva_contrasena && String(nueva_contrasena).trim()) ? V.passwordValida(nueva_contrasena) : null
  );
  if (errPerfil) {
    return res.status(400).json({ ok: false, error: errPerfil });
  }

  try {
    const [actualRows] = await pool.query('SELECT id, contrasena, pareja_id FROM usuarios WHERE id = ?', [solicitadoId]);
    if (actualRows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado' });
    }
    const actual = actualRows[0];

    if (nueva_contrasena && nueva_contrasena.trim() !== '') {
      if (!contrasena_actual || contrasena_actual.trim() === '') {
        return res.status(400).json({ ok: false, error: 'Debes escribir tu contraseña actual para cambiarla' });
      }
      const passwordActualOk = await validarPassword(contrasena_actual, actual.contrasena);
      if (!passwordActualOk) {
        return res.status(401).json({ ok: false, error: 'La contraseña actual no es correcta' });
      }
    }

    const [duplicadoRows] = await pool.query('SELECT id FROM usuarios WHERE usuario = ? AND id <> ?', [usuario.trim(), solicitadoId]);
    if (duplicadoRows.length > 0) {
      return res.status(409).json({ ok: false, error: 'Ese usuario ya está en uso' });
    }

    const fechaLimpia = fecha_relacion && String(fecha_relacion).trim() !== '' ? String(fecha_relacion).trim() : null;

    if (nueva_contrasena && nueva_contrasena.trim() !== '') {
      const hashNueva = await bcrypt.hash(nueva_contrasena.trim(), 10);
      await pool.query(
        `UPDATE usuarios SET usuario=?, nombre=?, display_name=?, color_perfil=?, fecha_relacion=?, contrasena=? WHERE id=?`,
        [usuario.trim(), nombre.trim(), (display_name || nombre || usuario).trim(), color_perfil || '#22d3ee', fechaLimpia, hashNueva, solicitadoId]
      );
    } else {
      await pool.query(
        `UPDATE usuarios SET usuario=?, nombre=?, display_name=?, color_perfil=?, fecha_relacion=? WHERE id=?`,
        [usuario.trim(), nombre.trim(), (display_name || nombre || usuario).trim(), color_perfil || '#22d3ee', fechaLimpia, solicitadoId]
      );
    }

    if (actual.pareja_id && fechaLimpia) {
      await pool.query('UPDATE usuarios SET fecha_relacion = ? WHERE id = ?', [fechaLimpia, String(actual.pareja_id)]);
    }

    const [finalRows] = await pool.query(
      `SELECT id, usuario, nombre, rol, codigo_pareja, pareja_id, fecha_relacion,
              COALESCE(display_name, nombre, usuario) AS display_name,
              COALESCE(color_perfil, '#22d3ee') AS color_perfil
       FROM usuarios WHERE id = ?`,
      [solicitadoId]
    );

    res.json({ ok: true, message: 'Perfil actualizado correctamente', usuario: finalRows[0] });
  } catch (err) {
    console.error('ERROR ACTUALIZAR PERFIL:', err);
    res.status(500).json({ ok: false, error: 'Error al actualizar perfil: ' + err.message });
  }
});

// ==========================================
// REGISTRO CON EMAIL
// ==========================================
router.post('/register', async (req, res) => {
  const { email, password, nombre, usuario } = req.body;
  const finalUsuario = usuario || (email ? email.split('@')[0] : '');

  if (!email || !password || !nombre) {
    return res.status(400).json({ ok: false, error: 'Faltan email, contraseña o nombre' });
  }

  const errRegistro = V.primero(
    V.requerido(nombre, 'El nombre', { min: 2, max: 150 }),
    V.esEmailValido(email) ? null : 'El correo electrónico no es válido.',
    V.usuarioValido(finalUsuario),
    V.passwordValida(password)
  );
  if (errRegistro) {
    return res.status(400).json({ ok: false, error: errRegistro });
  }

  try {
    const [existeEmail] = await pool.query('SELECT id FROM usuarios WHERE email = ?', [email.toLowerCase()]);
    if (existeEmail.length > 0) {
      return res.status(400).json({ ok: false, error: 'Este correo ya está registrado' });
    }

    const [existeUsuario] = await pool.query('SELECT id FROM usuarios WHERE usuario = ?', [finalUsuario.toLowerCase()]);
    if (existeUsuario.length > 0) {
      return res.status(400).json({ ok: false, error: 'Este nombre de usuario ya está en uso' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const codigoParejaGenerado = Math.random().toString(36).substring(2, 8).toUpperCase();

    await pool.query(
      `INSERT INTO usuarios (email, contrasena, nombre, usuario, verificado, rol, codigo_pareja, activo)
       VALUES (?, ?, ?, ?, 0, 'user', ?, 1)`,
      [email.toLowerCase().trim(), hashedPassword, nombre.trim(), finalUsuario.toLowerCase().trim(), codigoParejaGenerado]
    );

    const [creadoRows] = await pool.query(
      'SELECT id FROM usuarios WHERE email = ? LIMIT 1',
      [email.toLowerCase()]
    );
    const newUserId = String(creadoRows[0]?.id || '');

    try {
      const token = jwt.sign(
        { userId: newUserId, purpose: 'verify' },
        process.env.JWT_SECRET || 'secreto_pause_mariadb_2026',
        { expiresIn: '24h' }
      );
      const link = `https://siga-plai.vercel.app/api/auth/verify-email?token=${token}`;

      await enviarEmail({
        to: email,
        to_name: nombre,
        subject: 'Verifica tu cuenta en SIGA',
        title: 'Bienvenido a SIGA',
        message: `Hola ${nombre}, gracias por crear tu cuenta en SIGA. Verifica tu correo entrando aquí: ${link}`,
        html: `<h2>Bienvenido a SIGA</h2><p>Haz clic para verificar:</p><a href="${link}">Verificar Cuenta</a><p>Expira en 24 horas.</p>`
      });
    } catch (emailErr) {
      console.warn('No se pudo enviar el correo de verificación:', emailErr.message);
    }

    res.json({
      ok: true,
      id: newUserId,
      codigo_pareja: codigoParejaGenerado,
      mensaje: 'Cuenta creada. Revisa tu correo para verificarla.'
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Error al crear la cuenta: ' + err.message });
  }
});

// ==========================================
// VINCULACIÓN DE PAREJA
// ==========================================
router.post('/vincular', async (req, res) => {
  const { usuario_id, codigo_pareja } = req.body;

  if (!usuario_id || !codigo_pareja) {
    return res.status(400).json({ ok: false, error: 'Faltan parámetros requeridos.' });
  }

  try {
    if (!/^[A-Z0-9]{6}$/.test(String(codigo_pareja).trim().toUpperCase())) {
      return res.status(400).json({ ok: false, error: 'El código debe tener 6 caracteres (letras y números).' });
    }

    const [solicitanteRows] = await pool.query(
      'SELECT id, pareja_id FROM usuarios WHERE id = ? AND activo = 1 AND eliminado_en IS NULL LIMIT 1',
      [String(usuario_id)]
    );
    if (solicitanteRows.length === 0) {
      return res.status(404).json({ ok: false, error: 'Usuario no encontrado o inactivo.' });
    }
    if (solicitanteRows[0].pareja_id) {
      return res.status(400).json({ ok: false, error: 'Tu cuenta ya está vinculada con una pareja.' });
    }

    const [targetRows] = await pool.query(
      'SELECT id, pareja_id FROM usuarios WHERE codigo_pareja = ? AND activo = 1 AND eliminado_en IS NULL LIMIT 1',
      [codigo_pareja.trim().toUpperCase()]
    );

    if (targetRows.length === 0) {
      return res.status(404).json({ ok: false, error: 'El código de vinculación no existe.' });
    }

    const pareja = targetRows[0];

    if (String(pareja.id) === String(usuario_id)) {
      return res.status(400).json({ ok: false, error: 'No puedes vincularte con tu propio código.' });
    }

    if (pareja.pareja_id) {
      return res.status(400).json({ ok: false, error: 'Esta pareja ya está vinculada con otra cuenta.' });
    }

    await pool.query('UPDATE usuarios SET pareja_id = ? WHERE id = ?', [String(pareja.id), String(usuario_id)]);
    await pool.query('UPDATE usuarios SET pareja_id = ? WHERE id = ?', [String(usuario_id), String(pareja.id)]);
    await pool.query(
      'UPDATE usuarios SET fecha_relacion = COALESCE(fecha_relacion, CURRENT_DATE) WHERE id IN (?, ?)',
      [String(usuario_id), String(pareja.id)]
    );
    await pool.query(
      `INSERT INTO parejas_historial (id, usuario_a, usuario_b, accion, realizado_por, motivo)
       VALUES (?, ?, ?, 'vinculada', ?, 'Vinculación con código de pareja')`,
      [crypto.randomUUID(), String(usuario_id), String(pareja.id), String(usuario_id)]
    ).catch(err => console.warn('No se pudo registrar historial de pareja:', err.message));

    res.json({ ok: true, message: 'Vinculación completada con éxito.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: 'Error interno al procesar la vinculación: ' + err.message });
  }
});

module.exports = router;
