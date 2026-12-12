/* ======================================================
   SIGA — utils/validaciones.js
   Validaciones compartidas por todas las rutas del backend.
   Cada validador devuelve null si todo está bien, o un
   mensaje de error listo para mostrar al usuario.
   ====================================================== */

const ZONA_HORARIA = process.env.TZ_SIGA || 'America/La_Paz';

// Fecha de hoy (YYYY-MM-DD) en la zona horaria de la pareja, no la del servidor
function hoyISO() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());
}

// Hora actual (HH:MM) en la zona horaria de la pareja
function ahoraHHMM() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(new Date());
}

function texto(valor) {
  if (valor === undefined || valor === null) return '';
  return String(valor).trim();
}

function esFechaValida(valor) {
  const v = texto(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T12:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function esHoraValida(valor) {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(texto(valor));
}

function esUrlValida(valor) {
  const v = texto(valor);
  if (!v) return false;
  try {
    const u = new URL(v);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function esEmailValido(valor) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(texto(valor));
}

function requerido(valor, campo, { min = 1, max = null } = {}) {
  const v = texto(valor);
  if (!v) return `${campo} es obligatorio.`;
  if (v.length < min) return `${campo} debe tener al menos ${min} caracteres.`;
  if (max && v.length > max) return `${campo} no puede superar ${max} caracteres.`;
  return null;
}

function opcionalMax(valor, campo, max) {
  const v = texto(valor);
  if (v && v.length > max) return `${campo} no puede superar ${max} caracteres.`;
  return null;
}

function urlOpcional(valor, campo) {
  const v = texto(valor);
  if (v && !esUrlValida(v)) return `${campo} debe ser un enlace válido (http:// o https://).`;
  if (v.length > 2000) return `${campo} es demasiado largo.`;
  return null;
}

function fechaOpcional(valor, campo) {
  const v = texto(valor);
  if (v && !esFechaValida(v)) return `${campo} no tiene un formato de fecha válido.`;
  return null;
}

// La fecha no puede ser anterior a hoy
function fechaNoPasada(valor, campo = 'La fecha') {
  const v = texto(valor);
  if (!v) return `${campo} es obligatoria.`;
  if (!esFechaValida(v)) return `${campo} no tiene un formato válido.`;
  if (v < hoyISO()) return `${campo} no puede estar en el pasado.`;
  return null;
}

// La fecha no puede ser posterior a hoy (recuerdos, inicio de relación, etc.)
function fechaNoFutura(valor, campo = 'La fecha') {
  const v = texto(valor);
  if (!v) return null;
  if (!esFechaValida(v)) return `${campo} no tiene un formato válido.`;
  if (v > hoyISO()) return `${campo} no puede estar en el futuro.`;
  return null;
}

// Fecha + hora no pueden haber pasado ya
function momentoNoPasado(fecha, hora, campo = 'La fecha y hora') {
  const errFecha = fechaNoPasada(fecha, 'La fecha');
  if (errFecha) return errFecha;
  if (!esHoraValida(hora)) return 'La hora no tiene un formato válido (HH:MM).';
  if (texto(fecha) === hoyISO() && texto(hora).slice(0, 5) <= ahoraHHMM()) {
    return `${campo} ya pasó. Elige un horario posterior a la hora actual.`;
  }
  return null;
}

function usuarioValido(valor) {
  const v = texto(valor);
  if (!/^[a-zA-Z0-9_.]{2,30}$/.test(v)) {
    return 'El usuario debe tener entre 2 y 30 caracteres (letras, números, punto o guion bajo, sin espacios).';
  }
  return null;
}

function passwordValida(valor) {
  const v = texto(valor);
  if (v.length < 6) return 'La contraseña debe tener al menos 6 caracteres.';
  if (v.length > 72) return 'La contraseña no puede superar 72 caracteres.';
  return null;
}

function colorValido(valor) {
  const v = texto(valor);
  if (v && !/^#[0-9a-fA-F]{6}$/.test(v)) return 'El color de perfil no es válido.';
  return null;
}

function enLista(valor, lista, campo) {
  if (!lista.includes(texto(valor))) return `${campo} no es válido.`;
  return null;
}

// Devuelve el primer error encontrado (o null)
function primero(...errores) {
  return errores.find(Boolean) || null;
}

module.exports = {
  hoyISO,
  ahoraHHMM,
  texto,
  esFechaValida,
  esHoraValida,
  esUrlValida,
  esEmailValido,
  requerido,
  opcionalMax,
  urlOpcional,
  fechaOpcional,
  fechaNoPasada,
  fechaNoFutura,
  momentoNoPasado,
  usuarioValido,
  passwordValida,
  colorValido,
  enLista,
  primero
};
