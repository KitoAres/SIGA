'use strict';

// ── ESTADO GLOBAL ──────────────────────────────────────────────
const state = {
  currentPage: 'dashboard',
  modal: { type: null, id: null },
  cartaId: null,
  cartaOriginal: '',
  currentUser: null,
};

// ── HELPERS ────────────────────────────────────────────────────
function $(id) { return document.getElementById(id); }

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2800);
}

async function api(method, url, body) {
  const token = sessionStorage.getItem('siga_token');
  const esRutaPublicaAuth =
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/register') ||
    url.includes('/api/auth/recuperar');

  // Evita disparar errores 401 en consola antes de iniciar sesión
  if (!token && !esRutaPublicaAuth) {
    return { ok: false, skipped: true };
  }

  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json'
    }
  };

  if (token) {
    opts.headers.Authorization = 'Bearer ' + token;
  }

  if (body) {
    opts.body = JSON.stringify(body);
  }

  let res;

  try {
    res = await fetch(url, opts);
  } catch (err) {
    console.error('FETCH FALLÓ:', err);
    throw new Error('Fetch falló: ' + err.message);
  }

  const text = await res.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch (err) {
    console.error('RESPUESTA NO JSON DEL SERVIDOR:', text);
    throw new Error(
      'Servidor respondió HTML/texto. Status ' + res.status + '. Respuesta: ' + text.slice(0, 120)
    );
  }

  if (res.status === 401 && !esRutaPublicaAuth) {
    sessionStorage.removeItem('siga_token');
    sessionStorage.removeItem('siga_user');
  }

  // Cuenta desactivada o quitada por el admin (borrado lógico): cerrar sesión
  if (res.status === 403 && !esRutaPublicaAuth && data && /desactivada/i.test(data.error || '')) {
    toast(data.error);
    if (typeof doLogout === 'function') doLogout();
  }

  if (!res.ok) {
    console.error('ERROR API:', data);
  }

  return data;
}

function normalizarFecha(fecha) {
  if (!fecha) return '';
  if (typeof fecha === 'string' && fecha.includes('T')) {
    return fecha.split('T')[0];
  }
  if (typeof fecha === 'string') {
    return fecha.substring(0, 10);
  }
  return '';
}

function formatDate(d) {
  const fecha = normalizarFecha(d);
  if (!fecha) return '';

  const date = new Date(fecha + 'T12:00:00');
  if (isNaN(date.getTime())) return 'Fecha por revisar';

  return date.toLocaleDateString('es-BO', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function formatFechaCorta(d) {
  const fecha = normalizarFecha(d);
  if (!fecha) {
    return { dia: '♡', mes: 'MATCH', texto: 'Fecha por revisar' };
  }
  const date = new Date(fecha + 'T12:00:00');
  if (isNaN(date.getTime())) {
    return { dia: '♡', mes: 'MATCH', texto: 'Fecha por revisar' };
  }
  return {
    dia: date.getDate(),
    mes: date.toLocaleDateString('es-BO', { month: 'short' }).toUpperCase(),
    texto: date.toLocaleDateString('es-BO', { weekday: 'long' })
  };
}

function formatFechaLarga(d) {
  const fecha = normalizarFecha(d);
  if (!fecha) return 'Fecha por revisar';
  const date = new Date(fecha + 'T12:00:00');
  if (isNaN(date.getTime())) return 'Fecha por revisar';
  return date.toLocaleDateString('es-BO', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

// ── VALIDACIONES DE FORMULARIOS (espejo de utils/validaciones.js) ──
function hoyLocalISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function ahoraLocalHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function esUrlValida(valor) {
  try {
    const u = new URL(valor);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

function errorLongitud(valor, campo, min, max) {
  const v = String(valor || '').trim();
  if (min && v.length < min) return `${campo} debe tener al menos ${min} caracteres.`;
  if (max && v.length > max) return `${campo} no puede superar ${max} caracteres.`;
  return '';
}

function fechaEsPasada(fecha) {
  return !!fecha && fecha < hoyLocalISO();
}

function fechaEsFutura(fecha) {
  return !!fecha && fecha > hoyLocalISO();
}

function momentoEsPasado(fecha, hora) {
  if (!fecha) return false;
  if (fecha < hoyLocalISO()) return true;
  return fecha === hoyLocalISO() && !!hora && hora.slice(0, 5) <= ahoraLocalHHMM();
}

function actualizarVisibilidadAdminNav() {
  try {
    const user = state.currentUser || JSON.parse(sessionStorage.getItem('siga_user') || 'null');
    const navAdmin = $('nav-admin-panel');
    if (!navAdmin) return;
    navAdmin.style.display = (user && user.rol === 'admin') ? 'flex' : 'none';
  } catch {}
}

// ── CACHÉ INSTANTÁNEA DE PROGRESO / NIVEL ──────────────────────
function normalizarDatosProgreso(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const d = (raw.progreso && typeof raw.progreso === 'object') ? raw.progreso : raw;

  const puntos = Number(
    d.puntos ?? d.puntos_totales ?? d.total_puntos ?? d.puntaje ?? d.total ?? d.puntos_pareja ?? 0
  );

  const nivelObj = (d.nivel && typeof d.nivel === 'object') ? d.nivel : null;
  const nivelNum = Number(
    nivelObj
      ? (nivelObj.numero ?? nivelObj.nivel ?? nivelObj.level ?? nivelObj.id ?? 1)
      : (d.nivel ?? d.nivel_numero ?? (Math.floor(puntos / 100) + 1))
  );

  const nombreCrudo = String(
    nivelObj
      ? (nivelObj.nombre ?? nivelObj.titulo ?? nivelObj.name ?? '')
      : (d.nombre_nivel ?? d.nivel_nombre ?? d.titulo ?? '')
  ).trim();

  let tituloNivel = `Nivel ${nivelNum}`;
  if (nombreCrudo) {
    tituloNivel = /^nivel\b/i.test(nombreCrudo)
      ? nombreCrudo
      : `Nivel ${nivelNum} — ${nombreCrudo}`;
  }

  const minNivel = Number(d.min_nivel ?? d.nivel_min ?? nivelObj?.min ?? nivelObj?.puntos_min ?? 0);
  const maxNivel = Number(
    d.siguiente_nivel ?? d.meta_nivel ?? d.nivel_max ?? nivelObj?.max ?? nivelObj?.puntos_max ?? nivelObj?.siguiente ?? 100
  );

  let enNivel, metaNivel, pct;
  if (d.progreso_actual !== undefined && d.progreso_actual !== null) {
    enNivel = Number(d.progreso_actual);
    metaNivel = maxNivel || 100;
    pct = Math.min(100, Math.max(0, Math.round((enNivel / metaNivel) * 100)));
  } else {
    enNivel = puntos;
    metaNivel = maxNivel > 0 ? maxNivel : 100;
    const rango = Math.max(1, metaNivel - minNivel);
    const avance = Math.max(0, puntos - minNivel);
    pct = Math.min(100, Math.max(0, Math.round((avance / rango) * 100)));
  }

  const completadas = d.completadas ?? d.misiones_completadas ?? d.total_completadas;
  const hoy = d.hoy ?? d.completadas_hoy;

  return {
    puntos,
    nivel: nivelNum,
    titulo: tituloNivel,
    enNivel,
    metaNivel,
    pct,
    completadas: completadas !== undefined ? Number(completadas) : null,
    hoy: hoy !== undefined ? Number(hoy) : null
  };
}

function pintarProgresoEnUI(raw) {
  const info = normalizarDatosProgreso(raw);
  if (!info) return;

  const dashCard = document.querySelector('.misiones-dashboard-card');

  const elTitulo =
    $('progreso-nivel-titulo') ||
    $('nivel-titulo') ||
    $('dashboard-nivel-titulo') ||
    (dashCard && dashCard.querySelector('.misiones-dashboard-title'));

  const elSub =
    $('progreso-nivel-sub') ||
    $('dashboard-nivel-sub') ||
    (dashCard && dashCard.querySelector('.misiones-dashboard-sub'));

  const elPuntos =
    $('progreso-puntos') ||
    $('nivel-puntos') ||
    $('dashboard-puntos') ||
    (dashCard && dashCard.querySelector('.misiones-dashboard-points'));

  const elBarra =
    $('progreso-barra') ||
    $('nivel-barra') ||
    $('dashboard-progreso-barra') ||
    (dashCard && dashCard.querySelector('.misiones-progress-bar'));

  const elMeta =
    $('progreso-siguiente') ||
    $('nivel-siguiente') ||
    $('dashboard-siguiente') ||
    (dashCard && dashCard.querySelector('.misiones-dashboard-footer span'));

  if (elTitulo) elTitulo.textContent = `✨ ${info.titulo}`;
  if (elSub && info.completadas !== null) {
    elSub.textContent = `${info.completadas} misiones cumplidas${info.hoy !== null ? ` · ${info.hoy} hoy` : ''}`;
  }
  if (elPuntos) elPuntos.textContent = `${info.puntos} pts`;
  if (elBarra) elBarra.style.width = `${info.pct}%`;
  if (elMeta) {
    const faltan = Math.max(0, info.metaNivel - info.enNivel);
    elMeta.textContent = faltan > 0
      ? `${info.enNivel} / ${info.metaNivel} pts · faltan ${faltan}`
      : `${info.puntos} pts · ¡Nivel máximo alcanzado!`;
  }
}

function hidratarProgresoDesdeCache() {
  try {
    const uid = state.currentUser?.id || 'default';
    const raw = localStorage.getItem('siga_progreso_' + uid);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (JSON.stringify(parsed).includes('[object Object]')) {
        localStorage.removeItem('siga_progreso_' + uid);
        return;
      }
      pintarProgresoEnUI(parsed);
    }
  } catch {}
}

async function sincronizarProgresoRapido() {
  if (!sessionStorage.getItem('siga_token')) return;
  hidratarProgresoDesdeCache();

  try {
    const res = await api('GET', '/api/eventos/progreso');
    if (res && !res.skipped && !res.error) {
      pintarProgresoEnUI(res);
      try {
        const uid = state.currentUser?.id || 'default';
        localStorage.setItem('siga_progreso_' + uid, JSON.stringify(res));
      } catch {}
    } else if (typeof cargarProgresoGlobal === 'function') {
      await cargarProgresoGlobal();
    }
  } catch (err) {
    console.warn('Error cargando progreso:', err);
  }
}
window.sincronizarProgresoRapido = sincronizarProgresoRapido;

// ── LOGIN / LOGOUT ─────────────────────────────────────────────
async function doLogin() {
  const usuario = $('login-user').value.trim();
  const contrasena = $('login-pass').value.trim();

  $('login-error').textContent = '';

  if (!usuario || !contrasena) {
    $('login-error').textContent = 'Por favor completa los campos.';
    return;
  }

  try {
    const data = await api('POST', '/api/auth/login', { usuario, contrasena });

    if (data.ok) {
      state.currentUser = {
        id: String(data.id || data.usuario_id),
        usuario: data.usuario,
        nombre: data.nombre,
        display_name: data.display_name || data.nombre || data.usuario,
        color_perfil: data.color_perfil || '#22d3ee',
        rol: data.rol
      };

      sessionStorage.setItem('siga_user', JSON.stringify(state.currentUser));
      sessionStorage.setItem('siga_token', data.token);

      $('login-screen').style.display = 'none';
      $('app').classList.add('visible');

      renderUsuarioActual();
      actualizarVisibilidadAdminNav();
      forzarSeccion('dashboard');
    } else {
      $('login-error').textContent = data.error || 'Credenciales incorrectas.';
    }
  } catch (err) {
    console.error('ERROR LOGIN FRONTEND:', err);
    $('login-error').textContent =
      'Error real: ' + (err.message || 'No se pudo conectar con el servidor.');
  }
}

function doLogout() {
  state.currentUser = null;
  sessionStorage.removeItem('siga_user');
  sessionStorage.removeItem('siga_token');
  actualizarVisibilidadAdminNav();

  $('login-screen').style.display = 'flex';
  $('app').classList.remove('visible');

  $('login-user').value = '';
  $('login-pass').value = '';
}

function renderUsuarioActual() {
  if (!state.currentUser) return;

  const nombre = state.currentUser.display_name || state.currentUser.nombre || state.currentUser.usuario;
  const color = state.currentUser.color_perfil || '#22d3ee';

  const sidebarUser = $('sidebar-user');
  if (sidebarUser) {
    sidebarUser.innerHTML = `
      <span class="user-dot" style="background:${color};"></span>
      <span>${esc(nombre)}</span>
    `;
  }
  actualizarVisibilidadAdminNav();
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Enter' && $('login-screen') && $('login-screen').style.display !== 'none') {
    doLogin();
  }

  if (e.key === 'Escape') {
    if ($('modal-crud') && $('modal-crud').classList.contains('open')) closeModal('modal-crud');
    if ($('modal-tiempo') && $('modal-tiempo').classList.contains('open')) closeModal('modal-tiempo');
    if ($('modal-perfil') && $('modal-perfil').classList.contains('open')) closeModal('modal-perfil');
    ['modal-propuesta', 'modal-evidencia', 'modal-denuncia'].forEach(id => {
      if ($(id) && $(id).classList.contains('open')) closeModal(id);
    });
  }
});

// ── NAVEGACIÓN GLOBAL ──────────────────────────────────────────
function forzarSeccion(page) {
  const pagina = $('page-' + page);
  if (!pagina) {
    console.error('No existe la sección:', 'page-' + page);
    toast('No existe la sección: ' + page);
    return;
  }

  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active');
    p.style.setProperty('display', 'none', 'important');
    p.style.setProperty('visibility', 'hidden', 'important');
    p.style.setProperty('opacity', '0', 'important');
    p.style.setProperty('position', 'relative', 'important');
  });

  pagina.classList.add('active');
  pagina.style.setProperty('display', 'block', 'important');
  pagina.style.setProperty('visibility', 'visible', 'important');
  pagina.style.setProperty('opacity', '1', 'important');
  pagina.style.setProperty('position', 'relative', 'important');
  pagina.style.setProperty('z-index', '5', 'important');

  document.querySelectorAll('.nav-item').forEach(btn => btn.classList.remove('active'));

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
    espacio: 'Mi espacio',
    calma: 'Modo avión',
    pregunta: 'Pregunta final',
    admin: 'Panel admin',
    'sigy-intro': 'SIGy'
  };

  document.querySelectorAll('.nav-item').forEach(btn => {
    if (textos[page] && btn.textContent.includes(textos[page])) {
      btn.classList.add('active');
    }
  });

  state.currentPage = page;

  if (typeof closeSidebar === 'function') closeSidebar();

  const loaders = {
    dashboard: typeof loadDashboard === 'function' ? loadDashboard : null,
    recuerdos: typeof loadRecuerdos === 'function' ? loadRecuerdos : null,
    citas: typeof loadCitas === 'function' ? loadCitas : null,
    playlist: typeof loadPlaylist === 'function' ? loadPlaylist : null,
    razones: typeof loadRazones === 'function' ? loadRazones : null,
    promesas: typeof loadPromesas === 'function' ? loadPromesas : null,
    carta: typeof loadCarta === 'function' ? loadCarta : null,
    eventos: typeof loadEventos === 'function' ? loadEventos : null,
    cajita: typeof loadCajita === 'function' ? loadCajita : null,
    espacio: typeof loadEspacio === 'function' ? loadEspacio : null,
    calma: typeof loadCalma === 'function' ? loadCalma : null,
    admin: typeof loadAdminPanel === 'function' ? loadAdminPanel : null,
    analisis: typeof cargarAnalisisPagina === 'function' ? cargarAnalisisPagina : null
  };

  if (loaders[page]) loaders[page]();

  if (page === 'tiempo' && typeof initTiempoPage === 'function') {
    initTiempoPage();
  }
}

function navigateTo(page) {
  forzarSeccion(page);
}

window.forzarSeccion = forzarSeccion;
window.navigateTo = forzarSeccion;

// ── SIDEBAR MÓVIL ──────────────────────────────────────────────
function toggleSidebar() {
  $('sidebar').classList.toggle('open');
  $('sidebar-overlay').classList.toggle('open');
}
function closeSidebar() {
  $('sidebar').classList.remove('open');
  $('sidebar-overlay').classList.remove('open');
}

// ── DASHBOARD DINÁMICO ─────────────────────────────────────────
function comprobarAniversario(diasTotales) {
  const hoy = new Date();
  const diaMes = hoy.getDate();
  const esAniversario = (diaMes === 8) || (diasTotales > 0 && diasTotales % 30 === 0);

  if (esAniversario) {
    document.body.classList.add('siga-aniversario');

    const welcomeMsg = $('welcome-msg');
    if (welcomeMsg) {
      const frasesAniversario = [
        `¡Feliz cumple mes! Gracias por estos ${diasTotales} días. 💖`,
        `¡Hoy celebramos ${diasTotales} días de historia! ✨`,
        `¡Feliz día 8! Sigue sumando bonito. 🌸`,
        `Una pequeña marca de tiempo para celebrar. ¡Feliz mes! 💘`,
        `¡Feliz aniversario! Ya son ${diasTotales} días compartidos. 💌`
      ];
      welcomeMsg.textContent = frasesAniversario[Math.floor(Math.random() * frasesAniversario.length)];
    }

    if (!comprobarAniversario.yaLanzo) {
      const emojis = ['💖', '✨', '🌸', '💌', '💘'];
      for (let i = 0; i < 20; i++) {
        const p = document.createElement('div');
        p.className = 'mision-confetti';
        p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        p.style.left = Math.random() * 100 + 'vw';
        p.style.animationDelay = (Math.random() * 0.4) + 's';
        p.style.fontSize = (18 + Math.random() * 14) + 'px';
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 1800);
      }
      comprobarAniversario.yaLanzo = true;
    }
  } else {
    document.body.classList.remove('siga-aniversario');
    if (state.currentUser) {
      const welcomeMsg = $('welcome-msg');
      if (welcomeMsg) {
        const nombreUsuario = state.currentUser.display_name || state.currentUser.nombre || state.currentUser.usuario;
        welcomeMsg.textContent = `¡Hola de nuevo, ${nombreUsuario}! ♡`;
      }
    }
  }
}

let dashboardLoadEnCurso = null;

async function loadDashboard() {
  if (!sessionStorage.getItem('siga_token')) return;

  // Evita disparar 4 llamadas seguidas al mismo endpoint
  if (dashboardLoadEnCurso) return dashboardLoadEnCurso;

  // Pinta frase y última caché de puntaje al instante (0 ms)
  cargarFraseDelDia();
  hidratarProgresoDesdeCache();

  dashboardLoadEnCurso = (async () => {
    try {
      const cargarResumen = async () => {
        try {
          const data = await api('GET', '/api/dashboard/resumen');
          if ($('stat-dias'))      $('stat-dias').textContent      = data.dias      ?? '—';
          if ($('stat-recuerdos')) $('stat-recuerdos').textContent = data.recuerdos ?? '—';
          if ($('stat-citas'))     $('stat-citas').textContent     = data.citas     ?? '—';
          if ($('stat-razones'))   $('stat-razones').textContent   = data.razones   ?? '—';
          comprobarAniversario(data.dias || 0);
        } catch {
          if (state.currentUser) {
            const welcomeMsg = $('welcome-msg');
            if (welcomeMsg) {
              const nombreUsuario = state.currentUser.display_name || state.currentUser.nombre || state.currentUser.usuario;
              welcomeMsg.textContent = `¡Hola de nuevo, ${nombreUsuario}! ♡`;
            }
          }
        }
      };

      // Todo en paralelo: resumen, progreso (nivel/puntos) y match de tiempo a la vez
      await Promise.allSettled([
        cargarResumen(),
        sincronizarProgresoRapido(),
        cargarAvisoMatchDashboard()
      ]);
    } finally {
      dashboardLoadEnCurso = null;
    }
  })();

  return dashboardLoadEnCurso;
}

function cargarFraseDelDia() {
  const el = $('frase-dia-text');
  if (!el) return;

  const frases = [
    'Hoy también cuenta como elegirnos con calma.',
    'No todo tiene que resolverse hoy; a veces basta con seguir aquí.',
    'Lo bonito también se cuida despacio.',
    'Un vínculo sano no presiona, acompaña.',
    'Que hoy haya cariño, incluso en lo pequeño.',
    'A veces amar también es dar espacio sin soltar la mano.',
    'No hace falta hacerlo perfecto, solo hacerlo con cariño.',
    'Hoy puede ser un buen día para cuidar lo nuestro.',
    'Lo que se construye con calma también puede ser fuerte.',
    'Estar presente también es una forma de amor.'
  ];

  const hoy = new Date();
  const inicio = new Date(hoy.getFullYear(), 0, 0);
  const diaDelAno = Math.floor((hoy - inicio) / (1000 * 60 * 60 * 24));
  el.textContent = frases[diaDelAno % frases.length];
}

async function cargarAvisoMatchDashboard() {
  const box = $('dashboard-match-alert');
  if (!box) return;
  if (!state.currentUser || !state.currentUser.id) return;

  if (cargarAvisoMatchDashboard._loading) return;
  cargarAvisoMatchDashboard._loading = true;

  try {
    const data = await api('GET', '/api/tiempo/coincidencias?usuario_id=' + encodeURIComponent(state.currentUser.id));

    let html = '';
    let matches = [];

    if (!data || !data.coincidencias || !data.coincidencias.length) {
      html = `
        <div class="dashboard-match-card sin-match">
          <div class="dashboard-match-icon">🌙</div>
          <div>
            <div class="dashboard-match-title">Aún no hay match de tiempo</div>
            <div class="dashboard-match-text">Cuando sus horarios coincidan, aparecerá aquí.</div>
          </div>
        </div>
      `;
    } else {
      matches = data.coincidencias.filter(c => c.hay_coincidencia);

      if (!matches.length) {
        html = `
          <div class="dashboard-match-card sin-match">
            <div class="dashboard-match-icon">🌙</div>
            <div>
              <div class="dashboard-match-title">Sin match por ahora</div>
              <div class="dashboard-match-text">Todavía no se cruzaron sus horarios, pero pueden intentar otra fecha.</div>
            </div>
          </div>
        `;
      } else {
        const m = matches[0];
        html = `
          <div class="dashboard-match-card hay-match">
            <div class="dashboard-match-icon">✨</div>
            <div>
              <div class="dashboard-match-title">¡MATCH DE TIEMPO!</div>
              <div class="dashboard-match-text">
                Hay un ratito para verse:
                <strong>${formatHora(m.inicio_coincidencia)} — ${formatHora(m.fin_coincidencia)}</strong>
                ${m.fecha ? `<br><span>${formatFechaLarga(m.fecha)}</span>` : ''}
              </div>
            </div>
            <button class="btn-ver-match" onclick="navigateTo('tiempo')">Ver detalles</button>
          </div>
        `;
      }
    }

    if (box.innerHTML.trim() !== html.trim()) {
      box.innerHTML = html;
    }

    if (matches.length) mostrarAvisoMatch(matches);
  } catch (err) {
    console.warn('No se pudo cargar aviso de match en dashboard:', err);
  } finally {
    cargarAvisoMatchDashboard._loading = false;
  }
}

// ── RECUERDOS ─────────────────────────────────────────────────
async function loadRecuerdos() {
  const container = $('list-recuerdos');
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  try {
    const items = await api('GET', '/api/recuerdos');
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('🌸', 'Aún no hay recuerdos guardados.');
      return;
    }
    window.recuerdosCache = items;
    container.innerHTML = items.map(r => `
      <div class="item-card recuerdo-card">
        ${r.imagen_url ? `
          <div class="recuerdo-img-wrap">
            <img src="${esc(r.imagen_url)}" alt="${esc(r.titulo)}" class="recuerdo-img">
          </div>
        ` : ''}

        <div class="item-header">
          <div class="item-title">${esc(r.titulo)}</div>
          <div class="item-meta">${formatDate(r.fecha)}</div>
        </div>
        ${r.origen === 'mision' ? '<span class="badge badge-mision-evidencia">📸 Evidencia de misión</span>' : ''}

        <p class="item-desc">${esc(r.descripcion)}</p>

        ${r.enlace_url ? `
          <a class="btn-link-recuerdo" href="${esc(r.enlace_url)}" target="_blank" rel="noopener">
            Abrir algo especial ♡
          </a>
        ` : ''}

        <div class="item-actions">
          <button class="btn btn-sm btn-edit" onclick="editarRecuerdoSeguro('${esc(r.id)}')">Editar</button>
          <button class="btn btn-sm btn-delete" onclick="deleteItem('recuerdos', '${esc(r.id)}')">Quitar</button>
        </div>
      </div>
    `).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar recuerdos.</div>';
  }
}

function editarRecuerdoSeguro(id) {
  const item = (window.recuerdosCache || []).find(x => String(x.id) === String(id));
  if (!item) {
    toast('No se encontró el recuerdo para editar.');
    return;
  }
  openModal(
    'recuerdos',
    item.id,
    item.titulo || '',
    item.descripcion || '',
    normalizarFecha(item.fecha),
    (item.imagen_url && !String(item.imagen_url).startsWith('data:')) ? item.imagen_url : '',
    item.enlace_url || ''
  );
}
window.editarRecuerdoSeguro = editarRecuerdoSeguro;

// ── CITAS ─────────────────────────────────────────────────────
async function loadCitas() {
  const container = $('list-citas');
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  try {
    const items = await api('GET', '/api/citas');
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('📅', 'Aún no hay citas planeadas.');
    } else {
      window.citasCache = items;
      container.innerHTML = items.map(c => `
        <div class="item-card">
          <div class="item-header">
            <div>
              <div class="item-title">${esc(c.titulo)}</div>
              <div class="item-meta">📍 ${esc(c.lugar || 'Sin lugar')} · ${c.fecha ? formatDate(c.fecha) : 'Sin fecha'}${c.hora ? ' · 🕐 ' + esc(String(c.hora).slice(0, 5)) : ''}${c.propuesta_id ? ' · 💌 desde el buzón' : ''}</div>
            </div>
            <span class="badge ${(c.estado === 'cumplida') ? 'badge-cumplida' : (c.estado === 'cancelada') ? 'badge-cancelada' : 'badge-pendiente'}">${(c.estado || 'pendiente').toUpperCase()}</span>
          </div>
          <p class="item-desc">${esc(c.descripcion || '')}</p>
          <div class="item-actions">
            <button class="btn btn-sm btn-edit" onclick="editarCitaSeguro('${esc(c.id)}')">Editar</button>
            <button class="btn btn-sm btn-delete" onclick="deleteItem('citas', '${esc(c.id)}')">Quitar</button>
          </div>
        </div>
      `).join('');
    }

    if (typeof cargarBuzonCitas === 'function') {
      await cargarBuzonCitas();
    }
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar citas.</div>';
  }
}

function editarCitaSeguro(id) {
  const c = (window.citasCache || []).find(x => String(x.id) === String(id));
  if (!c) { toast('No se encontró el plan para editar.'); return; }
  openModal('citas', c.id, c.titulo || '', c.lugar || '', c.descripcion || '', normalizarFecha(c.fecha), c.estado || 'pendiente', c.hora ? String(c.hora).slice(0, 5) : '');
}
window.editarCitaSeguro = editarCitaSeguro;

// ── PLAYLIST ──────────────────────────────────────────────────
async function loadPlaylist() {
  const container = $('list-playlist');
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';

  try {
    const items = await api('GET', '/api/playlist');
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('🎵', 'La playlist está vacía.');
      return;
    }

    container.innerHTML = items.map(s => {
      let reproductorHTML = '';
      const accionesHTML = `
        <button class="btn btn-sm btn-edit" onclick="openModal('playlist', '${esc(s.id)}', '${esc(s.titulo)}', '${esc(s.artista||'')}', '${esc(s.enlace||'')}', '${esc(s.frase||'')}')">✎</button>
        <button class="btn btn-sm btn-delete" onclick="deleteItem('playlist', '${esc(s.id)}')">✕</button>
      `;

      if (s.enlace) {
        if (s.enlace.includes('spotify.com/track/')) {
          const trackId = s.enlace.split('track/')[1].split('?')[0];
          reproductorHTML = `
            <div style="margin-top: 12px; width: 100%;">
              <iframe style="border-radius:8px" src="https://open.spotify.com/embed/track/${trackId}?utm_source=generator&theme=0" width="100%" height="80" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
            </div>
          `;
        } else if (s.enlace.includes('youtube.com') || s.enlace.includes('youtu.be')) {
          const match = s.enlace.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))((\w|-){11})/);
          if (match && match[1]) {
            reproductorHTML = `
              <div style="margin-top: 12px; width: 100%; border-radius: 8px; overflow: hidden; border: 1px solid rgba(255,255,255,0.05);">
                <iframe width="100%" height="180" src="https://www.youtube.com/embed/${match[1]}?rel=0" frameborder="0" allowfullscreen></iframe>
              </div>
            `;
          }
        } else {
          reproductorHTML = `<a class="btn-play" href="${esc(s.enlace)}" target="_blank" rel="noopener" style="margin-top: 8px; display: inline-block;">▶ Abrir enlace</a>`;
        }
      }

      return `
        <div class="song-item" style="display:flex; flex-direction:column; gap:8px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="display:flex; gap:12px;">
              <div class="song-icon">♪</div>
              <div class="song-info">
                <div class="song-title">${esc(s.titulo)}</div>
                <div class="song-artist">${esc(s.artista || '')}</div>
                ${s.frase ? `<div class="song-frase" style="margin-top:4px; font-style:italic;">"${esc(s.frase)}"</div>` : ''}
              </div>
            </div>
            <div style="display:flex; gap:6px; align-items:center;">
              ${accionesHTML}
            </div>
          </div>
          ${reproductorHTML}
        </div>
      `;
    }).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar playlist.</div>';
  }
}

// ── RAZONES ───────────────────────────────────────────────────
async function loadRazones() {
  const container = $('list-razones');
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  try {
    const items = await api('GET', '/api/razones');
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('💜', 'Aún no hay razones.');
      return;
    }
    container.innerHTML = items.map((r, i) => `
      <div class="razon-item">
        <div class="razon-num">${String(i + 1).padStart(2, '0')}</div>
        <div class="razon-texto">${esc(r.texto)}</div>
        <div style="display:flex;gap:6px;flex-shrink:0;align-self:flex-start;">
          <button class="btn btn-sm btn-edit" onclick="openModal('razones', '${esc(r.id)}', '${esc(r.texto)}')">✎</button>
          <button class="btn btn-sm btn-delete" onclick="deleteItem('razones', '${esc(r.id)}')">✕</button>
        </div>
      </div>
    `).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar razones.</div>';
  }
}

// ── PROMESAS ──────────────────────────────────────────────────
async function loadPromesas() {
  const container = $('list-promesas');
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando...</div>';
  try {
    const items = await api('GET', '/api/promesas');
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('🤍', 'Agrega tu primera promesa.');
      return;
    }
    container.innerHTML = items.map((p, i) => `
      <div class="razon-item">
        <div class="razon-num" style="color:var(--accent-blue);">${String(i + 1).padStart(2, '0')}</div>
        <div class="razon-texto">${esc(p.texto)}</div>
        <div style="display:flex;gap:6px;flex-shrink:0;align-self:flex-start;">
          <button class="btn btn-sm btn-edit" onclick="openModal('promesas', '${esc(p.id)}', '${esc(p.texto)}')">✎</button>
          <button class="btn btn-sm btn-delete" onclick="deleteItem('promesas', '${esc(p.id)}')">✕</button>
        </div>
      </div>
    `).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar promesas.</div>';
  }
}

// ── CARTA ─────────────────────────────────────────────────────
async function loadCarta() {
  const contenedor = $('carta-lista');
  if (!contenedor) return;

  $('carta-editor').style.display = 'none';
  $('carta-vista').style.display = 'none';
  contenedor.style.display = 'block';

  contenedor.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">Cargando cartas...</p>';

  try {
    const data = await api('GET', '/api/cartas');
    if (!Array.isArray(data) || !data.length) {
      contenedor.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;padding:20px 0;">Aún no hay cartas. Escribe la primera.</p>';
      return;
    }

    contenedor.innerHTML = data.map(c => `
      <div onclick="abrirCarta('${esc(c.id)}')" style="
        background: var(--bg-card2);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        padding: 18px 22px;
        margin-bottom: 12px;
        cursor: pointer;
        transition: var(--transition);
        display: flex;
        align-items: center;
        gap: 16px;
      " onmouseover="this.style.borderColor='var(--border-glow)';this.style.transform='translateY(-1px)'"
         onmouseout="this.style.borderColor='var(--border)';this.style.transform='translateY(0)'">
        <span style="font-size:1.4rem;">✉️</span>
        <div style="flex:1;">
          <div style="font-family:'Cormorant Garamond',serif;font-size:1.05rem;color:var(--text-primary);">${esc(c.titulo || 'Sin título')}</div>
          <div style="font-size:0.75rem;color:var(--text-muted);margin-top:3px;">${c.fecha ? formatDate(c.fecha) : ''}</div>
        </div>
        <span style="color:var(--text-muted);font-size:0.85rem;">→</span>
      </div>
    `).join('');
  } catch {
    contenedor.innerHTML = '<p style="color:var(--danger);font-size:0.85rem;">Error cargando cartas.</p>';
  }
}

async function abrirCarta(id) {
  try {
    const carta = await api('GET', '/api/cartas/' + encodeURIComponent(id));
    if (!carta) return;

    $('carta-vista').dataset.id = String(carta.id);
    $('carta-vista').dataset.fecha = carta.fecha ? carta.fecha.split('T')[0] : '';

    $('carta-vista-titulo').textContent = carta.titulo || '';
    $('carta-vista-fecha').textContent = carta.fecha ? formatDate(carta.fecha) : '';
    $('carta-vista-contenido').textContent = carta.contenido || '';

    const rol = state?.currentUser?.rol || '';
    const btnEditar = $('carta-btn-editar-vista');
    if (btnEditar) {
      btnEditar.style.display = (rol === 'yo' || rol === 'admin') ? 'inline-flex' : 'none';
    }

    $('carta-lista').style.display = 'none';
    $('carta-editor').style.display = 'none';
    $('carta-vista').style.display = 'block';
  } catch {
    toast('Error al abrir la carta.');
  }
}

function pasarAEditorCarta() {
  const id = $('carta-vista').dataset.id;
  if (!id) return;

  $('carta-editor-id').value      = id;
  $('carta-titulo-input').value   = $('carta-vista-titulo').textContent;
  $('carta-contenido-input').value = $('carta-vista-contenido').textContent;
  $('carta-fecha-input').value    = $('carta-vista').dataset.fecha || '';

  $('carta-vista').style.display  = 'none';
  $('carta-editor').style.display = 'block';
}

async function guardarCarta() {
  const id = $('carta-editor-id').value;
  const body = {
    titulo:    $('carta-titulo-input').value,
    contenido: $('carta-contenido-input').value,
    fecha:     $('carta-fecha-input').value || null
  };

  const errCarta =
    errorLongitud(body.titulo, 'El título', 0, 255) ||
    (!String(body.contenido || '').trim() ? 'La carta no puede estar vacía.' : '') ||
    errorLongitud(body.contenido, 'El contenido de la carta', 10, 20000);
  if (errCarta) { toast(errCarta); return; }

  try {
    const url    = id ? '/api/cartas/' + encodeURIComponent(id) : '/api/cartas';
    const method = id ? 'PUT' : 'POST';
    const data = await api(method, url, body);
    if (data && data.error) { toast(data.error); return; }
    toast('✓ Carta guardada');
    cerrarEditorCarta();
    loadCarta();
  } catch {
    toast('Error al guardar.');
  }
}

async function eliminarCarta() {
  const id = $('carta-editor-id').value;
  if (!id) return;
  if (!confirm('¿Quitar esta carta? Quedará resguardada en el historial del sistema.')) return;
  try {
    await api('DELETE', '/api/cartas/' + encodeURIComponent(id));
    toast('Carta eliminada.');
    cerrarEditorCarta();
    loadCarta();
  } catch {
    toast('Error al eliminar.');
  }
}

function nuevaCarta() {
  $('carta-titulo-input').value    = '';
  $('carta-fecha-input').value     = '';
  $('carta-contenido-input').value = '';
  $('carta-editor-id').value       = '';
  $('carta-lista').style.display   = 'none';
  $('carta-vista').style.display   = 'none';
  $('carta-editor').style.display  = 'block';
}

function cerrarEditorCarta() {
  $('carta-editor').style.display = 'none';
  $('carta-vista').style.display  = 'none';
  $('carta-lista').style.display  = 'block';
}

function cerrarVistaCarta() {
  cerrarEditorCarta();
}

// ── MODAL CRUD ────────────────────────────────────────────────
function openModal(type, id, ...args) {
  state.modal.type = type;
  state.modal.id = id ? String(id) : null;

  const formEl = $('modal-crud-form');
  const titleEl = $('modal-crud-title');
  const isEdit = !!id;

  const forms = {
    recuerdos: () => {
      titleEl.textContent = isEdit ? 'Editar recuerdo' : 'Nuevo recuerdo';
      formEl.innerHTML = `
        <label>Título</label>
        <input type="text" id="f-titulo" maxlength="200" value="${isEdit ? esc(args[0]) : ''}" placeholder="¿Qué fue lo que pasó?"/>
        <label>Fecha</label>
        <input type="date" id="f-fecha" max="${hoyLocalISO()}" value="${isEdit ? args[2] : ''}"/>
        <label>Descripción</label>
        <textarea id="f-descripcion" maxlength="3000" placeholder="Cuéntame más...">${isEdit ? esc(args[1]) : ''}</textarea>
        <label>URL de imagen opcional</label>
        <input type="url" id="f-imagen-url" value="${isEdit ? esc(args[3] || '') : ''}" placeholder="https://..."/>
        <label>URL especial opcional</label>
        <input type="url" id="f-enlace-url" value="${isEdit ? esc(args[4] || '') : ''}" placeholder="Carta, juego, bitácora, Drive, etc."/>
      `;
    },
    citas: () => {
      titleEl.textContent = isEdit ? 'Editar plan' : 'Nuevo plan';
      formEl.innerHTML = `
        <label>Título</label>
        <input type="text" id="f-titulo" maxlength="200" value="${isEdit ? esc(args[0]) : ''}" placeholder="¿Qué vamos a hacer?"/>
        <label>Lugar</label>
        <input type="text" id="f-lugar" maxlength="200" value="${isEdit ? esc(args[1]) : ''}" placeholder="¿Dónde?"/>
        <label>Fecha</label>
        <input type="date" id="f-fecha" ${(!isEdit || args[4] === 'pendiente') ? `min="${hoyLocalISO()}"` : ''} value="${isEdit ? args[3] : ''}"/>
        <label>Hora (opcional)</label>
        <input type="time" id="f-hora" value="${isEdit ? esc(args[5] || '') : ''}"/>
        <label>Estado</label>
        <select id="f-estado">
          <option value="pendiente" ${(!isEdit || args[4] === 'pendiente') ? 'selected' : ''}>Pendiente</option>
          <option value="cumplida" ${(isEdit && args[4] === 'cumplida') ? 'selected' : ''}>Cumplida</option>
          <option value="cancelada" ${(isEdit && args[4] === 'cancelada') ? 'selected' : ''}>Cancelada</option>
        </select>
        <label>Descripción</label>
        <textarea id="f-descripcion" maxlength="3000" placeholder="Detalles...">${isEdit ? esc(args[2]) : ''}</textarea>
      `;
    },
    playlist: () => {
      titleEl.textContent = isEdit ? 'Editar canción' : 'Nueva canción';
      formEl.innerHTML = `
        <label>Título</label>
        <input type="text" id="f-titulo" maxlength="200" value="${isEdit ? esc(args[0]) : ''}" placeholder="Nombre de la canción"/>
        <label>Artista</label>
        <input type="text" id="f-artista" maxlength="200" value="${isEdit ? esc(args[1]) : ''}" placeholder="Artista"/>
        <label>Enlace</label>
        <input type="url" id="f-enlace" value="${isEdit ? esc(args[2]) : ''}" placeholder="https://..."/>
        <label>Frase favorita</label>
        <textarea id="f-frase" maxlength="1000" placeholder="La parte que más me gusta...">${isEdit ? esc(args[3]) : ''}</textarea>
      `;
    },
    razones: () => {
      titleEl.textContent = isEdit ? 'Editar razón' : 'Nueva razón';
      formEl.innerHTML = `
        <label>Razón</label>
        <textarea id="f-texto" maxlength="1000" placeholder="Porque...">${isEdit ? esc(args[0]) : ''}</textarea>
      `;
    },
    promesas: () => {
      titleEl.textContent = isEdit ? 'Editar promesa' : 'Nueva promesa';
      formEl.innerHTML = `
        <label>Promesa</label>
        <textarea id="f-texto" maxlength="1000" placeholder="Prometo...">${isEdit ? esc(args[0]) : ''}</textarea>
      `;
    },
    cajita: () => {
      titleEl.textContent = isEdit ? 'Editar detalle especial' : 'Nuevo detalle especial';
      formEl.innerHTML = `
        <label>Título</label>
        <input type="text" id="f-titulo" maxlength="200" value="${isEdit ? esc(args[0]) : ''}" placeholder="Ej: Carta de aniversario"/>
        <label>Tipo</label>
        <select id="f-tipo">
          <option value="carta" ${isEdit && args[1] === 'carta' ? 'selected' : ''}>Carta</option>
          <option value="juego" ${isEdit && args[1] === 'juego' ? 'selected' : ''}>Juego</option>
          <option value="mensaje" ${isEdit && args[1] === 'mensaje' ? 'selected' : ''}>Mensaje</option>
          <option value="bitacora" ${isEdit && args[1] === 'bitacora' ? 'selected' : ''}>Bitácora</option>
          <option value="otro" ${!isEdit || args[1] === 'otro' ? 'selected' : ''}>Otro</option>
        </select>
        <label>Descripción</label>
        <textarea id="f-descripcion" maxlength="2000" placeholder="¿Qué es este detalle?">${isEdit ? esc(args[2]) : ''}</textarea>
        <label>Enlace</label>
        <input type="url" id="f-enlace" value="${isEdit ? esc(args[3]) : ''}" placeholder="https://..."/>
        <label>Fecha</label>
        <input type="date" id="f-fecha" value="${isEdit ? args[4] : ''}"/>
      `;
    }
  };

  if (forms[type]) {
    forms[type]();
  } else {
    titleEl.textContent = 'Nuevo';
    formEl.innerHTML = '<p style="color:var(--danger);">Formulario no encontrado.</p>';
  }

  $('modal-crud').classList.add('open');

  setTimeout(() => {
    const first = formEl.querySelector('input, textarea, select');
    if (first) first.focus();
  }, 100);
}

function closeModal(id) {
  const modal = $(id);
  if (!modal) return;
  modal.classList.remove('open');
  if (id === 'modal-crud') {
    state.modal.type = null;
    state.modal.id = null;
  }
}

async function saveModal() {
  const { type, id } = state.modal;
  let body = {};

  const val = (sid) => {
    const el = $(sid);
    return el ? el.value.trim() : '';
  };

  if (type === 'recuerdos') {
    body = {
      titulo: val('f-titulo'),
      descripcion: val('f-descripcion'),
      fecha: val('f-fecha'),
      imagen_url: val('f-imagen-url'),
      enlace_url: val('f-enlace-url')
    };
    const errRecuerdo =
      (!body.titulo ? 'El título es obligatorio.' : '') ||
      errorLongitud(body.titulo, 'El título', 2, 200) ||
      errorLongitud(body.descripcion, 'La descripción', 0, 3000) ||
      (fechaEsFutura(body.fecha) ? 'La fecha de un recuerdo no puede estar en el futuro.' : '') ||
      (body.imagen_url && !esUrlValida(body.imagen_url) ? 'La URL de imagen debe empezar con http:// o https://' : '') ||
      (body.enlace_url && !esUrlValida(body.enlace_url) ? 'La URL especial debe empezar con http:// o https://' : '');
    if (errRecuerdo) { toast(errRecuerdo); return; }
  } else if (type === 'citas') {
    body = {
      titulo: val('f-titulo'),
      lugar: val('f-lugar'),
      descripcion: val('f-descripcion'),
      fecha: val('f-fecha'),
      hora: val('f-hora'),
      estado: val('f-estado') || 'pendiente'
    };
    const errCita =
      (!body.titulo ? 'El título es obligatorio.' : '') ||
      errorLongitud(body.titulo, 'El título', 2, 200) ||
      errorLongitud(body.lugar, 'El lugar', 0, 200) ||
      errorLongitud(body.descripcion, 'La descripción', 0, 3000) ||
      (body.estado === 'pendiente' && fechaEsPasada(body.fecha) ? 'No puedes agendar un plan en una fecha pasada.' : '') ||
      (body.estado === 'pendiente' && body.hora && momentoEsPasado(body.fecha, body.hora) ? 'Ese horario de hoy ya pasó. Elige una hora posterior.' : '') ||
      (body.estado === 'cumplida' && fechaEsFutura(body.fecha) ? 'No puedes marcar como cumplido un plan con fecha futura.' : '');
    if (errCita) { toast(errCita); return; }
  } else if (type === 'playlist') {
    body = {
      titulo: val('f-titulo'),
      artista: val('f-artista'),
      enlace: val('f-enlace'),
      frase: val('f-frase')
    };
    const errPlaylist =
      (!body.titulo ? 'El título es obligatorio.' : '') ||
      errorLongitud(body.titulo, 'El título', 1, 200) ||
      errorLongitud(body.artista, 'El artista', 0, 200) ||
      (body.enlace && !esUrlValida(body.enlace) ? 'El enlace debe empezar con http:// o https://' : '') ||
      errorLongitud(body.frase, 'La frase', 0, 1000);
    if (errPlaylist) { toast(errPlaylist); return; }
  } else if (type === 'razones' || type === 'promesas') {
    body = { texto: val('f-texto') };
    if (!body.texto) { toast('El campo no puede estar vacío.'); return; }
    const errTexto = errorLongitud(body.texto, type === 'razones' ? 'La razón' : 'La promesa', 3, 1000);
    if (errTexto) { toast(errTexto); return; }
  } else if (type === 'cajita') {
    body = {
      titulo: val('f-titulo'),
      tipo: val('f-tipo'),
      descripcion: val('f-descripcion'),
      enlace: val('f-enlace'),
      fecha: val('f-fecha')
    };
    if (!body.titulo) { toast('El título es obligatorio.'); return; }
    if (!body.enlace) { toast('El enlace es obligatorio.'); return; }
    const errCajita =
      errorLongitud(body.titulo, 'El título', 2, 200) ||
      errorLongitud(body.descripcion, 'La descripción', 0, 2000) ||
      (!esUrlValida(body.enlace) ? 'El enlace debe empezar con http:// o https://' : '');
    if (errCajita) { toast(errCajita); return; }
  } else {
    toast('Tipo de formulario no válido.');
    return;
  }

  const method = id ? 'PUT' : 'POST';
  const url = '/api/' + type + (id ? '/' + encodeURIComponent(id) : '');

  try {
    const data = await api(method, url, body);
    if (data && data.error) {
      toast(data.error);
      return;
    }

    closeModal('modal-crud');
    toast(id ? '✓ Actualizado con éxito' : '✓ Guardado con éxito');

    const reloaders = {
      recuerdos: loadRecuerdos,
      citas: loadCitas,
      playlist: loadPlaylist,
      razones: loadRazones,
      promesas: loadPromesas,
      cajita: loadCajita
    };

    if (reloaders[type]) reloaders[type]();
    if (type === 'recuerdos' || type === 'citas' || type === 'razones') loadDashboard();
  } catch {
    toast('Error al guardar. Verifica la conexión.');
  }
}

async function deleteItem(type, id) {
  if (!confirm('¿Quitar este elemento? Dejará de mostrarse, pero quedará resguardado en el historial del sistema.')) return;
  try {
    const data = await api('DELETE', '/api/' + type + '/' + encodeURIComponent(id));
    if (data && data.error) {
      toast(data.error);
      return;
    }
    toast('Elemento quitado.');
    const reloaders = {
      recuerdos: loadRecuerdos,
      citas: loadCitas,
      playlist: loadPlaylist,
      razones: loadRazones,
      promesas: loadPromesas,
      cajita: loadCajita
    };
    if (reloaders[type]) reloaders[type]();
    loadDashboard();
  } catch {
    toast('Error al eliminar.');
  }
}

// ── CAJITA ESPECIAL ───────────────────────────────────────────
async function loadCajita() {
  const container = $('list-cajita');
  if (!container) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando cajita...</div>';

  try {
    const items = await api('GET', '/api/cajita');
    window.cajitaCache = items;

    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = emptyState('🎁', 'Aún no hay detalles guardados en la cajita.');
      return;
    }

    const iconos = { carta: '💌', juego: '🎮', mensaje: '💬', bitacora: '📖', otro: '✨' };

    container.innerHTML = items.map(item => `
      <div class="item-card cajita-card">
        <div class="item-header">
          <div>
            <div class="item-title">${iconos[item.tipo] || '✨'} ${esc(item.titulo)}</div>
            <div class="item-meta">
              ${item.tipo ? esc(item.tipo) : 'otro'} ${item.fecha ? ' · ' + formatDate(item.fecha) : ''}
            </div>
          </div>
        </div>
        <p class="item-desc">${esc(item.descripcion || '')}</p>
        ${item.enlace ? `<a class="btn-link-recuerdo" href="${esc(item.enlace)}" target="_blank" rel="noopener">Abrir detalle especial ♡</a>` : ''}
        <div class="item-actions">
          <button class="btn btn-sm btn-edit" onclick="editarCajitaSeguro('${esc(item.id)}')">Editar</button>
          <button class="btn btn-sm btn-delete" onclick="deleteItem('cajita', '${esc(item.id)}')">Eliminar</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    console.error('Error al cargar cajita:', err);
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar la cajita.</div>';
  }
}

function editarCajitaSeguro(id) {
  const item = (window.cajitaCache || []).find(x => String(x.id) === String(id));
  if (!item) {
    toast('No se encontró el detalle para editar.');
    return;
  }
  openModal(
    'cajita',
    item.id,
    item.titulo || '',
    item.tipo || 'otro',
    item.descripcion || '',
    item.enlace || '',
    normalizarFecha(item.fecha)
  );
}
window.editarCajitaSeguro = editarCajitaSeguro;

// ── MI CUENTA / PERFIL ────────────────────────────────────────
async function abrirModalPerfil() {
  if (!state.currentUser || !state.currentUser.id) {
    toast('Primero inicia sesión.');
    return;
  }

  $('perfil-vincular-message').textContent = '';
  $('perfil-input-codigo').value = '';

  try {
    const data = await api('GET', '/api/auth/perfil/' + encodeURIComponent(state.currentUser.id));

    if (!data.ok) {
      toast(data.error || 'No se pudo cargar el perfil.');
      return;
    }

    const u = data.usuario;
    $('perfil-codigo-pareja').textContent = u.codigo_pareja || '—';

    if (u.pareja_id) {
      $('perfil-seccion-vincular').style.display = 'none';
    } else {
      $('perfil-seccion-vincular').style.display = 'block';
    }

    $('perfil-display-name').value = u.display_name || u.nombre || u.usuario || '';
    $('perfil-usuario').value = u.usuario || '';
    $('perfil-contrasena-actual').value = '';
    $('perfil-nueva-contrasena').value = '';
    $('perfil-color').value = u.color_perfil || '#22d3ee';
    if ($('perfil-fecha-relacion')) {
      $('perfil-fecha-relacion').value = normalizarFecha(u.fecha_relacion);
      $('perfil-fecha-relacion').max = hoyLocalISO();
    }
    state.currentUser.pareja_id = u.pareja_id || null;

    $('modal-perfil').classList.add('open');
  } catch (err) {
    console.error(err);
    toast('Error al cargar perfil.');
  }
}

async function guardarPerfil() {
  if (!state.currentUser || !state.currentUser.id) {
    toast('Primero inicia sesión.');
    return;
  }

  const displayName = $('perfil-display-name').value.trim();
  const usuario = $('perfil-usuario').value.trim();
  const contrasenaActual = $('perfil-contrasena-actual').value.trim();
  const nuevaContrasena = $('perfil-nueva-contrasena').value.trim();
  const colorPerfil = $('perfil-color').value || '#22d3ee';
  const fechaRelacion = $('perfil-fecha-relacion') ? $('perfil-fecha-relacion').value.trim() : '';

  if (!usuario || !displayName) {
    toast('El nombre visible y el usuario son obligatorios.');
    return;
  }

  const errPerfil =
    errorLongitud(displayName, 'El nombre visible', 2, 150) ||
    (!/^[a-zA-Z0-9_.]{2,30}$/.test(usuario) ? 'El usuario debe tener 2-30 caracteres: letras, números, punto o guion bajo (sin espacios).' : '') ||
    (nuevaContrasena && nuevaContrasena.length < 6 ? 'La nueva contraseña debe tener al menos 6 caracteres.' : '') ||
    (nuevaContrasena && !contrasenaActual ? 'Escribe tu contraseña actual para cambiarla.' : '') ||
    (fechaEsFutura(fechaRelacion) ? 'La fecha de inicio de la relación no puede estar en el futuro.' : '');
  if (errPerfil) { toast(errPerfil); return; }

  try {
    const data = await api('PUT', '/api/auth/perfil/' + encodeURIComponent(state.currentUser.id), {
      usuario,
      nombre: displayName,
      display_name: displayName,
      color_perfil: colorPerfil,
      fecha_relacion: fechaRelacion || null,
      contrasena_actual: contrasenaActual,
      nueva_contrasena: nuevaContrasena
    });

    if (!data.ok) {
      toast(data.error || 'No se pudo actualizar el perfil.');
      return;
    }

    state.currentUser.usuario = data.usuario.usuario;
    state.currentUser.nombre = data.usuario.nombre;
    state.currentUser.display_name = data.usuario.display_name;
    state.currentUser.color_perfil = data.usuario.color_perfil;
    sessionStorage.setItem('siga_user', JSON.stringify(state.currentUser));

    renderUsuarioActual();
    closeModal('modal-perfil');
    toast('✓ Perfil actualizado con éxito');

    if (typeof loadDashboard === 'function') {
      await loadDashboard();
    }
  } catch (err) {
    console.error(err);
    toast('Error de conexión al guardar perfil.');
  }
}
window.guardarPerfil = guardarPerfil;

async function vincularDesdePerfil() {
  const codigo = $('perfil-input-codigo').value.trim().toUpperCase();
  const msgEl  = $('perfil-vincular-message');

  if (!codigo || codigo.length !== 6) {
    msgEl.style.color = '#f87171';
    msgEl.textContent = 'El código debe tener 6 caracteres.';
    return;
  }

  msgEl.style.color = '#aaa';
  msgEl.textContent = 'Vinculando...';

  try {
    const data = await api('POST', '/api/auth/vincular', {
      usuario_id: String(state.currentUser.id),
      codigo_pareja: codigo
    });

    if (data.ok) {
      msgEl.style.color = '#4ade80';
      msgEl.textContent = '✅ ¡Vinculación exitosa! Reiniciando espacio...';
      setTimeout(() => {
        closeModal('modal-perfil');
        window.location.reload();
      }, 2000);
    } else {
      msgEl.style.color = '#f87171';
      msgEl.textContent = data.error || 'Código incorrecto o ya usado.';
    }
  } catch (err) {
    console.error(err);
    msgEl.style.color = '#f87171';
    msgEl.textContent = 'Error de conexión.';
  }
}

// ── ESCAPING DE TEXTO ─────────────────────────────────────────
function esc(str) {
  if (str === undefined || str === null) return '';
  const mapa = {
    '&': String.fromCharCode(38, 97, 109, 112, 59),
    '<': String.fromCharCode(38, 108, 116, 59),
    '>': String.fromCharCode(38, 103, 116, 59),
    '"': String.fromCharCode(38, 113, 117, 111, 116, 59),
    "'": String.fromCharCode(38, 35, 51, 57, 59)
  };
  return String(str).replace(/[&<>"']/g, (m) => mapa[m]);
}

function emptyState(icon, msg) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">${icon}</div>
      <div class="empty-state-text">${msg}</div>
    </div>
  `;
}

const modalCrud = $('modal-crud');
if (modalCrud) {
  modalCrud.addEventListener('click', function(e) {
    if (e.target === this) closeModal('modal-crud');
  });
}

const modalPerfil = $('modal-perfil');
if (modalPerfil) {
  modalPerfil.addEventListener('click', function(e) {
    if (e.target === this) closeModal('modal-perfil');
  });
}

/* ============================================================
   MÓDULO: Nuestro Tiempo
   ============================================================ */
function sonidoMatch() {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioContext();
    const notas = [523.25, 659.25, 783.99, 1046.5];

    notas.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + i * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 0.2);
    });
  } catch {}
}

function matchSigueVigente(match) {
  const fecha = normalizarFecha(match.fecha);
  const horaFin = match.fin_coincidencia || '';
  if (!fecha || !horaFin) return false;
  const finMatch = new Date(`${fecha}T${String(horaFin).substring(0, 5)}:00`);
  if (isNaN(finMatch.getTime())) return false;
  return finMatch >= new Date();
}

function claveMatch(match) {
  return `match_avisado_${state.currentUser?.id || 'anonimo'}_${normalizarFecha(match.fecha)}_${match.inicio_coincidencia || ''}_${match.fin_coincidencia || ''}`;
}

function mostrarAvisoMatch(coincidencias) {
  const matches = coincidencias.filter(c => c.hay_coincidencia && matchSigueVigente(c));
  if (!matches.length) return;

  const matchNuevo = matches.find(m => localStorage.getItem(claveMatch(m)) !== '1');
  if (!matchNuevo) return;

  localStorage.setItem(claveMatch(matchNuevo), '1');
  sonidoMatch();

  const aviso = document.createElement('div');
  aviso.className = 'match-toast';
  aviso.innerHTML = `
    <div class="match-toast-icon">✨</div>
    <div>
      <div class="match-toast-title">¡MATCH DE TIEMPO!</div>
      <div class="match-toast-text">
        Hay un ratito donde sí pueden verse 💙<br>
        <strong>${formatHora(matchNuevo.inicio_coincidencia)} — ${formatHora(matchNuevo.fin_coincidencia)}</strong>
      </div>
    </div>
  `;

  document.body.appendChild(aviso);
  setTimeout(() => aviso.classList.add('show'), 50);
  setTimeout(() => {
    aviso.classList.remove('show');
    setTimeout(() => aviso.remove(), 400);
  }, 4200);
}

const tiempoState = {
  usuarioId:   null,
  nombre:      null,
  usuarioSlug: null,
  editandoId:  null,
  tabActual:   'mis',
};

function seleccionarTiempoUser(slug) {
  tiempoState.usuarioSlug = slug;
  document.querySelectorAll('.tiempo-user-btn').forEach(b => b.classList.remove('selected'));
  const btn = slug === 'yo' ? $('tbtn-yo') : $('tbtn-ella');
  if (btn) btn.classList.add('selected');
  if ($('t-pass')) $('t-pass').focus();
}

async function loginTiempo() {
  const slug = tiempoState.usuarioSlug;
  const contrasena = $('t-pass') ? $('t-pass').value.trim() : '';
  const errEl = $('t-login-error');

  if (errEl) errEl.textContent = '';
  if (!slug) { if (errEl) errEl.textContent = 'Elige quién eres (Yo o Ella).'; return; }
  if (!contrasena) { if (errEl) errEl.textContent = 'Ingresa tu contraseña.'; return; }

  try {
    const data = await api('POST', '/api/auth/login', { usuario: slug, contrasena });
    if (!data.ok) {
      if (errEl) errEl.textContent = data.error || 'Credenciales incorrectas.';
      return;
    }
    sessionStorage.setItem('siga_token', data.token);
    tiempoState.usuarioId = String(data.usuario_id);
    tiempoState.nombre = data.nombre;
    tiempoState.usuarioSlug = slug;

    if ($('tiempo-login-wrap')) $('tiempo-login-wrap').style.display = 'none';
    if ($('tiempo-panel')) $('tiempo-panel').classList.add('active');
    if ($('tiempo-badge-nombre')) $('tiempo-badge-nombre').textContent = data.nombre || slug;
    if ($('t-pass')) $('t-pass').value = '';

    await Promise.all([loadDisponibilidades(), loadCoincidencias()]);
  } catch {
    if (errEl) errEl.textContent = 'No se pudo conectar con el servidor.';
  }
}

function logoutTiempo() {
  navigateTo('dashboard');
}

function initTiempoPage() {
  const loginWrap = $('tiempo-login-wrap');
  const panel = $('tiempo-panel');

  if (!state.currentUser || !state.currentUser.id) {
    if (loginWrap) loginWrap.style.display = 'none';
    if (panel) {
      panel.classList.remove('active');
      panel.style.display = 'none';
    }
    toast('Primero inicia sesión.');
    return;
  }

  tiempoState.usuarioId = String(state.currentUser.id);
  tiempoState.nombre = state.currentUser.display_name || state.currentUser.nombre || state.currentUser.usuario;
  tiempoState.usuarioSlug = state.currentUser.usuario;

  if (loginWrap) loginWrap.style.display = 'none';
  if (panel) {
    panel.classList.add('active');
    panel.style.display = 'block';
  }
  if ($('tiempo-badge-nombre')) $('tiempo-badge-nombre').textContent = tiempoState.nombre;

  loadDisponibilidades();
  loadCoincidencias();
}
window.initTiempoPage = initTiempoPage;

function switchTiempoTab(tab) {
  tiempoState.tabActual = tab;
  document.querySelectorAll('#page-tiempo .tiempo-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('#page-tiempo .tiempo-tab-content').forEach(c => c.classList.remove('active'));

  const tabBtn = tab === 'mis' ? $('ttab-mis') : $('ttab-coin');
  const tabContent = tab === 'mis' ? $('tcontent-mis') : $('tcontent-coin');
  if (tabBtn) tabBtn.classList.add('active');
  if (tabContent) tabContent.classList.add('active');

  if (tab === 'coincidencias') loadCoincidencias();
}

async function loadDisponibilidades() {
  const container = $('list-disponibilidades');
  if (!container || !tiempoState.usuarioId) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:16px;">Cargando...</div>';

  try {
    const items = await api('GET', '/api/tiempo/disponibilidad?usuario_id=' + encodeURIComponent(tiempoState.usuarioId));
    if (!Array.isArray(items) || !items.length) {
      container.innerHTML = `
        <div class="tiempo-empty">
          <div class="tiempo-empty-icon">🕐</div>
          <div class="tiempo-empty-text">No tienes disponibilidades registradas.<br/>Agrega una para que podamos encontrar un momento.</div>
        </div>`;
      return;
    }

    container.innerHTML = items.map(d => {
      const fechaInfo = formatFechaCorta(d.fecha);
      const fechaEditar = normalizarFecha(d.fecha);

      return `
        <div class="disp-item">
          <div class="disp-fecha-block">
            <div class="disp-fecha-dia">${fechaInfo.dia}</div>
            <div class="disp-fecha-mes">${fechaInfo.mes}</div>
          </div>
          <div class="disp-info">
            <div class="disp-horas">${formatHora(d.hora_inicio)} — ${formatHora(d.hora_fin)}</div>
            <div class="disp-msg">
              ${fechaInfo.texto === 'Fecha por revisar' ? 'Fecha pendiente de revisar' : fechaInfo.texto}
              ${d.lugar ? ' · 📍 ' + esc(d.lugar) : ''}
              ${d.mensaje ? ' · ' + esc(d.mensaje) : ''}
            </div>
          </div>
          <div class="disp-actions">
            <button class="btn btn-sm btn-edit" onclick="editarDisponibilidad('${esc(d.id)}', '${fechaEditar}', '${d.hora_inicio}', '${d.hora_fin}', '${esc(d.lugar || '')}', '${esc(d.mensaje || '')}')">✎</button>
            <button class="btn btn-sm btn-delete" onclick="eliminarDisponibilidad('${esc(d.id)}')">✕</button>
          </div>
        </div>`;
    }).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:16px;">Error al cargar disponibilidades.</div>';
  }
}

async function loadCoincidencias() {
  const container = $('list-coincidencias');
  if (!container || !tiempoState.usuarioId) return;
  container.innerHTML = '<div style="color:var(--text-muted);padding:16px;">Calculando coincidencias...</div>';

  try {
    const data = await api('GET', '/api/tiempo/coincidencias?usuario_id=' + encodeURIComponent(tiempoState.usuarioId));

    if (data.sin_par) {
      container.innerHTML = `
        <div class="tiempo-empty">
          <div class="tiempo-empty-icon">🌙</div>
          <div class="tiempo-empty-text">El otro usuario aún no ha registrado disponibilidad.</div>
        </div>`;
      return;
    }

    const { coincidencias } = data;
    if (!coincidencias || !coincidencias.length) {
      container.innerHTML = `
        <div class="tiempo-empty">
          <div class="tiempo-empty-icon">🌙</div>
          <div class="tiempo-empty-text">Aún no hay match de tiempo.</div>
        </div>`;
      return;
    }

    mostrarAvisoMatch(coincidencias);

    container.innerHTML = coincidencias.map(c => {
      const fechaStr = formatFechaLarga(c.fecha);
      const mi = c.mi_disponibilidad || {};
      const otra = c.otra_disponibilidad || {};

      if (c.hay_coincidencia) {
        return `
          <div class="coincidencia-card match">
            <div class="coincidencia-header">
              <span style="font-size:1.1rem;">💙</span>
              <div class="coincidencia-fecha">${fechaStr}</div>
            </div>
            <div class="coincidencia-resultado found">✨ MATCH de tiempo 💙</div>
            <div class="coincidencia-horario">⏰ ${formatHora(c.inicio_coincidencia)} — ${formatHora(c.fin_coincidencia)}</div>
            <div class="coincidencia-mi-disp">
              <strong>Tu bloque:</strong> <span>${formatHora(mi.hora_inicio)} – ${formatHora(mi.hora_fin)}</span>
            </div>
            <div class="coincidencia-mi-disp" style="margin-top:10px;border-top:1px solid rgba(255,255,255,.08);padding-top:10px;">
              <strong>Su bloque:</strong> <span>${formatHora(otra.hora_inicio)} – ${formatHora(otra.hora_fin)}</span>
            </div>
          </div>`;
      }

      return `
        <div class="coincidencia-card no-match">
          <div class="coincidencia-header">
            <span style="font-size:1.1rem;">🌙</span>
            <div class="coincidencia-fecha">${fechaStr}</div>
          </div>
          <div class="coincidencia-resultado not-found">Sin match por ahora 🌙</div>
        </div>`;
    }).join('');
  } catch {
    container.innerHTML = '<div style="color:var(--danger);padding:16px;">Error al calcular coincidencias.</div>';
  }
}

function openModalTiempo() {
  tiempoState.editandoId = null;
  if ($('modal-tiempo-title')) $('modal-tiempo-title').textContent = 'Agregar disponibilidad';
  if ($('t-fecha')) { $('t-fecha').value = ''; $('t-fecha').min = hoyLocalISO(); }
  if ($('t-inicio')) $('t-inicio').value = '';
  if ($('t-fin')) $('t-fin').value = '';
  if ($('t-lugar')) $('t-lugar').value = '';
  if ($('t-mensaje')) $('t-mensaje').value = '';
  $('modal-tiempo').classList.add('open');
}

function editarDisponibilidad(id, fecha, inicio, fin, lugar, mensaje) {
  tiempoState.editandoId = String(id);
  if ($('modal-tiempo-title')) $('modal-tiempo-title').textContent = 'Editar disponibilidad';
  if ($('t-fecha')) { $('t-fecha').value = fecha; $('t-fecha').min = hoyLocalISO(); }
  if ($('t-inicio')) $('t-inicio').value = inicio.substring(0, 5);
  if ($('t-fin')) $('t-fin').value = fin.substring(0, 5);
  if ($('t-lugar')) $('t-lugar').value = lugar || '';
  if ($('t-mensaje')) $('t-mensaje').value = mensaje || '';
  $('modal-tiempo').classList.add('open');
}

async function guardarDisponibilidad() {
  if (!tiempoState.usuarioId) { toast('Primero inicia sesión en el módulo.'); return; }

  const fecha = $('t-fecha') ? $('t-fecha').value.trim() : '';
  const inicio = $('t-inicio') ? $('t-inicio').value.trim() : '';
  const fin = $('t-fin') ? $('t-fin').value.trim() : '';
  const lugar = $('t-lugar') ? $('t-lugar').value.trim() : '';
  const mensaje = $('t-mensaje') ? $('t-mensaje').value.trim() : '';

  if (!fecha || !inicio || !fin) { toast('Fecha, hora inicio y hora fin son obligatorios.'); return; }
  if (inicio >= fin) { toast('La hora de inicio debe ser menor que la de fin.'); return; }
  if (fechaEsPasada(fecha)) { toast('No puedes registrar disponibilidad en una fecha pasada.'); return; }
  if (fecha === hoyLocalISO() && fin <= ahoraLocalHHMM()) { toast('Ese horario de hoy ya pasó. Elige una hora de fin posterior.'); return; }
  if (lugar.length > 150) { toast('El lugar no puede superar 150 caracteres.'); return; }
  if (mensaje.length > 300) { toast('El mensaje no puede superar 300 caracteres.'); return; }

  const body = {
    usuario_id: String(tiempoState.usuarioId),
    fecha,
    hora_inicio: inicio,
    hora_fin: fin,
    lugar: lugar || null,
    mensaje: mensaje || null,
  };

  try {
    const data = tiempoState.editandoId
      ? await api('PUT', '/api/tiempo/disponibilidad/' + encodeURIComponent(tiempoState.editandoId), body)
      : await api('POST', '/api/tiempo/disponibilidad', body);

    if (data && data.error) { toast(data.error); return; }

    toast(tiempoState.editandoId ? '✓ Disponibilidad actualizada' : '✓ Disponibilidad guardada');
    closeModal('modal-tiempo');
    tiempoState.editandoId = null;
    await Promise.all([loadDisponibilidades(), loadCoincidencias(), loadDashboard()]);
  } catch {
    toast('Error al guardar disponibilidad.');
  }
}

async function eliminarDisponibilidad(id) {
  if (!confirm('¿Quitar esta disponibilidad?')) return;
  try {
    await api('DELETE', '/api/tiempo/disponibilidad/' + encodeURIComponent(id), { usuario_id: String(tiempoState.usuarioId) });
    toast('Eliminado correctamente.');
    await Promise.all([loadDisponibilidades(), loadCoincidencias()]);
  } catch {
    toast('Error al eliminar.');
  }
}

function formatHora(h) {
  if (!h) return '';
  return String(h).substring(0, 5);
}

// ── MODO AVIÓN ──────────────────────────────────────────────────
async function loadCalma() {
  const box = $('calma-activa-box');
  if (!box) return;

  if (!state.currentUser || !state.currentUser.id) {
    box.innerHTML = `<div class="calma-empty"><div class="calma-empty-icon">✈️</div><h3>Primero inicia sesión</h3></div>`;
    return;
  }

  box.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando Modo avión...</div>';

  try {
    const data = await api('GET', '/api/calma/estado');
    if (!data.ok) return;

    const activo = !!data.activo && data.modo;
    const modo = data.modo;
    const soyAdmin = state.currentUser.rol === 'admin';
    const yoSoyQuienActivo = activo && String(modo.usuario_id) === String(state.currentUser.id);

    if (!activo) {
      box.innerHTML = `
        <div class="modo-avion-card">
          <div class="modo-avion-icon">✈️</div>
          <h2>Modo avión</h2>
          <p>Un botón simple para decir: no estoy disponible por ahora.</p>
          ${soyAdmin ? `<div class="modo-avion-status tranquilo"><strong>Modo avión desactivado.</strong></div>` : `<button class="btn-save modo-avion-main-btn" onclick="activarModoAvion()">Activar modo avión</button>`}
        </div>
      `;
      return;
    }

    if (yoSoyQuienActivo) {
      box.innerHTML = `
        <div class="modo-avion-card activo">
          <div class="modo-avion-icon">✈️</div>
          <h2>Estás en modo avión</h2>
          <div class="modo-avion-status activo"><strong>Modo avión activo.</strong><span>${esc(modo.mensaje || '')}</span></div>
          <button class="btn-save modo-avion-main-btn" onclick="desactivarModoAvion()">Desactivar modo avión</button>
        </div>
      `;
      return;
    }

    box.innerHTML = `
      <div class="modo-avion-card activo">
        <div class="modo-avion-icon">✈️</div>
        <h2>${esc(modo.usuario_nombre || 'Esta persona')} está en modo avión</h2>
        <div class="modo-avion-status activo"><strong>Modo avión activo.</strong><span>${esc(modo.mensaje || '')}</span></div>
      </div>
    `;
  } catch {
    box.innerHTML = `<div class="calma-empty"><h3>Error al cargar Modo avión</h3></div>`;
  }
}

async function activarModoAvion() {
  if (!state.currentUser || !state.currentUser.id) return;
  try {
    const data = await api('POST', '/api/calma/activar', {
      usuario_id: String(state.currentUser.id),
      mensaje: 'Estoy en modo avión. No estoy disponible por ahora.'
    });
    if (data.ok) { toast('Modo avión activado.'); loadCalma(); }
  } catch { toast('Error al activar Modo avión.'); }
}

async function desactivarModoAvion() {
  if (!state.currentUser || !state.currentUser.id) return;
  try {
    const data = await api('POST', '/api/calma/desactivar', { usuario_id: String(state.currentUser.id) });
    if (data.ok) { toast('Modo avión desactivado.'); loadCalma(); }
  } catch { toast('Error al desactivar Modo avión.'); }
}

window.loadCalma = loadCalma;
window.activarModoAvion = activarModoAvion;
window.desactivarModoAvion = desactivarModoAvion;

document.addEventListener('DOMContentLoaded', actualizarVisibilidadAdminNav);
window.mostrarPanelAdminSiCorresponde = actualizarVisibilidadAdminNav;

// ── BUZÓN DE SOLICITUDES DE CITAS ───────────────────────────────
const ESTADOS_PROPUESTA = {
  pendiente:  { color: '#ffca28', texto: 'Pendiente' },
  reagendada: { color: '#7aaef0', texto: 'Reagendada' },
  aceptada:   { color: '#4ade80', texto: 'Aceptada' },
  rechazada:  { color: '#f87171', texto: 'Rechazada' },
  cancelada:  { color: '#9ca3af', texto: 'Cancelada' },
  vencida:    { color: '#9ca3af', texto: 'Vencida' }
};

function obtenerBuzonCitasContainer() {
  let buzon = $('buzon-citas-box');
  if (buzon) return buzon;

  const pageCitas = $('page-citas') || $('list-citas')?.parentElement;
  if (!pageCitas) return null;

  buzon = document.createElement('div');
  buzon.id = 'buzon-citas-box';
  buzon.className = 'buzon-box';
  pageCitas.appendChild(buzon);
  return buzon;
}

function renderPropuesta(p) {
  const est = ESTADOS_PROPUESTA[p.estado] || ESTADOS_PROPUESTA.pendiente;
  const quien = p.soy_remitente ? `Tú → ${esc(p.destinatario_nombre || 'tu pareja')}` : `${esc(p.remitente_nombre || 'Tu pareja')} → tú`;
  const cuando = `${formatFechaLarga(p.fecha)}${p.hora ? ' · ' + esc(p.hora) : ''}`;

  let acciones = '';
  if (p.puedo_responder) {
    acciones = `
      <button class="btn btn-sm btn-buzon-ok" onclick="responderPropuesta('${esc(p.id)}', 'aceptada')">Aceptar</button>
      <button class="btn btn-sm" onclick="abrirReagendarPropuesta('${esc(p.id)}')">Reagendar</button>
      <button class="btn btn-sm btn-delete" onclick="responderPropuesta('${esc(p.id)}', 'rechazada')">Rechazar</button>
    `;
  } else if (p.puedo_cancelar) {
    acciones = `
      <span class="buzon-esperando">⏳ Esperando respuesta de tu pareja</span>
      <button class="btn btn-sm btn-delete" onclick="cancelarPropuesta('${esc(p.id)}')">Cancelar</button>
    `;
  } else if (p.estado === 'aceptada') {
    acciones = `<span class="buzon-esperando">✓ Agregada a Nuestros planes</span>`;
  }

  return `
    <div class="buzon-item" style="border-left-color:${est.color};">
      <div class="buzon-item-top">
        <strong>${esc(p.titulo)}</strong>
        <span class="buzon-estado" style="color:${est.color};">${est.texto}</span>
      </div>
      <div class="buzon-meta">${quien} · 📅 ${cuando}${p.lugar ? ' · 📍 ' + esc(p.lugar) : ''}</div>
      ${p.descripcion ? `<p class="buzon-desc">${esc(p.descripcion)}</p>` : ''}
      ${p.ultimo_mensaje ? `<p class="buzon-msg">💬 “${esc(p.ultimo_mensaje)}”</p>` : ''}
      ${acciones ? `<div class="buzon-acciones">${acciones}</div>` : ''}
    </div>
  `;
}

async function cargarBuzonCitas() {
  const buzon = obtenerBuzonCitasContainer();
  if (!buzon) return;

  buzon.innerHTML = '<div class="buzon-cargando">Cargando buzón...</div>';

  try {
    const data = await api('GET', '/api/citas/propuestas/todas');

    if (!data || data.ok === false) {
      buzon.innerHTML = `
        <div class="buzon-header"><h3>Buzón de Solicitudes 💌</h3></div>
        <p class="buzon-vacio" style="color:var(--danger);">${esc(data?.error || 'No se pudo cargar el buzón.')}</p>`;
      return;
    }

    const propuestas = Array.isArray(data.propuestas) ? data.propuestas : [];
    window.buzonCache = propuestas;
    const porResponder = propuestas.filter(p => p.puedo_responder).length;

    let html = `
      <div class="buzon-header">
        <h3>Buzón de Solicitudes 💌 ${porResponder ? `<span class="buzon-contador">${porResponder}</span>` : ''}</h3>
        ${data.tiene_pareja ? '<button class="btn-save btn-sm" onclick="abrirModalPropuesta()">+ Proponer una cita</button>' : ''}
      </div>
    `;

    if (!data.tiene_pareja) {
      html += '<p class="buzon-vacio">Vincúlate con tu pareja desde "Mi cuenta" para enviarse propuestas de citas.</p>';
    } else if (!propuestas.length) {
      html += '<p class="buzon-vacio">No hay solicitudes todavía. ¡Propón la primera cita!</p>';
    } else {
      html += propuestas.map(renderPropuesta).join('');
    }

    buzon.innerHTML = html;
  } catch (e) {
    console.error('Error al cargar buzón', e);
    buzon.innerHTML = '<p class="buzon-vacio" style="color:var(--danger);">Error de conexión al cargar el buzón.</p>';
  }
}

function prepararModalPropuesta(modo, propuesta) {
  $('prop-modo').value = modo;
  $('prop-id').value = propuesta ? propuesta.id : '';
  $('prop-error').textContent = '';
  $('prop-fecha').min = hoyLocalISO();

  const esNueva = modo === 'nueva';
  $('prop-bloque-datos').style.display = esNueva ? 'block' : 'none';
  $('prop-bloque-mensaje').style.display = esNueva ? 'none' : 'block';
  $('modal-propuesta-title').textContent = esNueva ? 'Proponer una cita 💌' : `Reagendar: ${propuesta.titulo}`;
  $('prop-btn-guardar').textContent = esNueva ? 'Enviar propuesta' : 'Proponer nueva fecha';

  $('prop-titulo').value = '';
  $('prop-lugar').value = '';
  $('prop-descripcion').value = '';
  $('prop-mensaje').value = '';
  $('prop-fecha').value = propuesta && propuesta.fecha >= hoyLocalISO() ? propuesta.fecha : '';
  $('prop-hora').value = propuesta && propuesta.hora ? propuesta.hora : '';

  $('modal-propuesta').classList.add('open');
  setTimeout(() => (esNueva ? $('prop-titulo') : $('prop-fecha')).focus(), 80);
}

function abrirModalPropuesta() {
  prepararModalPropuesta('nueva', null);
}

function abrirReagendarPropuesta(id) {
  const p = (window.buzonCache || []).find(x => String(x.id) === String(id));
  if (!p) return toast('No se encontró la propuesta.');
  prepararModalPropuesta('reagendar', p);
}

async function guardarPropuesta() {
  const modo = $('prop-modo').value;
  const errEl = $('prop-error');
  const fecha = $('prop-fecha').value;
  const hora = $('prop-hora').value;
  errEl.textContent = '';

  let error = '';
  if (modo === 'nueva') {
    const titulo = $('prop-titulo').value.trim();
    error = (!titulo ? 'Escribe qué quieres hacer en la cita.' : '') ||
      errorLongitud(titulo, 'El título', 2, 200) ||
      errorLongitud($('prop-lugar').value, 'El lugar', 0, 200) ||
      errorLongitud($('prop-descripcion').value, 'Los detalles', 0, 1000);
  } else {
    error = errorLongitud($('prop-mensaje').value, 'El mensaje', 0, 500);
  }
  error = error ||
    (!fecha ? 'Elige una fecha.' : '') ||
    (!hora ? 'Elige una hora.' : '') ||
    (fechaEsPasada(fecha) ? 'No puedes proponer una cita en una fecha pasada.' : '') ||
    (momentoEsPasado(fecha, hora) ? 'Ese horario ya pasó. Elige una hora posterior a la actual.' : '');

  if (error) { errEl.textContent = error; return; }

  const btn = $('prop-btn-guardar');
  btn.disabled = true;
  try {
    const data = modo === 'nueva'
      ? await api('POST', '/api/citas/propuestas/nueva', {
          titulo: $('prop-titulo').value.trim(),
          lugar: $('prop-lugar').value.trim(),
          descripcion: $('prop-descripcion').value.trim(),
          fecha,
          hora
        })
      : await api('PUT', `/api/citas/propuestas/${encodeURIComponent($('prop-id').value)}/responder`, {
          estado: 'reagendada',
          fecha,
          hora,
          mensaje: $('prop-mensaje').value.trim()
        });

    if (!data || data.ok === false || data.error) {
      errEl.textContent = (data && data.error) || 'No se pudo guardar la propuesta.';
      return;
    }

    closeModal('modal-propuesta');
    toast(modo === 'nueva' ? 'Propuesta enviada ♡' : 'Nueva fecha propuesta ♡');
    await cargarBuzonCitas();
  } catch (err) {
    errEl.textContent = 'Error de conexión.';
  } finally {
    btn.disabled = false;
  }
}

async function responderPropuesta(id, estado) {
  const textos = {
    aceptada: '¿Aceptar esta cita? Se agregará a "Nuestros planes".',
    rechazada: '¿Rechazar esta propuesta?'
  };
  if (!confirm(textos[estado] || '¿Confirmar?')) return;

  const mensaje = prompt('Puedes dejar un mensaje opcional (máx. 500 caracteres):') || '';
  if (mensaje.length > 500) { toast('El mensaje no puede superar 500 caracteres.'); return; }

  const data = await api('PUT', `/api/citas/propuestas/${encodeURIComponent(id)}/responder`, { estado, mensaje: mensaje.trim() });
  if (!data || data.ok === false || data.error) {
    toast((data && data.error) || 'No se pudo responder la propuesta.');
    return;
  }
  toast(estado === 'aceptada' ? '¡Cita aceptada! Ya está en sus planes ♡' : 'Propuesta rechazada.');
  if (estado === 'aceptada') await loadCitas();
  else await cargarBuzonCitas();
}

async function cancelarPropuesta(id) {
  if (!confirm('¿Cancelar esta propuesta?')) return;
  const data = await api('PUT', `/api/citas/propuestas/${encodeURIComponent(id)}/cancelar`, {});
  if (!data || data.ok === false || data.error) {
    toast((data && data.error) || 'No se pudo cancelar.');
    return;
  }
  toast('Propuesta cancelada.');
  await cargarBuzonCitas();
}

window.abrirModalPropuesta = abrirModalPropuesta;
window.abrirReagendarPropuesta = abrirReagendarPropuesta;
window.guardarPropuesta = guardarPropuesta;
window.responderPropuesta = responderPropuesta;
window.cancelarPropuesta = cancelarPropuesta;
window.cargarBuzonCitas = cargarBuzonCitas;

// ── DENUNCIA PROTOCOLAR ─────────────────────────────────────────
const CATEGORIAS_DENUNCIA = {
  violencia_psicologica: 'Violencia psicológica',
  violencia_fisica: 'Violencia física',
  acoso_o_control: 'Acoso o control excesivo',
  amenazas: 'Amenazas',
  contenido_inapropiado: 'Contenido inapropiado',
  suplantacion_o_cuenta: 'Suplantación / cuenta',
  otro: 'Otro'
};

const ESTADOS_DENUNCIA = {
  pendiente: 'Pendiente de revisión',
  en_revision: 'En revisión',
  resuelta: 'Resuelta',
  descartada: 'Descartada'
};

async function abrirModalDenuncia() {
  $('den-categoria').value = '';
  $('den-fecha').value = '';
  $('den-fecha').max = hoyLocalISO();
  $('den-descripcion').value = '';
  $('den-contador').textContent = '0 / 3000';
  $('den-pareja').checked = false;
  $('den-error').textContent = '';
  $('den-pareja-wrap').style.display = state.currentUser && state.currentUser.pareja_id ? 'flex' : 'none';
  $('modal-denuncia').classList.add('open');
  cargarMisDenuncias();
}

async function cargarMisDenuncias() {
  const box = $('den-mias');
  if (!box) return;
  box.innerHTML = '';
  try {
    const data = await api('GET', '/api/denuncias/mias');
    const items = (data && data.items) || [];
    if (!items.length) return;
    box.innerHTML = `
      <div class="den-mias-title">Mis denuncias anteriores</div>
      ${items.map(d => `
        <div class="den-mia">
          <div><strong>${esc(CATEGORIAS_DENUNCIA[d.categoria] || d.categoria)}</strong> · <span class="den-estado den-${esc(d.estado)}">${esc(ESTADOS_DENUNCIA[d.estado] || d.estado)}</span></div>
          <small>${formatDate(d.creado_en)}</small>
          ${d.respuesta_admin ? `<p>Respuesta: ${esc(d.respuesta_admin)}</p>` : ''}
        </div>
      `).join('')}
    `;
  } catch {}
}

async function enviarDenuncia() {
  const categoria = $('den-categoria').value;
  const descripcion = $('den-descripcion').value.trim();
  const fecha = $('den-fecha').value;
  const errEl = $('den-error');
  errEl.textContent = '';

  const error =
    (!categoria ? 'Selecciona una categoría.' : '') ||
    (descripcion.length < 20 ? 'Describe los hechos con al menos 20 caracteres.' : '') ||
    errorLongitud(descripcion, 'La descripción', 0, 3000) ||
    (fechaEsFutura(fecha) ? 'La fecha del incidente no puede estar en el futuro.' : '');
  if (error) { errEl.textContent = error; return; }

  if (!confirm('¿Enviar esta denuncia al administrador?')) return;

  const btn = $('den-btn');
  btn.disabled = true;
  try {
    const data = await api('POST', '/api/denuncias', {
      categoria,
      descripcion,
      fecha_incidente: fecha || null,
      denunciar_pareja: $('den-pareja').checked
    });
    if (!data || !data.ok) {
      errEl.textContent = (data && data.error) || 'No se pudo enviar la denuncia.';
      return;
    }
    toast(data.mensaje || 'Denuncia enviada.');
    $('den-descripcion').value = '';
    $('den-categoria').value = '';
    $('den-contador').textContent = '0 / 3000';
    cargarMisDenuncias();
  } catch {
    errEl.textContent = 'Error de conexión.';
  } finally {
    btn.disabled = false;
  }
}

window.abrirModalDenuncia = abrirModalDenuncia;
window.enviarDenuncia = enviarDenuncia;

document.addEventListener('DOMContentLoaded', () => {
  const txt = $('den-descripcion');
  if (txt) txt.addEventListener('input', () => { $('den-contador').textContent = `${txt.value.length} / 3000`; });
  ['modal-propuesta', 'modal-evidencia', 'modal-denuncia'].forEach(id => {
    const m = $(id);
    if (m) m.addEventListener('click', e => { if (e.target === m) closeModal(id); });
  });
});
