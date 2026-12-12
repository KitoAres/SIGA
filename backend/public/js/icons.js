/* ======================================================
   SIGA — js/icons.js
   Nombres simples, en minúsculas y sin espacios
   ====================================================== */
'use strict';

(function () {
  const RUTA_IMGS = 'img/icons/';

  const ARCHIVOS_DIBUJOS = {
    dashboard: 'dashboard.jpg',
    recuerdos: 'recuerdos.jpg',
    citas: 'planes.jpg',
    playlist: 'playlist.jpg',
    razones: 'razones.jpg',
    promesas: 'promesas.jpg',
    carta: 'carta.jpg',
    tiempo: 'nos-vemos.jpg',
    eventos: 'misiones.jpg',
    cajita: 'cajita.jpg',
    analisis: 'analisis.jpg',
    espacio: 'mi-espacio.jpg',
    sigy: 'sigy.jpg',
    calma: 'modo-avion.jpg',
    admin: 'admin.jpg',
    luna: 'luna.jpg',
    trofeo: 'trofeo.jpg'
  };

  const SVG_RESPALDO = {
    destellos: '<path d="M12 3l2.1 6.4L20.5 11.5l-6.4 2.1L12 20l-2.1-6.4L3.5 11.5l6.4-2.1Z" fill="rgba(217,138,140,0.22)"/>',
    camara: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><circle cx="12" cy="13.2" r="3.2"/>',
    ubicacion: '<path d="M12 20.5S18 15.1 18 10.2a6 6 0 1 0-12 0c0 4.9 6 10.3 6 10.3Z"/><circle cx="12" cy="10.2" r="2"/>',
    dado: '<rect x="4.5" y="4.5" width="15" height="15" rx="3"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/>',
    nota: '<path d="M14.5 4.2L19.8 9.5L9.5 19.8H4.2V14.5Z"/>',
    perfil: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5.5 19.2c1-3.4 3.5-5 6.5-5s5.5 1.6 6.5 5"/>',
    mente: '<circle cx="12" cy="12" r="7.5"/><path d="M12 7v10M7 12h10"/>',
    lista: '<rect x="5" y="4" width="14" height="16" rx="2.5"/><path d="M9 8.5h6.5M9 12h6.5M9 15.5h4"/>',
    dialogo: '<path d="M5 6.5h14a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5H9.5l-4 3v-3H5A2.5 2.5 0 0 1 2.5 15V9A2.5 2.5 0 0 1 5 6.5Z"/>',
    check: '<circle cx="12" cy="12" r="8"/><path d="M8.6 12.2l2.3 2.3 4.7-4.7"/>',
    escudo: '<path d="M12 3.2L19 6.3v5.5c0 4.6-3 8.2-7 9.6-4-1.4-7-5-7-9.6V6.3Z"/>'
  };

  function inyectarEstilosIconos() {
    if (document.getElementById('siga-chibi-icon-styles')) return;
    const style = document.createElement('style');
    style.id = 'siga-chibi-icon-styles';
    style.textContent = `
      .siga-icon-wrap {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        overflow: hidden;
        flex-shrink: 0;
        vertical-align: middle;
      }
      .siga-icon-wrap .siga-chibi-img {
        width: 100% !important;
        height: 100% !important;
        object-fit: cover;
        border-radius: 50%;
        transform: scale(1.26);
        display: block;
      }
      .siga-icon-wrap-lg {
        width: 68px !important;
        height: 68px !important;
      }
      .siga-icon-wrap-lg .siga-chibi-img {
        transform: scale(1.24);
      }
      .empty-state-icon .siga-icon-wrap-lg,
      .sigy-intro-card-icon .siga-icon-wrap-lg,
      .eventos-hero-icon .siga-icon-wrap-lg,
      .cajita-intro-icon .siga-icon-wrap-lg,
      .espacio-intro-icon .siga-icon-wrap-lg,
      .calma-intro-icon .siga-icon-wrap-lg,
      .admin-hero-icon .siga-icon-wrap-lg {
        width: 82px !important;
        height: 82px !important;
      }
      .siga-chibi-img {
        width: 34px;
        height: 34px;
        object-fit: cover;
        border-radius: 50%;
        vertical-align: middle;
        flex-shrink: 0;
      }
      .siga-chibi-img.siga-icon-lg {
        width: 68px;
        height: 68px;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  inyectarEstilosIconos();

  function sigaIcon(nombre, extraClass = '') {
    const esGrande = extraClass.includes('lg');
    const cls = ['siga-icon', extraClass].filter(Boolean).join(' ');
    const archivo = ARCHIVOS_DIBUJOS[nombre];

    if (archivo) {
      const size = esGrande ? 68 : 34;
      return `<img src="${RUTA_IMGS}${archivo}" alt="" class="siga-chibi-img ${cls}" width="${size}" height="${size}" loading="lazy" onerror="this.style.display='none'">`;
    }

    const inner = SVG_RESPALDO[nombre] || SVG_RESPALDO.destellos;
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  window.sigaIcon = sigaIcon;

  const MAPA_EMOJIS = {
    '✦': 'dashboard', '✧': 'dashboard',
    '🌸': 'recuerdos',
    '📅': 'citas',
    '🎵': 'playlist', '🎶': 'playlist',
    '💜': 'razones', '❤️': 'razones', '❤': 'razones', '💖': 'razones', '💘': 'razones', '💕': 'razones',
    '🤍': 'promesas',
    '✉️': 'carta', '✉': 'carta', '💌': 'carta', '📨': 'carta',
    '🕐': 'tiempo', '🕒': 'tiempo', '⏰': 'tiempo', '⏳': 'tiempo',
    '🎯': 'eventos',
    '🎁': 'cajita',
    '📊': 'analisis', '📈': 'analisis',
    '🌿': 'espacio', '🌱': 'espacio',
    '👻': 'sigy',
    '✈️': 'calma', '✈': 'calma',
    '🛡️': 'escudo', '🛡': 'escudo', '🔑': 'admin',
    '🌙': 'luna',
    '🏆': 'trofeo',
    '✨': 'destellos', '⭐': 'destellos', '🌟': 'destellos',
    '📸': 'camara',
    '📍': 'ubicacion',
    '🎲': 'dado',
    '📝': 'nota', '✍️': 'nota', '✍': 'nota',
    '👤': 'perfil',
    '🧠': 'mente',
    '📋': 'lista',
    '💬': 'dialogo',
    '✅': 'check'
  };

  const EMOJIS_ORDENADOS = Object.keys(MAPA_EMOJIS).sort((a, b) => b.length - a.length);
  const REGEX_EMOJIS = new RegExp(
    '(' + EMOJIS_ORDENADOS.map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')',
    'g'
  );

  const TAGS_IGNORADOS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'SVG']);

  function debeIgnorarNodo(node) {
    const parent = node.parentElement;
    if (!parent) return true;
    if (TAGS_IGNORADOS.has(parent.tagName)) return true;
    if (parent.closest('.sigy-corazon, .sigy-heart-pop, .mision-confetti, [data-no-siga-icon]')) return true;
    return false;
  }

  function resolverIconoContextual(emoji, parentEl) {
    const texto = (parentEl?.textContent || '').trim();
    if (texto.includes('SIGy') && (emoji === '✨' || emoji === '👻')) return 'sigy';
    if (texto.includes('Panel admin') && (emoji === '📊' || emoji === '🛡️' || emoji === '🛡')) return 'admin';
    if (parentEl?.closest('.frase-dia-icon')) return 'carta';
    return MAPA_EMOJIS[emoji] || 'destellos';
  }

  function reemplazarEmojisEnArbol(raiz = document.body) {
    if (!raiz) return;
    inyectarEstilosIconos();

    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
    const nodos = [];
    let actual;
    while ((actual = walker.nextNode())) {
      if (!debeIgnorarNodo(actual) && REGEX_EMOJIS.test(actual.nodeValue)) {
        nodos.push(actual);
      }
      REGEX_EMOJIS.lastIndex = 0;
    }

    nodos.forEach(node => {
      const texto = node.nodeValue;
      const parent = node.parentElement;
      if (!parent || !texto) return;

      const soloEmoji = EMOJIS_ORDENADOS.includes(texto.trim()) && parent.children.length === 0;
      const esGrande = soloEmoji && Boolean(
        parent.closest('.stat-icon, .dashboard-match-icon, .misiones-dashboard-icon, .frase-dia-icon, .empty-state-icon, .modo-avion-icon, .sigy-intro-card-icon, .eventos-hero-icon, .cajita-intro-icon, .espacio-intro-icon, .calma-intro-icon, .admin-hero-icon, .tiempo-login-icon, [data-icon-lg]')
      );

      const partes = texto.split(REGEX_EMOJIS);
      const frag = document.createDocumentFragment();

      partes.forEach(trozo => {
        if (!trozo) return;
        if (MAPA_EMOJIS[trozo]) {
          const nombreIcono = resolverIconoContextual(trozo, parent);
          const span = document.createElement('span');
          span.className = esGrande ? 'siga-icon-wrap siga-icon-wrap-lg' : 'siga-icon-wrap';
          span.innerHTML = sigaIcon(nombreIcono, esGrande ? 'siga-icon-lg' : '');
          frag.appendChild(span);
        } else {
          frag.appendChild(document.createTextNode(trozo));
        }
      });

      parent.replaceChild(frag, node);
    });
  }

  let rafPendiente = false;
  function programarReemplazo() {
    if (rafPendiente) return;
    rafPendiente = true;
    requestAnimationFrame(() => {
      rafPendiente = false;
      reemplazarEmojisEnArbol(document.body);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    inyectarEstilosIconos();
    reemplazarEmojisEnArbol(document.body);
    const obs = new MutationObserver(() => programarReemplazo());
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.aplicarIconosSiga = () => reemplazarEmojisEnArbol(document.body);
})();
