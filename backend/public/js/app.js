/* ============================================================
   SIGA — app.js (Versión Corregida: Barra Lateral Colapsable,
   Escapado Seguro, Bearer Token y Soporte Completo de Perfil)
   ============================================================ */

'use strict';

// ── ESTADO GLOBAL ──────────────────────────────────────────
const state = {
  currentPage: 'dashboard',
  currentUser: null,
  tiempoUser: null,
  modalType: null,
  modalEditId: null
};

const API_BASE = '';

// ── ESCAPE HTML Y ATRIBUTOS SEGURO ─────────────────────────
function esc(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\x22/g, '&quot;')
    .replace(/\x27/g, '&#39;');
}

function escAttr(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/\x22/g, '&quot;')
    .replace(/\x27/g, '&#39;')
    .replace(/\x60/g, '&#96;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
// ── GESTIÓN DE TOKEN Y SESIÓN LOCAL ────────────────────────
function getAuthToken() {
  if (state.currentUser) {
    const direct = state.currentUser.token || state.currentUser.accessToken || state.currentUser.jwt;
    if (direct) return direct;
  }
  try {
    const t = sessionStorage.getItem('siga_token') || localStorage.getItem('siga_token');
    if (t) return t;
    const saved = JSON.parse(sessionStorage.getItem('siga_user') || localStorage.getItem('siga_user') || 'null');
    return (saved && (saved.token || saved.accessToken || saved.jwt)) || null;
  } catch (e) {
    return null;
  }
}

function setAuthToken(token) {
  if (!token) return;
  try {
    sessionStorage.setItem('siga_token', token);
    localStorage.setItem('siga_token', token);
  } catch (e) {}
}

function persistUserSession(userObj) {
  if (!userObj) return;
  const prevToken = getAuthToken();
  const token = userObj.token || userObj.accessToken || userObj.jwt || prevToken;
  const finalUser = token ? Object.assign({}, userObj, { token: token }) : Object.assign({}, userObj);
  state.currentUser = finalUser;
  if (token) setAuthToken(token);
  try {
    sessionStorage.setItem('siga_user', JSON.stringify(finalUser));
    localStorage.setItem('siga_user', JSON.stringify(finalUser));
  } catch (e) {}
}

function clearAuthSession() {
  state.currentUser = null;
  state.tiempoUser = null;
  try {
    sessionStorage.removeItem('siga_user');
    sessionStorage.removeItem('siga_token');
    sessionStorage.removeItem('siga_tiempo_user');
    localStorage.removeItem('siga_user');
    localStorage.removeItem('siga_token');
  } catch (e) {}
}

// ── API HELPER ─────────────────────────────────────────────
async function api(method, path, body) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { error: 'Sin conexión a internet.', offline: true };
  }

  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }

  const opts = {
    method: method,
    headers: headers,
    credentials: 'same-origin'
  };
  if (body !== undefined) opts.body = JSON.stringify(body);

  let res;
  try {
    res = await fetch(API_BASE + path, opts);
  } catch (err) {
    return { error: 'Error de red o sin conexión.', offline: true };
  }

  if (res.status === 401 && path !== '/api/auth/login') {
    clearAuthSession();
    const appEl = document.getElementById('app');
    const loginEl = document.getElementById('login-screen');
    if (appEl) appEl.classList.remove('visible');
    if (loginEl) loginEl.style.display = 'flex';
    return { error: 'Sesión expirada. Inicia sesión nuevamente.' };
  }
  return res.json();
}

// ── TOAST ──────────────────────────────────────────────────
function toast(msg) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

// ── FORMATO FECHA ──────────────────────────────────────────
function normalizarFecha(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }
  const s = String(val).trim();
  if (!s) return '';
  if (s.includes('T')) return s.split('T')[0];
  if (s.includes(' ')) return s.split(' ')[0];
  return s;
}

function formatFecha(fechaStr) {
  const limpia = normalizarFecha(fechaStr);
  if (!limpia) return 'Sin fecha';
  const partes = limpia.split('-');
  if (partes.length < 3) return limpia;
  const y = partes[0];
  const m = partes[1];
  const d = partes[2];
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  return parseInt(d, 10) + ' ' + (meses[parseInt(m, 10) - 1] || m) + ' ' + y;
}

function formatFechaLarga(fechaStr) {
  const limpia = normalizarFecha(fechaStr);
  if (!limpia) return '';
  const partes = limpia.split('-');
  if (partes.length < 3) return limpia;
  const y = partes[0];
  const m = partes[1];
  const d = partes[2];
  const meses = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const fecha = new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10));
  const dias = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  return dias[fecha.getDay()] + ' ' + parseInt(d, 10) + ' de ' + (meses[parseInt(m, 10) - 1] || m) + ' ' + y;
}

function formatHora(horaStr) {
  if (!horaStr) return '';
  return String(horaStr).slice(0, 5);
}

function formatFechaHora(fechaStr) {
  if (!fechaStr) return '';
  const d = new Date(fechaStr);
  if (Number.isNaN(d.getTime())) return String(fechaStr);
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

// ── LOGIN PRINCIPAL ────────────────────────────────────────
async function doLogin() {
  const userInput = document.getElementById('login-user');
  const passInput = document.getElementById('login-pass');
  const err = document.getElementById('login-error');

  if (!userInput || !passInput) return;

  const user = userInput.value.trim();
  const pass = passInput.value;

  if (!user || !pass) {
    if (err) err.textContent = 'Completa los campos.';
    return;
  }

  try {
    const data = await api('POST', '/api/auth/login', { usuario: user, contrasena: pass });

    if (data && data.ok) {
      persistUserSession(data);

      if (err) err.textContent = '';

      const loginScreen = document.getElementById('login-screen');
      const appScreen = document.getElementById('app');

      if (loginScreen) loginScreen.style.display = 'none';
      if (appScreen) appScreen.classList.add('visible');

      actualizarUsuarioSidebar();
      aplicarEstadoSidebar();

      if (typeof window.initSigyWidget === 'function') {
        window.initSigyWidget();
      }

      if (typeof window.mostrarSeccionSIGA === 'function') {
        window.mostrarSeccionSIGA('dashboard');
      } else {
        navigateTo('dashboard');
      }
    } else {
      if (err) err.textContent = (data && data.error) || 'Usuario o contraseña incorrectos.';
    }
  } catch (e) {
    if (err) err.textContent = 'Error de conexión con el servidor.';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const passInput = document.getElementById('login-pass');
  if (passInput) {
    passInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') doLogin();
    });
  }

  const tiempoPass = document.getElementById('t-pass');
  if (tiempoPass) {
    tiempoPass.addEventListener('keydown', e => {
      if (e.key === 'Enter') loginTiempo();
    });
  }
});

async function doLogout() {
  try {
    await api('POST', '/api/auth/logout');
  } catch (e) {}

  if (typeof window.destroySigyWidget === 'function') {
    window.destroySigyWidget();
  }

  clearAuthSession();

  const appEl = document.getElementById('app');
  const loginEl = document.getElementById('login-screen');
  const passEl = document.getElementById('login-pass');
  const errEl = document.getElementById('login-error');

  if (appEl) appEl.classList.remove('visible');
  if (loginEl) loginEl.style.display = 'flex';
  if (passEl) passEl.value = '';
  if (errEl) errEl.textContent = '';
  document.body.classList.remove('siga-aniversario');
}

function esAdmin() {
  return Boolean(state.currentUser && state.currentUser.rol === 'admin');
}

function actualizarRolAdminUI() {
  const btn = document.getElementById('nav-admin-panel');
  if (btn) btn.style.display = esAdmin() ? 'flex' : 'none';
}

function actualizarUsuarioSidebar() {
  const userEl = document.getElementById('sidebar-user');
  if (!userEl) return;

  if (!state.currentUser) {
    userEl.textContent = '—';
    actualizarRolAdminUI();
    return;
  }

  const color = state.currentUser.color || '#22d3ee';
  const nombre = state.currentUser.display_name || state.currentUser.usuario || '—';

  userEl.innerHTML =
    '<span class="user-dot" style="background:' + escAttr(color) + ';color:' + escAttr(color) + ';"></span>' +
    '<span>' + esc(nombre) + '</span>';

  actualizarRolAdminUI();
}

// ── SIDEBAR Y NAVEGACIÓN ───────────────────────────────────
const SIDEBAR_COLLAPSED_KEY = 'siga_sidebar_collapsed';

function aplicarEstadoSidebar() {
  let colapsada = false;
  try {
    colapsada = localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch (e) {}

  document.body.classList.toggle('sidebar-collapsed', colapsada);

  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  if (toggleBtn) {
    toggleBtn.title = colapsada ? 'Mostrar barra lateral' : 'Ocultar barra lateral';
    toggleBtn.setAttribute('aria-label', toggleBtn.title);
    toggleBtn.setAttribute('aria-expanded', colapsada ? 'false' : 'true');
    const icon = toggleBtn.querySelector('.sidebar-toggle-icon');
    if (icon) icon.textContent = colapsada ? '▶' : '◀';
  }
}

function toggleSidebarCollapse() {
  const seraColapsada = !document.body.classList.contains('sidebar-collapsed');
  document.body.classList.toggle('sidebar-collapsed', seraColapsada);

  try {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, seraColapsada ? '1' : '0');
  } catch (e) {}

  aplicarEstadoSidebar();
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebar-overlay');
  if (sb) sb.classList.toggle('open');
  if (ov) ov.classList.toggle('open');
}

function closeSidebar() {
  const sb = document.getElementById('sidebar');
  const ov = document.getElementById('sidebar-overlay');
  if (sb) sb.classList.remove('open');
  if (ov) ov.classList.remove('open');
}

function forzarSeccion(page) {
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.display = 'none';
  });

  const target = document.getElementById('page-' + page);
  if (target) {
    target.classList.add('active');
    target.style.display = 'block';
  }

  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const textos = {
    dashboard: 'Dashboard',
    recuerdos: 'Recuerdos',
    citas: 'Nuestros planes',
    playlist: 'Playlist',
    razones: 'Razones',
    promesas: 'Promesas',
    carta: 'Carta',
    tiempo: '¿Nos vemos?',
    eventos: 'Misiones SIGA',
    cajita: 'Cajita especial',
    analisis: 'Análisis SIGA',
    espacio: 'Mi espacio',
    calma: 'Modo avión',
    admin: 'Panel admin',
    'sigy-intro': 'SIGy',
    pregunta: 'Pregunta final'
  };

  const label = textos[page];
  if (label) {
    document.querySelectorAll('.nav-item').forEach(n => {
      if (n.textContent.trim().includes(label)) {
        n.classList.add('active');
      }
    });
  }
}

function navigateTo(page) {
  state.currentPage = page;
  forzarSeccion(page);
  closeSidebar();

  if (typeof window.mostrarSeccionSIGA === 'function' && window.mostrarSeccionSIGA !== navigateTo) {
    window.mostrarSeccionSIGA(page);
    return;
  }

  const loaders = {
    dashboard: loadDashboard,
    recuerdos: loadRecuerdos,
    citas: loadCitas,
    playlist: loadPlaylist,
    razones: loadRazones,
    promesas: loadPromesas,
    carta: loadCarta,
    cajita: loadCajita,
    eventos: () => typeof loadEventos === 'function' && loadEventos(),
    espacio: () => typeof loadEspacio === 'function' && loadEspacio(),
    admin: () => typeof loadAdminPanel === 'function' && loadAdminPanel(),
    calma: loadCalma,
    analisis: () => typeof cargarAnalisisPagina === 'function' && cargarAnalisisPagina(),
    tiempo: initTiempoPage
  };

  if (loaders[page]) loaders[page]();
}

// ── DASHBOARD Y SINCRONIZACIÓN DE PROGRESO ─────────────────
const frasesDelDia = [
  'No hace falta correr: lo bonito también crece despacio.',
  'A veces cuidar a alguien es simplemente estar sin presionar.',
  'Un detalle pequeño en el momento justo vale más que mil palabras.',
  'Incluso los días tranquilos forman parte de una buena historia.',
  'Lo real no exige perfección; pide presencia, calma y verdad.',
  'Hoy basta con hacer que el otro sienta paz al entrar aquí.',
  'Cada recuerdo guardado es una prueba de que hubo cariño real.'
];

function obtenerFraseDelDia() {
  const hoy = new Date();
  const indice = (hoy.getFullYear() + hoy.getMonth() + hoy.getDate()) % frasesDelDia.length;
  return frasesDelDia[indice];
}

function normalizarDatosProgreso(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const pts = Number(raw.puntos ?? raw.puntos_totales ?? raw.total_puntos ?? raw.points ?? 0);
  const completadas = Number(raw.completadas ?? raw.total_completadas ?? 0);
  const hoy = Number(raw.hoy ?? raw.completadas_hoy ?? 0);

  let lvl = 1;
  let nombre = 'Primeros destellos';
  let emoji = '🏆';
  let siguiente = 100;
  let progresoPct = 0;
  let faltan = 100;

  if (raw.nivel && typeof raw.nivel === 'object') {
    lvl = Number(raw.nivel.nivel || 1);
    nombre = raw.nivel.nombre || nombre;
    emoji = raw.nivel.emoji || emoji;
    siguiente = raw.nivel.siguiente ?? null;
    progresoPct = Number(raw.nivel.progreso ?? 0);
    faltan = Number(raw.nivel.faltan ?? (siguiente ? Math.max(0, siguiente - pts) : 0));
  } else {
    lvl = Number(raw.nivel ?? 1);
    nombre = raw.nombre_nivel || raw.nivel_nombre || (
      lvl === 1 ? 'Primeros destellos' :
      lvl === 2 ? 'Chispa constante' :
      lvl === 3 ? 'Complicidad real' :
      lvl === 4 ? 'Vínculo fuerte' : 'Historia legendaria'
    );
    siguiente = raw.siguiente_nivel ?? (lvl * 100);
    const base = (lvl - 1) * 100;
    progresoPct = siguiente ? Math.min(100, Math.max(0, Math.round(((pts - base) / (siguiente - base)) * 100))) : 100;
    faltan = siguiente ? Math.max(0, siguiente - pts) : 0;
  }

  return {
    puntos: pts,
    completadas: completadas,
    hoy: hoy,
    nivel: {
      nivel: lvl,
      nombre: nombre,
      emoji: emoji,
      siguiente: siguiente,
      progreso: progresoPct,
      faltan: faltan
    }
  };
}

function pintarProgresoEnUI(data) {
  const prog = normalizarDatosProgreso(data);
  if (!prog) return;

  const nivel = prog.nivel;
  const puntosEl = document.getElementById('misiones-puntos-total');
  const nombreEl = document.getElementById('misiones-nivel-nombre');
  const textoEl = document.getElementById('misiones-nivel-texto');
  const barEl = document.getElementById('misiones-progress-bar');
  const detalleEl = document.getElementById('misiones-progreso-detalle');

  if (puntosEl) puntosEl.textContent = prog.puntos;
  if (nombreEl) nombreEl.textContent = nivel.emoji + ' Nivel ' + nivel.nivel + ' — ' + nivel.nombre;
  if (textoEl) textoEl.textContent = prog.completadas + ' misiones cumplidas · ' + prog.hoy + ' hoy';
  if (barEl) barEl.style.width = nivel.progreso + '%';
  if (detalleEl) {
    detalleEl.textContent = nivel.siguiente
      ? prog.puntos + ' / ' + nivel.siguiente + ' pts · faltan ' + nivel.faltan
      : prog.puntos + ' pts · nivel máximo simbólico';
  }
}

async function sincronizarProgresoRapido(forzar) {
  const uid = (state.currentUser && state.currentUser.id) || 'default';
  const cacheKey = 'siga_progreso_' + uid;

  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (cachedRaw) {
      pintarProgresoEnUI(JSON.parse(cachedRaw));
    }
  } catch (e) {}

  try {
    const res = await api('GET', '/api/eventos/progreso');
    if (res && !res.error && !res.skipped) {
      pintarProgresoEnUI(res);
      try {
        localStorage.setItem(cacheKey, JSON.stringify(res));
      } catch (e) {}
    } else if (typeof cargarProgresoMisiones === 'function') {
      await cargarProgresoMisiones();
    }
  } catch (err) {
    if (typeof cargarProgresoMisiones === 'function') {
      try { await cargarProgresoMisiones(); } catch (e) {}
    }
  }
}

async function loadDashboard() {
  try {
    const fraseEl = document.getElementById('frase-dia-text');
    if (fraseEl) fraseEl.textContent = obtenerFraseDelDia();

    const data = await api('GET', '/api/dashboard/resumen');
    if (!data || data.error) return;

    const elRec = document.getElementById('stat-recuerdos');
    const elCit = document.getElementById('stat-citas');
    const elRaz = document.getElementById('stat-razones');
    const elDia = document.getElementById('stat-dias');

    if (elRec) elRec.textContent = data.totalRecuerdos ?? data.recuerdos ?? 0;
    if (elCit) elCit.textContent = data.citasPendientes ?? data.citas ?? 0;
    if (elRaz) elRaz.textContent = data.totalRazones ?? data.razones ?? 0;

    let inicio = null;
    const fechaUser = (state.currentUser && state.currentUser.fecha_relacion) ? normalizarFecha(state.currentUser.fecha_relacion) : null;
    const fechaDash = data.fecha_relacion ? normalizarFecha(data.fecha_relacion) : null;

    if (fechaUser) {
      inicio = new Date(fechaUser + 'T00:00:00');
    } else if (fechaDash) {
      inicio = new Date(fechaDash + 'T00:00:00');
    } else {
      inicio = new Date('2025-11-28T00:00:00');
    }

    const hoy = new Date();
    const dias = Math.max(0, Math.floor((hoy - inicio) / 86400000));
    if (elDia) elDia.textContent = dias;

    const hora = hoy.getHours();
    const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
    const nombre = (state.currentUser && state.currentUser.display_name) ? ', ' + state.currentUser.display_name : '';

    const esAniversarioMes = (hoy.getDate() === inicio.getDate()) && (hoy >= inicio) && (dias > 0);
    const welcomeEl = document.getElementById('welcome-msg');

    if (welcomeEl) {
      if (esAniversarioMes) {
        document.body.classList.add('siga-aniversario');
        const mesesCumplidos = Math.max(1, Math.round(dias / 30.4375));
        welcomeEl.innerHTML = '<span style="color:var(--accent-pink); font-weight:700;">🎉 ¡Feliz Mes #' + mesesCumplidos + esc(nombre) + '! 💕</span>';
      } else {
        document.body.classList.remove('siga-aniversario');
        welcomeEl.textContent = saludo + nombre + ' ♡';
      }
    }

    if (data.progreso) {
      pintarProgresoEnUI(data.progreso);
    }

    await sincronizarProgresoRapido();

    if (typeof loadDashboardMatchAlert === 'function') {
      await loadDashboardMatchAlert();
    }
  } catch (err) {
    console.error('Error dashboard:', err);
  }
}

// ── RECUERDOS ──────────────────────────────────────────────
window.recuerdosCache = [];

function editarRecuerdoSeguro(id) {
  const r = window.recuerdosCache.find(item => String(item.id) === String(id));
  if (!r) return;
  openModal('recuerdos', r.id, r.titulo || '', r.fecha || '', r.descripcion || '', r.imagen || '', r.enlace || '');
}

async function loadRecuerdos() {
  const container = document.getElementById('list-recuerdos');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/recuerdos');

  if (!Array.isArray(data) || !data.length) {
    window.recuerdosCache = [];
    container.innerHTML = emptyState('🌸', 'Aún no hay recuerdos guardados.<br>Agrega el primero arriba.');
    return;
  }

  window.recuerdosCache = data;

  container.innerHTML = data.map(r => {
    const safeId = escAttr(r.id);
    const urlImg = r.imagen && /^https?:\/\//i.test(r.imagen) ? r.imagen : '';
    const urlLink = r.enlace && /^https?:\/\//i.test(r.enlace) ? r.enlace : '';

    return (
      '<div class="item-card recuerdo-card">' +
        (urlImg
          ? '<div class="recuerdo-img-wrap"><img class="recuerdo-img" src="' + escAttr(urlImg) + '" alt="' + escAttr(r.titulo) + '" loading="lazy" onerror="this.parentElement.style.display=\'none\'"/></div>'
          : '') +
        '<div class="item-header">' +
          '<div class="item-title">' + esc(r.titulo) + '</div>' +
          (r.fecha ? '<span style="font-size:0.78rem;color:var(--text-muted);">' + formatFecha(r.fecha) + '</span>' : '') +
        '</div>' +
        (r.de_mision ? '<span class="badge badge-mision-evidencia">📸 Misión cumplida' + (r.mision_titulo ? ' · ' + esc(r.mision_titulo) : '') + '</span>' : '') +
        (r.descripcion ? '<div class="item-desc">' + esc(r.descripcion) + '</div>' : '') +
        (urlLink ? '<a class="btn-link-recuerdo" href="' + escAttr(urlLink) + '" target="_blank" rel="noopener noreferrer">Abrir recuerdo / enlace ↗</a>' : '') +
        '<div class="item-actions">' +
          '<button class="btn btn-sm btn-edit" onclick="editarRecuerdoSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'recuerdos\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ── CITAS / PLANES ─────────────────────────────────────────
window.citasCache = [];

function editarCitaSeguro(id) {
  const c = window.citasCache.find(item => String(item.id) === String(id));
  if (!c) return;
  openModal('citas', c.id, c.titulo || '', c.fecha || '', c.descripcion || '', c.estado || 'pendiente');
}

async function loadCitas() {
  const container = document.getElementById('list-citas');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/citas');
  const estadoLabel = { pendiente: 'Pendiente', cumplida: 'Cumplida ♡', cancelada: 'Cancelada' };

  if (!Array.isArray(data) || !data.length) {
    window.citasCache = [];
    container.innerHTML = emptyState('📅', 'No hay planes aún.<br>¿Cuándo nos vemos?');
    cargarBuzonCitas();
    return;
  }

  window.citasCache = data;

  container.innerHTML = data.map(c => {
    const safeId = escAttr(c.id);
    return (
      '<div class="item-card">' +
        '<div class="item-header">' +
          '<div class="item-title">' + esc(c.titulo) + '</div>' +
          '<span class="badge badge-' + escAttr(c.estado || 'pendiente') + '">' + esc(estadoLabel[c.estado] || c.estado) + '</span>' +
        '</div>' +
        (c.fecha ? '<div class="item-meta">📆 ' + formatFecha(c.fecha) + '</div>' : '') +
        (c.descripcion ? '<div class="item-desc">' + esc(c.descripcion) + '</div>' : '') +
        '<div class="item-actions">' +
          (c.estado === 'pendiente' ? '<button class="btn btn-sm" onclick="toggleCitaEstado(\'' + safeId + '\', \'cumplida\')">✓ Cumplida</button>' : '') +
          '<button class="btn btn-sm btn-edit" onclick="editarCitaSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'citas\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');

  cargarBuzonCitas();
}

async function toggleCitaEstado(id, estado) {
  await api('PUT', '/api/citas/' + encodeURIComponent(id), { estado: estado });
  toast('Actualizado ♡');
  loadCitas();
}

// ── BUZÓN DE SOLICITUDES DE CITA ─────────────────────────────
let buzonPropuestasCache = [];

function asegurarContenedorBuzon() {
  let box = document.getElementById('buzon-citas-box');
  if (box) return box;
  const page = document.getElementById('page-citas');
  if (!page) return null;
  box = document.createElement('div');
  box.id = 'buzon-citas-box';
  box.className = 'buzon-box';
  page.appendChild(box);
  return box;
}

async function cargarBuzonCitas() {
  const box = asegurarContenedorBuzon();
  if (!box) return;
  box.innerHTML = '<div class="buzon-cargando">Cargando buzón de citas...</div>';
  try {
    const data = await api('GET', '/api/citas/propuestas');
    if (!data || data.ok === false) {
      box.innerHTML = '';
      return;
    }
    buzonPropuestasCache = data.propuestas || [];
    const miId = state.currentUser && state.currentUser.id;
    const pendientes = buzonPropuestasCache.filter(p => ['pendiente', 'reagendada'].includes(p.estado));
    const etiquetas = {
      pendiente: 'Pendiente',
      reagendada: 'Reagendada',
      aceptada: 'Aceptada',
      rechazada: 'Rechazada',
      cancelada: 'Cancelada'
    };
    const colores = {
      pendiente: '#fbbf24',
      reagendada: '#38bdf8',
      aceptada: '#4ade80',
      rechazada: '#f87171',
      cancelada: '#9ca3af'
    };

    box.innerHTML =
      '<div class="buzon-header">' +
        '<h3>💌 Buzón de citas ' + (pendientes.length ? '<span class="buzon-contador">' + pendientes.length + '</span>' : '') + '</h3>' +
        '<button class="btn-add" onclick="abrirModalPropuestaNueva()">+ Proponer cita</button>' +
      '</div>' +
      (buzonPropuestasCache.length === 0
        ? '<p class="buzon-vacio">Todavía no hay propuestas de cita. Proponle un plan a tu pareja.</p>'
        : buzonPropuestasCache.map(p => {
            const safeId = escAttr(p.id);
            const activa = ['pendiente', 'reagendada'].includes(p.estado);
            const meTocaResponder = activa && p.ultimo_turno_de !== miId;
            const soyEmisor = p.emisor_id === miId;
            const fecha = p.fecha_propuesta ? formatFecha(p.fecha_propuesta) : '';
            const hora = p.hora_propuesta ? String(p.hora_propuesta).slice(0, 5) : '';
            return (
              '<div class="buzon-item" style="border-left-color:' + (colores[p.estado] || '#a78bfa') + ';">' +
                '<div class="buzon-item-top">' +
                  '<strong>' + esc(p.titulo) + '</strong>' +
                  '<span class="buzon-estado" style="color:' + (colores[p.estado] || '#a78bfa') + ';">' + esc(etiquetas[p.estado] || p.estado) + '</span>' +
                '</div>' +
                '<div class="buzon-meta">Propuesta por ' + esc(p.emisor_nombre || 'Usuario') + ' · 📅 ' + fecha + ' 🕐 ' + hora + (p.lugar ? ' · 📍 ' + esc(p.lugar) : '') + '</div>' +
                (p.descripcion ? '<div class="buzon-desc">' + esc(p.descripcion) + '</div>' : '') +
                (p.mensaje_respuesta ? '<div class="buzon-msg">💬 “' + esc(p.mensaje_respuesta) + '”</div>' : '') +
                '<div class="buzon-acciones">' +
                  (meTocaResponder
                    ? '<button class="btn btn-sm btn-buzon-ok" onclick="responderPropuesta(\'' + safeId + '\', \'aceptar\')">✓ Aceptar</button>' +
                      '<button class="btn btn-sm" onclick="abrirModalReagendar(\'' + safeId + '\')">🗓️ Reagendar</button>' +
                      '<button class="btn btn-sm btn-delete" onclick="responderPropuesta(\'' + safeId + '\', \'rechazar\')">✕ Rechazar</button>'
                    : activa ? '<span class="buzon-esperando">Esperando respuesta de tu pareja...</span>' : '') +
                  (activa && soyEmisor ? '<button class="btn btn-sm" onclick="cancelarPropuesta(\'' + safeId + '\')">Cancelar</button>' : '') +
                '</div>' +
              '</div>'
            );
          }).join('')
      );
  } catch (err) {
    console.error('Error al cargar buzón:', err);
  }
}

function abrirModalPropuestaNueva() {
  document.getElementById('modal-propuesta-title').textContent = 'Proponer una cita 💌';
  document.getElementById('prop-id').value = '';
  document.getElementById('prop-modo').value = 'nueva';
  document.getElementById('prop-bloque-datos').style.display = 'block';
  document.getElementById('prop-bloque-mensaje').style.display = 'none';
  document.getElementById('prop-titulo').value = '';
  document.getElementById('prop-lugar').value = '';
  document.getElementById('prop-descripcion').value = '';
  document.getElementById('prop-fecha').value = '';
  document.getElementById('prop-hora').value = '';
  document.getElementById('prop-mensaje').value = '';
  document.getElementById('prop-error').textContent = '';
  document.getElementById('prop-btn-guardar').textContent = 'Enviar propuesta';
  document.getElementById('modal-propuesta').classList.add('open');
}

function abrirModalReagendar(id) {
  const p = buzonPropuestasCache.find(x => String(x.id) === String(id));
  document.getElementById('modal-propuesta-title').textContent = 'Reagendar: ' + (p ? p.titulo : 'cita');
  document.getElementById('prop-id').value = id;
  document.getElementById('prop-modo').value = 'reagendar';
  document.getElementById('prop-bloque-datos').style.display = 'none';
  document.getElementById('prop-bloque-mensaje').style.display = 'block';
  document.getElementById('prop-fecha').value = p && p.fecha_propuesta ? normalizarFecha(p.fecha_propuesta) : '';
  document.getElementById('prop-hora').value = p && p.hora_propuesta ? String(p.hora_propuesta).slice(0, 5) : '';
  document.getElementById('prop-mensaje').value = '';
  document.getElementById('prop-error').textContent = '';
  document.getElementById('prop-btn-guardar').textContent = 'Enviar nueva fecha';
  document.getElementById('modal-propuesta').classList.add('open');
}

async function guardarPropuesta() {
  const modo = document.getElementById('prop-modo').value;
  const id = document.getElementById('prop-id').value;
  const fecha = document.getElementById('prop-fecha').value;
  const hora = document.getElementById('prop-hora').value;
  const errEl = document.getElementById('prop-error');
  errEl.textContent = '';

  if (!fecha || !hora) {
    errEl.textContent = 'Selecciona fecha y hora.';
    return;
  }

  const btn = document.getElementById('prop-btn-guardar');
  btn.disabled = true;
  try {
    let data;
    if (modo === 'reagendar') {
      data = await api('PUT', '/api/citas/propuestas/' + encodeURIComponent(id) + '/responder', {
        accion: 'reagendar',
        fecha_propuesta: fecha,
        hora_propuesta: hora,
        mensaje: document.getElementById('prop-mensaje').value.trim()
      });
    } else {
      const titulo = document.getElementById('prop-titulo').value.trim();
      if (titulo.length < 2) {
        errEl.textContent = 'Escribe qué quieres hacer (mínimo 2 caracteres).';
        return;
      }
      data = await api('POST', '/api/citas/propuestas', {
        titulo: titulo,
        lugar: document.getElementById('prop-lugar').value.trim(),
        descripcion: document.getElementById('prop-descripcion').value.trim(),
        fecha_propuesta: fecha,
        hora_propuesta: hora
      });
    }

    if (!data || data.error) {
      errEl.textContent = (data && data.error) || 'No se pudo enviar la propuesta.';
      return;
    }

    closeModal('modal-propuesta');
    toast(modo === 'reagendar' ? 'Nueva fecha enviada 🗓️' : 'Propuesta enviada 💌');
    cargarBuzonCitas();
  } catch (err) {
    errEl.textContent = 'Error de conexión con el servidor.';
  } finally {
    btn.disabled = false;
  }
}

async function responderPropuesta(id, accion) {
  let mensaje = '';
  if (accion === 'rechazar') {
    mensaje = prompt('¿Quieres dejar un motivo breve? (opcional)') || '';
  }
  const data = await api('PUT', '/api/citas/propuestas/' + encodeURIComponent(id) + '/responder', { accion: accion, mensaje: mensaje });
  if (!data || data.error) {
    toast((data && data.error) || 'No se pudo responder.');
    return;
  }
  toast(accion === 'aceptar' ? '¡Cita aceptada y agregada a Nuestros planes! 💕' : 'Propuesta rechazada.');
  loadCitas();
}

async function cancelarPropuesta(id) {
  if (!confirm('¿Cancelar esta propuesta de cita?')) return;
  const data = await api('DELETE', '/api/citas/propuestas/' + encodeURIComponent(id));
  if (!data || data.error) {
    toast((data && data.error) || 'No se pudo cancelar.');
    return;
  }
  toast('Propuesta cancelada.');
  cargarBuzonCitas();
}

// ── PLAYLIST ───────────────────────────────────────────────
window.playlistCache = [];

function editarPlaylistSeguro(id) {
  const s = window.playlistCache.find(item => String(item.id) === String(id));
  if (!s) return;
  openModal('playlist', s.id, s.titulo || '', s.artista || '', s.enlace || '', s.frase || '');
}

function getEmbedUrl(enlace) {
  if (!enlace) return null;

  const sp = enlace.match(/open\.spotify\.com\/(track|album|playlist)\/([a-zA-Z0-9]+)/);
  if (sp) return { tipo: 'spotify', src: 'https://open.spotify.com/embed/' + sp[1] + '/' + sp[2] + '?utm_source=generator&theme=0' };

  const yt = enlace.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (yt) return { tipo: 'youtube', src: 'https://www.youtube.com/embed/' + yt[1] };

  return null;
}

async function loadPlaylist() {
  const container = document.getElementById('list-playlist');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/playlist');

  if (!Array.isArray(data) || !data.length) {
    window.playlistCache = [];
    container.innerHTML = emptyState('🎵', 'La playlist está vacía.<br>Agrega una canción que te recuerde a ella.');
    return;
  }

  window.playlistCache = data;

  container.innerHTML = data.map(s => {
    const safeId = escAttr(s.id);
    const embed = getEmbedUrl(s.enlace);
    const validLink = s.enlace && /^https?:\/\//i.test(s.enlace) ? s.enlace : '';

    return (
      '<div class="item-card">' +
        '<div class="song-item" style="background:none;border:none;padding:0;margin-bottom:' + (embed ? '14px' : '0') + ';">' +
          '<div class="song-icon">🎵</div>' +
          '<div class="song-info">' +
            '<div class="song-title">' + esc(s.titulo) + '</div>' +
            (s.artista ? '<div class="song-artist">' + esc(s.artista) + '</div>' : '') +
            (s.frase ? '<div class="song-frase">"' + esc(s.frase) + '"</div>' : '') +
          '</div>' +
          (validLink && !embed ? '<a class="btn-play" href="' + escAttr(validLink) + '" target="_blank" rel="noopener noreferrer">▶ Escuchar</a>' : '') +
        '</div>' +
        (embed
          ? '<div style="margin-top:8px;border-radius:10px;overflow:hidden;"><iframe src="' + escAttr(embed.src) + '" width="100%" height="' + (embed.tipo === 'spotify' ? '152' : '200') + '" frameborder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe></div>'
          : '') +
        '<div class="item-actions" style="margin-top:12px;">' +
          '<button class="btn btn-sm btn-edit" onclick="editarPlaylistSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'playlist\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ── RAZONES ────────────────────────────────────────────────
window.razonesCache = [];

function editarRazonSeguro(id) {
  const r = window.razonesCache.find(item => String(item.id) === String(id));
  if (!r) return;
  openModal('razones', r.id, r.texto || '');
}

async function loadRazones() {
  const container = document.getElementById('list-razones');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/razones');

  if (!Array.isArray(data) || !data.length) {
    window.razonesCache = [];
    container.innerHTML = emptyState('💜', 'Aún no hay razones escritas.<br>Tómate tu tiempo.');
    return;
  }

  window.razonesCache = data;

  container.innerHTML = data.map((r, i) => {
    const safeId = escAttr(r.id);
    return (
      '<div class="razon-item">' +
        '<div class="razon-num">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div class="razon-texto">' + esc(r.texto) + '</div>' +
        '<div class="item-actions" style="margin-top:0;flex-shrink:0;">' +
          '<button class="btn btn-sm btn-edit" onclick="editarRazonSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'razones\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ── PROMESAS ───────────────────────────────────────────────
window.promesasCache = [];

function editarPromesaSeguro(id) {
  const p = window.promesasCache.find(item => String(item.id) === String(id));
  if (!p) return;
  openModal('promesas', p.id, p.texto || '');
}

async function loadPromesas() {
  const container = document.getElementById('list-promesas');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/promesas');

  if (!Array.isArray(data) || !data.length) {
    window.promesasCache = [];
    container.innerHTML = emptyState('🤍', 'No hay promesas escritas aún.<br>Solo promete lo que vas a cumplir.');
    return;
  }

  window.promesasCache = data;

  container.innerHTML = data.map((p, i) => {
    const safeId = escAttr(p.id);
    return (
      '<div class="razon-item">' +
        '<div class="razon-num">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div class="razon-texto">' + esc(p.texto) + '</div>' +
        '<div class="item-actions" style="margin-top:0;flex-shrink:0;">' +
          '<button class="btn btn-sm btn-edit" onclick="editarPromesaSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'promesas\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ── CARTAS ─────────────────────────────────────────────────
let cartasCache = [];
let cartaVistaActual = null;

async function loadCarta() {
  const lista = document.getElementById('carta-lista');
  const vista = document.getElementById('carta-vista');
  const editor = document.getElementById('carta-editor');

  if (vista) vista.style.display = 'none';
  if (editor) editor.style.display = 'none';
  if (lista) lista.style.display = 'block';
  cartaVistaActual = null;

  if (!lista) return;
  lista.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';

  const data = await api('GET', '/api/carta');

  if (!Array.isArray(data) || !data.length) {
    cartasCache = [];
    lista.innerHTML = emptyState('✉️', 'Aún no hay cartas.<br>Toca "+ Nueva carta" para escribir la primera.');
    return;
  }

  cartasCache = data;
  const soyAdmin = esAdmin();

  lista.innerHTML = '<div class="items-grid">' + data.map(c => {
    const safeId = escAttr(c.id);
    const preview = (c.contenido || '').slice(0, 120) + ((c.contenido || '').length > 120 ? '...' : '');
    return (
      '<div class="item-card" style="cursor:pointer;" onclick="abrirCarta(\'' + safeId + '\')">' +
        '<div class="item-header">' +
          '<div class="item-title">' + esc(c.titulo || 'Sin título') + '</div>' +
          (c.fecha ? '<span style="font-size:0.78rem;color:var(--text-muted);">' + formatFecha(c.fecha) + '</span>' : '') +
        '</div>' +
        '<div class="item-desc">' + esc(preview) + '</div>' +
        '<div class="item-actions" onclick="event.stopPropagation()">' +
          '<button class="btn btn-sm" onclick="abrirCarta(\'' + safeId + '\')">Leer</button>' +
          (soyAdmin ? '<button class="btn btn-sm btn-edit" onclick="editarCarta(\'' + safeId + '\')">Editar</button>' : '') +
        '</div>' +
      '</div>'
    );
  }).join('') + '</div>';
}

function abrirCarta(id) {
  const carta = cartasCache.find(c => String(c.id) === String(id));
  if (!carta) return;

  cartaVistaActual = carta;

  document.getElementById('carta-vista-titulo').textContent = carta.titulo || 'Sin título';
  document.getElementById('carta-vista-fecha').textContent = carta.fecha ? formatFecha(carta.fecha) : '';
  document.getElementById('carta-vista-contenido').textContent = carta.contenido || '';

  const btnEditar = document.getElementById('carta-btn-editar-vista');
  if (btnEditar) {
    btnEditar.style.display = esAdmin() ? 'inline-block' : 'none';
  }

  document.getElementById('carta-lista').style.display = 'none';
  document.getElementById('carta-editor').style.display = 'none';
  document.getElementById('carta-vista').style.display = 'block';
}

function cerrarVistaCarta() {
  cartaVistaActual = null;
  document.getElementById('carta-vista').style.display = 'none';
  document.getElementById('carta-lista').style.display = 'block';
}

function pasarAEditorCarta() {
  if (!cartaVistaActual) return;
  editarCarta(cartaVistaActual.id);
}

function editarCarta(id) {
  const carta = cartasCache.find(c => String(c.id) === String(id));
  if (!carta) return;

  document.getElementById('carta-editor-id').value = carta.id;
  document.getElementById('carta-titulo-input').value = carta.titulo || '';
  document.getElementById('carta-fecha-input').value = carta.fecha ? normalizarFecha(carta.fecha) : '';
  document.getElementById('carta-contenido-input').value = carta.contenido || '';
  document.getElementById('carta-btn-eliminar').style.display = 'inline-block';

  document.getElementById('carta-lista').style.display = 'none';
  document.getElementById('carta-vista').style.display = 'none';
  document.getElementById('carta-editor').style.display = 'block';
}

function nuevaCarta() {
  document.getElementById('carta-editor-id').value = '';
  document.getElementById('carta-titulo-input').value = '';
  document.getElementById('carta-fecha-input').value = new Date().toISOString().split('T')[0];
  document.getElementById('carta-contenido-input').value = '';
  document.getElementById('carta-btn-eliminar').style.display = 'none';

  document.getElementById('carta-lista').style.display = 'none';
  document.getElementById('carta-vista').style.display = 'none';
  document.getElementById('carta-editor').style.display = 'block';
}

function cerrarEditorCarta() {
  document.getElementById('carta-editor').style.display = 'none';
  document.getElementById('carta-vista').style.display = 'none';
  document.getElementById('carta-lista').style.display = 'block';
}

async function guardarCarta() {
  const id = document.getElementById('carta-editor-id').value;
  const titulo = document.getElementById('carta-titulo-input').value.trim();
  const fecha = document.getElementById('carta-fecha-input').value || null;
  const contenido = document.getElementById('carta-contenido-input').value;

  if (!contenido.trim()) return toast('La carta no puede estar vacía.');

  if (id) {
    const res = await api('PUT', '/api/carta/' + encodeURIComponent(id), { titulo: titulo || 'Sin título', fecha: fecha, contenido: contenido });
    if (res && res.error) return toast(res.error);
  } else {
    const res = await api('POST', '/api/carta', { titulo: titulo || 'Sin título', fecha: fecha, contenido: contenido });
    if (res && res.error) return toast(res.error);
  }

  toast('Carta guardada ♡');
  loadCarta();
}

async function eliminarCarta() {
  const id = document.getElementById('carta-editor-id').value;
  if (!id) return;
  if (!confirm('¿Borrar esta carta?')) return;

  const res = await api('DELETE', '/api/carta/' + encodeURIComponent(id));
  if (res && res.error) return toast(res.error);
  toast('Carta borrada.');
  loadCarta();
}

// ── CAJITA ESPECIAL ────────────────────────────────────────
window.cajitaCache = [];

function editarCajitaSeguro(id) {
  const item = window.cajitaCache.find(c => String(c.id) === String(id));
  if (!item) return;
  openModal('cajita', item.id, item.titulo || '', item.enlace || '', item.descripcion || '', item.tipo || 'detalle');
}

async function loadCajita() {
  const container = document.getElementById('list-cajita');
  if (!container) return;

  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/cajita');

  if (!Array.isArray(data) || !data.length) {
    window.cajitaCache = [];
    container.innerHTML = emptyState('🎁', 'La cajita está vacía.<br>Aquí van tus cartas, juegos y detalles especiales.');
    return;
  }

  window.cajitaCache = data;

  const iconos = {
    carta: '💌',
    juego: '🎮',
    proyecto: '🌌',
    sorpresa: '✨',
    detalle: '🎁'
  };

  container.innerHTML = data.map(item => {
    const safeId = escAttr(item.id);
    const validLink = item.enlace && /^https?:\/\//i.test(item.enlace) ? item.enlace : '';

    return (
      '<div class="item-card cajita-card">' +
        '<div class="item-header">' +
          '<div class="item-title"><span class="cajita-emoji">' + (iconos[item.tipo] || '🎁') + '</span> ' + esc(item.titulo) + '</div>' +
          '<span class="badge badge-pending">' + esc(item.tipo || 'detalle') + '</span>' +
        '</div>' +
        (item.descripcion ? '<div class="item-desc">' + esc(item.descripcion) + '</div>' : '') +
        '<div class="item-actions">' +
          (validLink ? '<a class="btn-play" href="' + escAttr(validLink) + '" target="_blank" rel="noopener noreferrer">Abrir detalle ✨</a>' : '') +
          '<button class="btn btn-sm btn-edit" onclick="editarCajitaSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="deleteItem(\'cajita\', \'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

// ── MODAL CRUD ─────────────────────────────────────────────
const modalConfig = {
  recuerdos: {
    titleNew: 'Nuevo recuerdo',
    titleEdit: 'Editar recuerdo',
    fields: [
      { id: 'titulo', label: 'Título', type: 'text', placeholder: 'Ej: La primera vez que nos quedamos hablando...' },
      { id: 'fecha', label: 'Fecha (opcional)', type: 'date' },
      { id: 'imagen', label: 'URL de imagen (opcional)', type: 'url', placeholder: 'https://...' },
      { id: 'enlace', label: 'Enlace opcional (video, drive, carta)', type: 'url', placeholder: 'https://...' },
      { id: 'descripcion', label: 'Descripción', type: 'textarea', placeholder: 'Cuenta ese momento...' }
    ]
  },
  citas: {
    titleNew: 'Nuevo plan',
    titleEdit: 'Editar plan',
    fields: [
      { id: 'titulo', label: '¿Qué hacemos?', type: 'text', placeholder: 'Ej: Ver una película en silencio...' },
      { id: 'fecha', label: 'Fecha (opcional)', type: 'date' },
      { id: 'descripcion', label: 'Detalles', type: 'textarea', placeholder: 'Cualquier detalle...' },
      { id: 'estado', label: 'Estado', type: 'select', options: ['pendiente', 'cumplida', 'cancelada'] }
    ]
  },
  playlist: {
    titleNew: 'Agregar canción',
    titleEdit: 'Editar canción',
    fields: [
      { id: 'titulo', label: 'Canción', type: 'text', placeholder: 'Nombre de la canción' },
      { id: 'artista', label: 'Artista', type: 'text', placeholder: 'Nombre del artista' },
      { id: 'enlace', label: 'Enlace (Spotify / YouTube)', type: 'url', placeholder: 'https://...' },
      { id: 'frase', label: '¿Por qué esta canción?', type: 'text', placeholder: 'Una frase corta...' }
    ]
  },
  razones: {
    titleNew: 'Nueva razón',
    titleEdit: 'Editar razón',
    fields: [
      { id: 'texto', label: 'Razón', type: 'textarea', placeholder: 'Escribe aquí sin prisa...' }
    ]
  },
  promesas: {
    titleNew: 'Nueva promesa',
    titleEdit: 'Editar promesa',
    fields: [
      { id: 'texto', label: 'Promesa', type: 'textarea', placeholder: 'Algo que de verdad quieras cumplir...' }
    ]
  },
  cajita: {
    titleNew: 'Agregar detalle especial',
    titleEdit: 'Editar detalle especial',
    fields: [
      { id: 'titulo', label: 'Título', type: 'text', placeholder: 'Ej: Carta digital / Mini juego / Nuestra página' },
      { id: 'tipo', label: 'Tipo', type: 'select', options: ['carta', 'juego', 'proyecto', 'sorpresa', 'detalle'] },
      { id: 'enlace', label: 'Link (Netlify, Vercel, Drive, etc.)', type: 'url', placeholder: 'https://...' },
      { id: 'descripcion', label: 'Descripción', type: 'textarea', placeholder: '¿Qué es o qué significado tiene?' }
    ]
  }
};

function openModal(type, editId) {
  const args = Array.prototype.slice.call(arguments, 2);
  state.modalType = type;
  state.modalEditId = editId || null;

  const cfg = modalConfig[type];
  document.getElementById('modal-crud-title').textContent = editId ? cfg.titleEdit : cfg.titleNew;

  const vals = {};
  if (type === 'recuerdos' && editId) {
    vals.titulo = args[0]; vals.fecha = args[1]; vals.descripcion = args[2]; vals.imagen = args[3]; vals.enlace = args[4];
  }
  if (type === 'citas' && editId) {
    vals.titulo = args[0]; vals.fecha = args[1]; vals.descripcion = args[2]; vals.estado = args[3];
  }
  if (type === 'playlist' && editId) {
    vals.titulo = args[0]; vals.artista = args[1]; vals.enlace = args[2]; vals.frase = args[3];
  }
  if (type === 'razones' && editId) {
    vals.texto = args[0];
  }
  if (type === 'promesas' && editId) {
    vals.texto = args[0];
  }
  if (type === 'cajita' && editId) {
    vals.titulo = args[0]; vals.enlace = args[1]; vals.descripcion = args[2]; vals.tipo = args[3];
  }

  const form = document.getElementById('modal-crud-form');
  form.innerHTML = cfg.fields.map(f => {
    let rawVal = vals[f.id] || '';
    if (f.type === 'date' && rawVal) rawVal = normalizarFecha(rawVal);

    if (f.type === 'textarea') {
      return '<label>' + esc(f.label) + '</label><textarea id="f-' + escAttr(f.id) + '" placeholder="' + escAttr(f.placeholder || '') + '">' + esc(rawVal) + '</textarea>';
    }
    if (f.type === 'select') {
      const opts = f.options.map(o => '<option value="' + escAttr(o) + '"' + (rawVal === o ? ' selected' : '') + '>' + esc(o) + '</option>').join('');
      return '<label>' + esc(f.label) + '</label><select id="f-' + escAttr(f.id) + '">' + opts + '</select>';
    }
    return '<label>' + esc(f.label) + '</label><input type="' + escAttr(f.type) + '" id="f-' + escAttr(f.id) + '" value="' + escAttr(rawVal) + '" placeholder="' + escAttr(f.placeholder || '') + '"/>';
  }).join('');

  document.getElementById('modal-crud').classList.add('open');
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove('open');
}

async function saveModal() {
  const type = state.modalType;
  const editId = state.modalEditId;
  const cfg = modalConfig[type];
  const body = {};

  for (const f of cfg.fields) {
    const el = document.getElementById('f-' + f.id);
    if (el) body[f.id] = el.value.trim();
  }

  const requiredField = cfg.fields[0].id;
  if (!body[requiredField]) {
    toast('Por favor completa el campo principal.');
    return;
  }

  let res;
  if (editId) {
    res = await api('PUT', '/api/' + type + '/' + encodeURIComponent(editId), body);
  } else {
    res = await api('POST', '/api/' + type, body);
  }

  if (res && res.error) {
    toast(res.error);
    return;
  }

  closeModal('modal-crud');
  toast(editId ? '✓ Actualizado' : '✓ Guardado');

  const loaders = {
    recuerdos: loadRecuerdos,
    citas: loadCitas,
    playlist: loadPlaylist,
    razones: loadRazones,
    promesas: loadPromesas,
    cajita: loadCajita
  };

  if (loaders[type]) loaders[type]();
}

async function deleteItem(type, id) {
  if (!confirm('¿Eliminar este elemento?')) return;
  const res = await api('DELETE', '/api/' + type + '/' + encodeURIComponent(id));
  if (res && res.error) {
    toast(res.error);
    return;
  }
  toast('Eliminado.');
  const loaders = {
    recuerdos: loadRecuerdos,
    citas: loadCitas,
    playlist: loadPlaylist,
    razones: loadRazones,
    promesas: loadPromesas,
    cajita: loadCajita
  };
  if (loaders[type]) loaders[type]();
}

// ── PERFIL / MI CUENTA ─────────────────────────────────────
function abrirModalPerfil() {
  if (!state.currentUser) return;

  const codigoEl = document.getElementById('perfil-codigo-pareja');
  if (codigoEl) {
    codigoEl.textContent = state.currentUser.codigo_pareja || '—';
  }

  const seccionVincular = document.getElementById('perfil-seccion-vincular');
  if (seccionVincular) {
    if (state.currentUser.pareja_id) {
      seccionVincular.style.display = 'none';
    } else {
      seccionVincular.style.display = 'block';
      const inputCod = document.getElementById('perfil-input-codigo');
      const msgEl = document.getElementById('perfil-vincular-message');
      if (inputCod) inputCod.value = '';
      if (msgEl) msgEl.textContent = '';
    }
  }

  document.getElementById('perfil-display-name').value = state.currentUser.display_name || '';
  document.getElementById('perfil-usuario').value = state.currentUser.usuario || '';
  document.getElementById('perfil-contrasena-actual').value = '';
  document.getElementById('perfil-nueva-contrasena').value = '';
  document.getElementById('perfil-color').value = state.currentUser.color || '#22d3ee';

  const fechaRelEl = document.getElementById('perfil-fecha-relacion');
  if (fechaRelEl) {
    fechaRelEl.value = state.currentUser.fecha_relacion
      ? normalizarFecha(state.currentUser.fecha_relacion)
      : '2025-11-28';
  }

  document.getElementById('modal-perfil').classList.add('open');
}

async function vincularDesdePerfil() {
  const inputCod = document.getElementById('perfil-input-codigo');
  const msgEl = document.getElementById('perfil-vincular-message');

  if (!inputCod || !state.currentUser) return;

  const codigo = inputCod.value.trim().toUpperCase();

  if (!codigo || codigo.length !== 6) {
    if (msgEl) {
      msgEl.style.color = '#f87171';
      msgEl.textContent = 'El código debe tener 6 caracteres.';
    }
    return;
  }

  if (msgEl) {
    msgEl.style.color = '#aaa';
    msgEl.textContent = 'Vinculando...';
  }

  try {
    const data = await api('POST', '/api/auth/vincular', {
      usuario_id: state.currentUser.id,
      codigo_pareja: codigo
    });

    if (data && data.ok) {
      persistUserSession(Object.assign({}, state.currentUser, { pareja_id: data.pareja_id || true }));

      if (msgEl) {
        msgEl.style.color = '#4ade80';
        msgEl.textContent = '✅ ¡Vinculados! Ahora comparten su espacio en SIGA.';
      }

      toast('¡Vinculados con éxito! 💕');

      setTimeout(() => {
        const seccion = document.getElementById('perfil-seccion-vincular');
        if (seccion) seccion.style.display = 'none';
      }, 1500);
    } else {
      if (msgEl) {
        msgEl.style.color = '#f87171';
        msgEl.textContent = (data && data.error) || 'Código incorrecto o ya está en uso.';
      }
    }
  } catch (err) {
    if (msgEl) {
      msgEl.style.color = '#f87171';
      msgEl.textContent = 'Error de conexión con el servidor.';
    }
  }
}

async function guardarPerfil() {
  if (!state.currentUser) return;

  const fechaRelEl = document.getElementById('perfil-fecha-relacion');

  const body = {
    display_name: document.getElementById('perfil-display-name').value.trim(),
    usuario: document.getElementById('perfil-usuario').value.trim(),
    contrasena_actual: document.getElementById('perfil-contrasena-actual').value,
    nueva_contrasena: document.getElementById('perfil-nueva-contrasena').value,
    color: document.getElementById('perfil-color').value,
    fecha_relacion: fechaRelEl ? fechaRelEl.value : null
  };

  if (!body.display_name || !body.usuario) {
    toast('Nombre visible y usuario son obligatorios.');
    return;
  }

  const data = await api('PUT', '/api/auth/perfil', body);
  if (data && data.error) {
    toast(data.error);
    return;
  }

  persistUserSession(data);

  actualizarUsuarioSidebar();
  closeModal('modal-perfil');
  toast('✓ Perfil actualizado');

  if (state.currentPage === 'dashboard') {
    loadDashboard();
  }
}

// ── NUESTRO TIEMPO ─────────────────────────────────────────
let selectedTiempoUser = null;
let editingTiempoId = null;

function seleccionarTiempoUser(u) {
  selectedTiempoUser = u;
  document.getElementById('tbtn-yo').classList.toggle('selected', u === 'yo');
  document.getElementById('tbtn-ella').classList.toggle('selected', u === 'ella');
}

function initTiempoPage() {
  if (state.tiempoUser) {
    showTiempoPanel();
  } else if (state.currentUser) {
    state.tiempoUser = state.currentUser.usuario;
    showTiempoPanel();
  } else {
    document.getElementById('tiempo-login-wrap').style.display = 'flex';
    document.getElementById('tiempo-panel').classList.remove('active');
  }
}

async function loginTiempo() {
  if (!selectedTiempoUser) {
    document.getElementById('t-login-error').textContent = 'Selecciona Yo o Ella.';
    return;
  }
  const pass = document.getElementById('t-pass').value;
  if (!pass) {
    document.getElementById('t-login-error').textContent = 'Escribe la contraseña.';
    return;
  }
  const data = await api('POST', '/api/tiempo/auth', { usuario: selectedTiempoUser, contrasena: pass });
  if (data && data.ok) {
    state.tiempoUser = data.usuario;
    try { sessionStorage.setItem('siga_tiempo_user', data.usuario); } catch (e) {}
    document.getElementById('t-login-error').textContent = '';
    document.getElementById('t-pass').value = '';
    showTiempoPanel();
  } else {
    document.getElementById('t-login-error').textContent = (data && data.error) || 'Contraseña incorrecta.';
  }
}

function logoutTiempo() {
  state.tiempoUser = null;
  try { sessionStorage.removeItem('siga_tiempo_user'); } catch (e) {}
  selectedTiempoUser = null;
  document.getElementById('tiempo-panel').classList.remove('active');
  document.getElementById('tiempo-login-wrap').style.display = 'flex';
}

function showTiempoPanel() {
  document.getElementById('tiempo-login-wrap').style.display = 'none';
  document.getElementById('tiempo-panel').classList.add('active');
  const nombre = (state.currentUser && state.currentUser.display_name) || (state.tiempoUser === 'yo' ? 'Yo' : state.tiempoUser === 'ella' ? 'Ella' : state.tiempoUser);
  document.getElementById('tiempo-badge-nombre').textContent = nombre;
  switchTiempoTab('mis');
}

function switchTiempoTab(tab) {
  document.getElementById('ttab-mis').classList.toggle('active', tab === 'mis');
  document.getElementById('ttab-coin').classList.toggle('active', tab === 'coincidencias');
  document.getElementById('tcontent-mis').classList.toggle('active', tab === 'mis');
  document.getElementById('tcontent-coin').classList.toggle('active', tab === 'coincidencias');
  if (tab === 'mis') loadDisponibilidades();
  if (tab === 'coincidencias') loadCoincidencias();
}

window.disponibilidadesCache = [];

function editarDisponibilidadSeguro(id) {
  const d = window.disponibilidadesCache.find(item => String(item.id) === String(id));
  if (!d) return;
  const fechaEditar = normalizarFecha(d.fecha);
  editarDisponibilidad(d.id, fechaEditar, d.hora_inicio, d.hora_fin, d.lugar || '', d.mensaje || '');
}

async function loadDisponibilidades() {
  const container = document.getElementById('list-disponibilidades');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  const data = await api('GET', '/api/tiempo/disponibilidad');

  if (!Array.isArray(data) || !data.length) {
    window.disponibilidadesCache = [];
    container.innerHTML =
      '<div class="tiempo-empty">' +
        '<div class="tiempo-empty-icon">🕐</div>' +
        '<div class="tiempo-empty-text">No tienes horarios cargados todavía.<br>Toca "+ Disponibilidad" para poner cuándo estás libre.</div>' +
      '</div>';
    return;
  }

  window.disponibilidadesCache = data;
  const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  container.innerHTML = data.map(d => {
    const safeId = escAttr(d.id);
    const fechaEditar = normalizarFecha(d.fecha);
    const partes = fechaEditar.split('-');
    const dia = partes[2] ? parseInt(partes[2], 10) : '';
    const mes = partes[1] ? (meses[parseInt(partes[1], 10) - 1] || '') : '';
    return (
      '<div class="disp-item">' +
        '<div class="disp-fecha-block">' +
          '<div class="disp-fecha-dia">' + dia + '</div>' +
          '<div class="disp-fecha-mes">' + mes + '</div>' +
        '</div>' +
        '<div class="disp-info">' +
          '<div class="disp-horas">' + formatHora(d.hora_inicio) + ' — ' + formatHora(d.hora_fin) + '</div>' +
          '<div style="font-size:0.75rem;color:var(--text-muted);">' + formatFechaLarga(d.fecha) + '</div>' +
          (d.lugar ? '<div style="font-size:0.8rem;color:var(--accent-blue);margin-top:3px;">📍 ' + esc(d.lugar) + '</div>' : '') +
          (d.mensaje ? '<div class="disp-msg">"' + esc(d.mensaje) + '"</div>' : '') +
        '</div>' +
        '<div class="disp-actions">' +
          '<button class="btn btn-sm btn-edit" onclick="editarDisponibilidadSeguro(\'' + safeId + '\')">Editar</button>' +
          '<button class="btn btn-sm btn-delete" onclick="eliminarDisponibilidad(\'' + safeId + '\')">Eliminar</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

async function loadCoincidencias() {
  const container = document.getElementById('list-coincidencias');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Calculando coincidencias...</div>';
  const data = await api('GET', '/api/tiempo/coincidencias');

  if (!Array.isArray(data) || !data.length) {
    container.innerHTML =
      '<div class="tiempo-empty">' +
        '<div class="tiempo-empty-icon">✨</div>' +
        '<div class="tiempo-empty-text">Todavía no hay suficientes datos.<br>Cuando ambos carguen sus horarios, aquí aparecerán los momentos en que pueden verse.</div>' +
      '</div>';
    return;
  }

  container.innerHTML = data.map(c => {
    if (c.coincide) {
      const fNorm = escAttr(normalizarFecha(c.fecha));
      const hIni = escAttr(formatHora(c.hora_inicio));
      const hFin = escAttr(formatHora(c.hora_fin));
      const lug = escAttr(c.lugar || '');
      return (
        '<div class="coincidencia-card match">' +
          '<div class="coincidencia-header">' +
            '<span>✨</span>' +
            '<div class="coincidencia-fecha">' + formatFechaLarga(c.fecha) + '</div>' +
          '</div>' +
          '<div class="coincidencia-resultado found">¡Hay un momento disponible!</div>' +
          '<div class="coincidencia-horario">🕐 ' + formatHora(c.hora_inicio) + ' — ' + formatHora(c.hora_fin) + '</div>' +
          (c.lugar ? '<div style="font-size:0.82rem;color:var(--accent-blue);margin-top:6px;">📍 ' + esc(c.lugar) + '</div>' : '') +
          '<div style="margin-top:12px;">' +
            '<button class="btn btn-sm" onclick="usarComoPlan(\'' + fNorm + '\', \'' + hIni + '\', \'' + hFin + '\', \'' + lug + '\')">+ Usar como plan</button>' +
          '</div>' +
        '</div>'
      );
    }
    return (
      '<div class="coincidencia-card no-match">' +
        '<div class="coincidencia-header">' +
          '<span style="opacity:0.4;">·</span>' +
          '<div class="coincidencia-fecha" style="color:var(--text-muted);">' + formatFechaLarga(c.fecha) + '</div>' +
        '</div>' +
        '<div class="coincidencia-resultado not-found">No hubo coincidencia en este día</div>' +
      '</div>'
    );
  }).join('');
}

function openModalTiempo() {
  editingTiempoId = null;
  document.getElementById('modal-tiempo-title').textContent = 'Agregar disponibilidad';
  document.getElementById('t-fecha').value = '';
  document.getElementById('t-inicio').value = '';
  document.getElementById('t-fin').value = '';
  document.getElementById('t-lugar').value = '';
  document.getElementById('t-mensaje').value = '';
  document.getElementById('modal-tiempo').classList.add('open');
}

function editarDisponibilidad(id, fecha, inicio, fin, lugar, mensaje) {
  editingTiempoId = id;
  document.getElementById('modal-tiempo-title').textContent = 'Editar disponibilidad';
  document.getElementById('t-fecha').value = normalizarFecha(fecha);
  document.getElementById('t-inicio').value = formatHora(inicio);
  document.getElementById('t-fin').value = formatHora(fin);
  document.getElementById('t-lugar').value = lugar || '';
  document.getElementById('t-mensaje').value = mensaje || '';
  document.getElementById('modal-tiempo').classList.add('open');
}

async function guardarDisponibilidad() {
  const fecha = document.getElementById('t-fecha').value;
  const hora_inicio = document.getElementById('t-inicio').value;
  const hora_fin = document.getElementById('t-fin').value;
  const lugar = document.getElementById('t-lugar').value.trim();
  const mensaje = document.getElementById('t-mensaje').value.trim();

  if (!fecha || !hora_inicio || !hora_fin) return toast('Completa fecha y horas.');
  if (hora_fin <= hora_inicio) return toast('La hora fin debe ser mayor a la hora inicio.');

  let res;
  if (editingTiempoId) {
    res = await api('PUT', '/api/tiempo/disponibilidad/' + encodeURIComponent(editingTiempoId), { fecha: fecha, hora_inicio: hora_inicio, hora_fin: hora_fin, lugar: lugar, mensaje: mensaje });
  } else {
    res = await api('POST', '/api/tiempo/disponibilidad', { fecha: fecha, hora_inicio: hora_inicio, hora_fin: hora_fin, lugar: lugar, mensaje: mensaje });
  }

  if (res && res.error) return toast(res.error);

  closeModal('modal-tiempo');
  toast('✓ Disponibilidad guardada');

  if (res && res.coincide) {
    playMatchChime();
    showMatchToast(res);
  }

  loadDisponibilidades();
  loadDashboardMatchAlert();
}

function playMatchChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.11;
      const end = start + 0.35;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(end);
    });
  } catch (e) {}
}

function showMatchToast(match) {
  const existing = document.querySelector('.match-toast');
  if (existing) existing.remove();

  const el = document.createElement('div');
  el.className = 'match-toast';
  el.innerHTML =
    '<div class="match-toast-icon">💜</div>' +
    '<div>' +
      '<div class="match-toast-title">¡IT\'S A MATCH!</div>' +
      '<div class="match-toast-text">' + formatFechaLarga(match.fecha) + ' · ' + formatHora(match.hora_inicio) + ' — ' + formatHora(match.hora_fin) + '</div>' +
    '</div>';
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
  }, 5500);
}

async function loadDashboardMatchAlert() {
  const box = document.getElementById('dashboard-match-alert');
  if (!box) return;

  try {
    const data = await api('GET', '/api/tiempo/coincidencias');
    if (!Array.isArray(data) || !data.length) {
      box.innerHTML = '';
      return;
    }

    const matches = data.filter(c => c.coincide);
    if (!matches.length) {
      box.innerHTML =
        '<div class="dashboard-match-card sin-match">' +
          '<div class="dashboard-match-icon">🕐</div>' +
          '<div>' +
            '<div class="dashboard-match-title">Sin coincidencias todavía</div>' +
            '<div class="dashboard-match-text">Cuando ambos carguen horarios que crucen, aparecerá aquí.</div>' +
          '</div>' +
        '</div>';
      return;
    }

    const m = matches[0];
    box.innerHTML =
      '<div class="dashboard-match-card hay-match">' +
        '<div class="dashboard-match-icon">💜</div>' +
        '<div>' +
          '<div class="dashboard-match-title">¡IT\'S A MATCH!</div>' +
          '<div class="dashboard-match-text">Coinciden el <strong>' + formatFechaLarga(m.fecha) + '</strong> de <strong>' + formatHora(m.hora_inicio) + ' a ' + formatHora(m.hora_fin) + '</strong>' + (matches.length > 1 ? ' <span>(+' + (matches.length - 1) + ' más)</span>' : '') + '</div>' +
        '</div>' +
        '<button class="btn-ver-match" onclick="navigateTo(\'tiempo\'); switchTiempoTab(\'coincidencias\');">Ver match</button>' +
      '</div>';
  } catch (err) {
    console.error(err);
  }
}

async function usarComoPlan(fecha, inicio, fin, lugar) {
  await api('POST', '/api/citas', {
    titulo: 'Vern@s (' + inicio + ' - ' + fin + ')',
    fecha: fecha,
    descripcion: lugar ? 'Lugar sugerido: ' + lugar : 'Coincidencia de horario desde ¿Nos vemos?',
    estado: 'pendiente'
  });
  toast('Agregado a nuestros planes ♡');
}

async function eliminarDisponibilidad(id) {
  if (!confirm('¿Eliminar esta disponibilidad?')) return;
  await api('DELETE', '/api/tiempo/disponibilidad/' + encodeURIComponent(id));
  toast('Eliminado.');
  loadDisponibilidades();
}

// ── MODO AVIÓN ─────────────────────────────────────────────
async function loadCalma() {
  const box = document.getElementById('calma-activa-box');
  if (!box) return;

  box.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';

  try {
    const data = await api('GET', '/api/calma/activa');

    if (data && data.error) {
      box.innerHTML = '<div class="modo-avion-card"><p>' + esc(data.error) + '</p></div>';
      return;
    }

    const miId = state.currentUser && state.currentUser.id;
    const activa = (data && data.activa) || null;
    const miaActiva = activa && String(activa.usuario_id) === String(miId);
    const otraActiva = activa && String(activa.usuario_id) !== String(miId);

    const estadoTexto = miaActiva
      ? {
          clase: 'activo',
          titulo: 'Modo avión encendido',
          texto: 'Ya dejaste la señal: no estoy disponible por ahora.'
        }
      : otraActiva
      ? {
          clase: 'activo',
          titulo: 'Modo avión activo',
          texto: (activa.display_name || activa.usuario || 'La otra persona') + ' dejó la señal de que no está disponible por ahora.'
        }
      : {
          clase: 'tranquilo',
          titulo: 'Modo avión apagado',
          texto: 'Todo normal. Nadie activó la señal de no disponible.'
        };

    const tituloCard = miaActiva ? 'Modo avión activado' : otraActiva ? 'Modo avión activo' : 'Modo avión';
    const descCard = miaActiva
      ? 'Dejaste aviso de que ahora no estás disponible. Cuando vuelvas a estar listo, tócalo para apagarlo.'
      : otraActiva
      ? 'La otra persona activó el modo avión para avisar que no está disponible por ahora. Puedes dejarlo así hasta que vuelva.'
      : 'Tócalo si quieres avisar que ahora no estás disponible, sin dar explicaciones.';

    let accionHtml = '';
    if (miaActiva) {
      accionHtml = '<button class="btn-primary modo-avion-main-btn" onclick="desactivarModoAvion()">Apagar modo avión</button>';
    } else if (otraActiva) {
      accionHtml = '<div class="calma-readonly" style="margin-top:16px;">Solo ' + esc(activa.display_name || activa.usuario || 'quien lo activó') + ' puede apagar su modo avión.</div>';
    } else {
      accionHtml = '<button class="btn-primary modo-avion-main-btn" onclick="activarModoAvion()">Activar modo avión ✈️</button>';
    }

    box.innerHTML =
      '<div class="modo-avion-card ' + (activa ? 'activo' : '') + '">' +
        '<div class="modo-avion-icon">✈️</div>' +
        '<h2>' + tituloCard + '</h2>' +
        '<p>' + descCard + '</p>' +
        '<div class="modo-avion-status ' + estadoTexto.clase + '">' +
          '<strong>' + esc(estadoTexto.titulo) + '</strong>' +
          '<span>' + esc(estadoTexto.texto) + '</span>' +
        '</div>' +
        accionHtml +
      '</div>';
  } catch (err) {
    console.error('Error modo avión:', err);
    box.innerHTML = '<div class="modo-avion-card"><p>No se pudo cargar el modo avión.</p></div>';
  }
}

async function activarModoAvion() {
  try {
    const res = await api('POST', '/api/calma', {
      titulo: 'Modo avión',
      mensaje: 'No estoy disponible por ahora.',
      dias: 1
    });

    if (res && res.error) {
      toast(res.error);
      return;
    }

    toast('Modo avión activado ✈️');
    loadCalma();
  } catch (err) {
    console.error(err);
    toast('No se pudo activar el modo avión.');
  }
}

async function desactivarModoAvion() {
  if (!confirm('¿Apagar el modo avión?')) return;

  try {
    const res = await api('PUT', '/api/calma/desactivar');
    if (res && res.error) {
      toast(res.error);
      return;
    }

    toast('Modo avión apagado.');
    loadCalma();
  } catch (err) {
    console.error(err);
    toast('No se pudo apagar el modo avión.');
  }
}

// ── EMPTY STATE ────────────────────────────────────────────
function emptyState(icon, text) {
  return (
    '<div class="empty-state">' +
      '<div class="empty-state-icon">' + icon + '</div>' +
      '<div class="empty-state-text">' + text + '</div>' +
    '</div>'
  );
}

// ── DENUNCIA PROTOCOLAR ───────────────────────────────────────
function abrirModalDenuncia() {
  document.getElementById('den-categoria').value = '';
  document.getElementById('den-fecha').value = '';
  document.getElementById('den-descripcion').value = '';
  document.getElementById('den-contador').textContent = '0 / 3000';
  document.getElementById('den-pareja').checked = false;
  document.getElementById('den-error').textContent = '';
  const wrapPareja = document.getElementById('den-pareja-wrap');
  if (wrapPareja) wrapPareja.style.display = (state.currentUser && state.currentUser.pareja_id) ? 'flex' : 'none';
  document.getElementById('modal-denuncia').classList.add('open');
  cargarMisDenuncias();
}

async function cargarMisDenuncias() {
  const box = document.getElementById('den-mias');
  if (!box) return;
  try {
    const data = await api('GET', '/api/denuncias/mias');
    const lista = (data && data.denuncias) || [];
    if (!lista.length) {
      box.innerHTML = '';
      return;
    }
    const labels = {
      pendiente: 'Pendiente',
      en_revision: 'En revisión',
      resuelta: 'Resuelta',
      descartada: 'Descartada'
    };
    box.innerHTML =
      '<div class="den-mias-title">Tus denuncias enviadas</div>' +
      lista.map(d =>
        '<div class="den-mia">' +
          '<div><strong>' + esc(d.categoria.replace(/_/g, ' ')) + '</strong> · <span class="den-estado den-' + escAttr(d.estado) + '">' + esc(labels[d.estado] || d.estado) + '</span></div>' +
          '<p>' + esc(d.descripcion) + '</p>' +
          (d.respuesta_admin ? '<small>Respuesta: ' + esc(d.respuesta_admin) + '</small>' : '') +
        '</div>'
      ).join('');
  } catch (err) {
    console.warn('No se pudieron cargar denuncias propias:', err);
  }
}

async function enviarDenuncia() {
  const categoria = document.getElementById('den-categoria').value;
  const fecha = document.getElementById('den-fecha').value || null;
  const descripcion = document.getElementById('den-descripcion').value.trim();
  const sobrePareja = document.getElementById('den-pareja').checked;
  const errEl = document.getElementById('den-error');
  const btn = document.getElementById('den-btn');
  errEl.textContent = '';

  if (!categoria) {
    errEl.textContent = 'Selecciona una categoría.';
    return;
  }
  if (descripcion.length < 20) {
    errEl.textContent = 'Describe lo ocurrido con al menos 20 caracteres.';
    return;
  }

  btn.disabled = true;
  try {
    const data = await api('POST', '/api/denuncias', {
      categoria: categoria,
      descripcion: descripcion,
      fecha_incidente: fecha,
      denunciar_a_pareja: sobrePareja
    });
    if (!data || data.error) {
      errEl.textContent = (data && data.error) || 'No se pudo registrar la denuncia.';
      return;
    }
    toast('Denuncia registrada de forma confidencial.');
    document.getElementById('den-categoria').value = '';
    document.getElementById('den-descripcion').value = '';
    document.getElementById('den-contador').textContent = '0 / 3000';
    cargarMisDenuncias();
  } catch (err) {
    errEl.textContent = 'Error de conexión con el servidor.';
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const txt = document.getElementById('den-descripcion');
  const cnt = document.getElementById('den-contador');
  if (txt && cnt) {
    txt.addEventListener('input', () => {
      cnt.textContent = txt.value.length + ' / 3000';
    });
  }
});

// ── INICIO AUTOMÁTICO SI YA HAY SESIÓN ─────────────────────
(async function initSession() {
  aplicarEstadoSidebar();

  try {
    const saved = sessionStorage.getItem('siga_user') || localStorage.getItem('siga_user');
    if (saved) {
      persistUserSession(JSON.parse(saved));
      document.getElementById('login-screen').style.display = 'none';
      document.getElementById('app').classList.add('visible');
      actualizarUsuarioSidebar();
      if (typeof window.initSigyWidget === 'function') window.initSigyWidget();
      navigateTo('dashboard');
      sincronizarProgresoRapido();
    }

    const me = await api('GET', '/api/auth/me');
    if (me && !me.error && me.id) {
      persistUserSession(me);
      document.getElementById('login-screen').style.display = 'none';
      document.getElementById('app').classList.add('visible');
      actualizarUsuarioSidebar();
      if (typeof window.initSigyWidget === 'function') window.initSigyWidget();
      if (!saved) {
        navigateTo('dashboard');
      }
      sincronizarProgresoRapido();
    }
  } catch (e) {}
})();

// ── EXPONER GLOBALES EXPLÍCITAMENTE ────────────────────────
window.doLogin = doLogin;
window.doLogout = doLogout;
window.toggleSidebarCollapse = toggleSidebarCollapse;
window.aplicarEstadoSidebar = aplicarEstadoSidebar;
window.toggleSidebar = toggleSidebar;
window.closeSidebar = closeSidebar;
window.navigateTo = navigateTo;
window.loadDashboard = loadDashboard;
window.loadRecuerdos = loadRecuerdos;
window.loadCitas = loadCitas;
window.loadPlaylist = loadPlaylist;
window.loadRazones = loadRazones;
window.loadPromesas = loadPromesas;
window.loadCarta = loadCarta;
window.loadCajita = loadCajita;
window.loadCalma = loadCalma;
window.openModal = openModal;
window.closeModal = closeModal;
window.saveModal = saveModal;
window.deleteItem = deleteItem;
window.toggleCitaEstado = toggleCitaEstado;
window.abrirModalPropuestaNueva = abrirModalPropuestaNueva;
window.abrirModalReagendar = abrirModalReagendar;
window.guardarPropuesta = guardarPropuesta;
window.responderPropuesta = responderPropuesta;
window.cancelarPropuesta = cancelarPropuesta;
window.abrirCarta = abrirCarta;
window.cerrarVistaCarta = cerrarVistaCarta;
window.pasarAEditorCarta = pasarAEditorCarta;
window.editarCarta = editarCarta;
window.nuevaCarta = nuevaCarta;
window.cerrarEditorCarta = cerrarEditorCarta;
window.guardarCarta = guardarCarta;
window.eliminarCarta = eliminarCarta;
window.abrirModalPerfil = abrirModalPerfil;
window.vincularDesdePerfil = vincularDesdePerfil;
window.guardarPerfil = guardarPerfil;
window.seleccionarTiempoUser = seleccionarTiempoUser;
window.loginTiempo = loginTiempo;
window.logoutTiempo = logoutTiempo;
window.switchTiempoTab = switchTiempoTab;
window.openModalTiempo = openModalTiempo;
window.guardarDisponibilidad = guardarDisponibilidad;
window.eliminarDisponibilidad = eliminarDisponibilidad;
window.usarComoPlan = usarComoPlan;
window.activarModoAvion = activarModoAvion;
window.desactivarModoAvion = desactivarModoAvion;
window.abrirModalDenuncia = abrirModalDenuncia;
window.enviarDenuncia = enviarDenuncia;
window.editarRecuerdoSeguro = editarRecuerdoSeguro;
window.editarCitaSeguro = editarCitaSeguro;
window.editarPlaylistSeguro = editarPlaylistSeguro;
window.editarRazonSeguro = editarRazonSeguro;
window.editarPromesaSeguro = editarPromesaSeguro;
window.editarCajitaSeguro = editarCajitaSeguro;
window.editarDisponibilidadSeguro = editarDisponibilidadSeguro;
