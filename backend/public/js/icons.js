/* ======================================================
   SIGA — js/icons.js
   Set de iconos vectoriales SVG duotono hechos a medida
   y reemplazo automático en la interfaz.
   ====================================================== */
'use strict';

(function () {
  const SVG_ATTRS = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

  const ICONOS_SIGA = {
    // ── Navegación principal ──
    dashboard: `
      <path d="M12 2.8L14.1 9.9L21.2 12L14.1 14.1L12 21.2L9.9 14.1L2.8 12L9.9 9.9Z" fill="var(--siga-icon-fill)"/>
      <path d="M18.5 4.2L19.1 5.9L20.8 6.5L19.1 7.1L18.5 8.8L17.9 7.1L16.2 6.5L17.9 5.9Z"/>
    `,
    recuerdos: `
      <path d="M12 11.4C9.9 8.7 9.9 4.8 12 4.8C14.1 4.8 14.1 8.7 12 11.4Z" fill="var(--siga-icon-fill)"/>
      <path d="M12.6 11.8C14.5 9.1 18.2 7.9 19 9.9C19.8 11.9 16 13.1 12.6 11.8Z" fill="var(--siga-icon-fill)"/>
      <path d="M12.4 12.5C15.6 13.4 17.9 16.5 16.2 17.8C14.5 19.1 12.2 15.9 12.4 12.5Z" fill="var(--siga-icon-fill)"/>
      <path d="M11.6 12.5C11.8 15.9 9.5 19.1 7.8 17.8C6.1 16.5 8.4 13.4 11.6 12.5Z" fill="var(--siga-icon-fill)"/>
      <path d="M11.4 11.8C8 13.1 4.2 11.9 5 9.9C5.8 7.9 9.5 9.1 11.4 11.8Z" fill="var(--siga-icon-fill)"/>
      <circle cx="12" cy="12" r="1.4" fill="currentColor"/>
    `,
    citas: `
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" fill="var(--siga-icon-fill)"/>
      <path d="M3.5 9.5H20.5M8 3.2V6.4M16 3.2V6.4"/>
      <path d="M12 17.4C12 17.4 9.2 15.5 9.2 13.6C9.2 12.6 10 11.9 10.9 11.9C11.5 11.9 11.8 12.2 12 12.6C12.2 12.2 12.5 11.9 13.1 11.9C14 11.9 14.8 12.6 14.8 13.6C14.8 15.5 12 17.4 12 17.4Z"/>
    `,
    playlist: `
      <circle cx="7.8" cy="17.5" r="2.6" fill="var(--siga-icon-fill)"/>
      <circle cx="17.2" cy="15.5" r="2.6" fill="var(--siga-icon-fill)"/>
      <path d="M10.4 17.5V6.2L19.8 4.2V15.5"/>
      <path d="M10.4 9.4L19.8 7.4"/>
    `,
    razones: `
      <path d="M12 20.2C12 20.2 4 15.1 4 9.3C4 6.6 6.1 4.6 8.6 4.6C10.2 4.6 11.5 5.4 12 6.6C12.5 5.4 13.8 4.6 15.4 4.6C17.9 4.6 20 6.6 20 9.3C20 15.1 12 20.2 12 20.2Z" fill="var(--siga-icon-fill)"/>
      <path d="M8.5 8.5C8.5 7.6 9.2 7 10.1 7"/>
    `,
    promesas: `
      <circle cx="9.2" cy="12.8" r="4.6" fill="var(--siga-icon-fill)"/>
      <circle cx="14.8" cy="12.8" r="4.6" fill="var(--siga-icon-fill)"/>
      <path d="M12 3.8L12.6 5.4L14.2 6L12.6 6.6L12 8.2L11.4 6.6L9.8 6L11.4 5.4Z"/>
    `,
    carta: `
      <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="var(--siga-icon-fill)"/>
      <path d="M3.6 6.6L12 12.8L20.4 6.6"/>
      <circle cx="12" cy="12.8" r="2" fill="currentColor"/>
    `,
    tiempo: `
      <circle cx="12" cy="12" r="8.5" fill="var(--siga-icon-fill)"/>
      <path d="M12 7.5V12L15 13.8"/>
    `,
    eventos: `
      <circle cx="12" cy="12" r="8.2" fill="var(--siga-icon-fill)"/>
      <circle cx="12" cy="12" r="4.2"/>
      <circle cx="12" cy="12" r="1.2" fill="currentColor"/>
      <path d="M16.2 7.8L20.4 3.6M17.2 3.6H20.4V6.8"/>
    `,
    cajita: `
      <rect x="4.2" y="10" width="15.6" height="10.2" rx="2" fill="var(--siga-icon-fill)"/>
      <rect x="3.2" y="7.2" width="17.6" height="3" rx="1"/>
      <path d="M12 7.2V20.2"/>
      <path d="M12 7.2C10.2 7.2 8.2 6.4 8.2 4.8C8.2 3.7 9.4 3.2 10.5 4C11.4 4.6 12 7.2 12 7.2Z"/>
      <path d="M12 7.2C13.8 7.2 15.8 6.4 15.8 4.8C15.8 3.7 14.6 3.2 13.5 4C12.6 4.6 12 7.2 12 7.2Z"/>
    `,
    analisis: `
      <rect x="4" y="13.2" width="3.2" height="6.8" rx="1" fill="var(--siga-icon-fill)"/>
      <rect x="10.4" y="9.4" width="3.2" height="10.6" rx="1" fill="var(--siga-icon-fill)"/>
      <rect x="16.8" y="5.6" width="3.2" height="14.4" rx="1" fill="var(--siga-icon-fill)"/>
      <path d="M4.6 9.8L10.6 6.4L16.6 3.6"/>
    `,
    espacio: `
      <path d="M12 20V11"/>
      <path d="M12 14.2C8.2 14.2 6 11.7 6 8.4C9.3 8.4 12 10.6 12 14.2Z" fill="var(--siga-icon-fill)"/>
      <path d="M12 11.6C15.5 11.6 18 9.3 18 6C14.7 6 12 8.3 12 11.6Z" fill="var(--siga-icon-fill)"/>
    `,
    sigy: `
      <path d="M12 3.2C12.8 4.6 14.5 5.2 15.8 6.4C17.3 7.8 18 9.8 18 12.2V18.5C18 19.2 17.2 19.6 16.6 19.1L15 17.8L13.4 19.2C12.6 19.8 11.4 19.8 10.6 19.2L9 17.8L7.4 19.1C6.8 19.6 6 19.2 6 18.5V12.2C6 9.3 7.6 6.7 10.2 5.5C11.1 5.1 11.7 4.2 12 3.2Z" fill="var(--siga-icon-fill)"/>
      <circle cx="10" cy="12" r="1" fill="currentColor"/>
      <circle cx="14" cy="12" r="1" fill="currentColor"/>
    `,
    calma: `
      <path d="M20.5 4.2L3.5 11.2L10.2 13.8L17.5 7.2L12.2 14.8L18.2 17.5L20.5 4.2Z" fill="var(--siga-icon-fill)"/>
      <path d="M10.2 13.8V19.2L13.2 16"/>
    `,
    admin: `
      <path d="M12 3L19 6.2V11.8C19 16.4 16 20.1 12 21.5C8 20.1 5 16.4 5 11.8V6.2L12 3Z" fill="var(--siga-icon-fill)"/>
      <path d="M9.5 12.2L11.2 13.9L14.8 10.3"/>
    `,

    // ── Dashboard y detalles ──
    luna: `
      <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5A7.5 7.5 0 1 0 19.5 14.5Z" fill="var(--siga-icon-fill)"/>
      <path d="M17.5 4.8L18 6.1L19.3 6.6L18 7.1L17.5 8.4L17 7.1L15.7 6.6L17 6.1Z"/>
    `,
    trofeo: `
      <path d="M7.5 4.5H16.5V10.5C16.5 13 14.5 15 12 15C9.5 15 7.5 13 7.5 10.5V4.5Z" fill="var(--siga-icon-fill)"/>
      <path d="M7.5 6.5H5.2C4.5 6.5 4 7 4 7.7C4 9.5 5.4 11 7.5 11M16.5 6.5H18.8C19.5 6.5 20 7 20 7.7C20 9.5 18.6 11 16.5 11"/>
      <path d="M12 15V19M8.5 19.2H15.5"/>
    `,
    destellos: `
      <path d="M10.5 3.5L12.1 8.4L17 10L12.1 11.6L10.5 16.5L8.9 11.6L4 10L8.9 8.4Z" fill="var(--siga-icon-fill)"/>
      <path d="M18 14L18.8 16.2L21 17L18.8 17.8L18 20L17.2 17.8L15 17L17.2 16.2Z"/>
    `,
    frase: `
      <path d="M19.5 4.5C15.5 5 11.5 8.5 9.5 13.5L8 18.5L13 17C18 15 20.5 10.5 19.5 4.5Z" fill="var(--siga-icon-fill)"/>
      <path d="M6 20L14.5 10.5"/>
    `,
    camara: `
      <rect x="3.5" y="7" width="17" height="12.5" rx="2.5" fill="var(--siga-icon-fill)"/>
      <path d="M8.5 7L10 4.8H14L15.5 7"/>
      <circle cx="12" cy="13.2" r="3.2"/>
    `,
    ubicacion: `
      <path d="M12 20.5C12 20.5 18 15.2 18 10.2C18 6.9 15.3 4.2 12 4.2C8.7 4.2 6 6.9 6 10.2C6 15.2 12 20.5 12 20.5Z" fill="var(--siga-icon-fill)"/>
      <circle cx="12" cy="10.2" r="2.2"/>
    `
  };

  function sigaIcon(nombre, extraClass = '') {
    const inner = ICONOS_SIGA[nombre] || ICONOS_SIGA.destellos;
    const cls = ['siga-icon', extraClass].filter(Boolean).join(' ');
    return `<svg class="${cls}" ${SVG_ATTRS}>${inner}</svg>`;
  }

  window.sigaIcon = sigaIcon;
  window.ICONOS_SIGA = ICONOS_SIGA;

  // Mapa de emojis → nombre del icono SVG
  const MAPA_EMOJIS = {
    '✦': 'dashboard',
    '🌸': 'recuerdos',
    '📅': 'citas',
    '🎵': 'playlist',
    '💜': 'razones',
    '🤍': 'promesas',
    '✉️': 'carta',
    '✉': 'carta',
    '💌': 'carta',
    '🕒': 'tiempo',
    '🕐': 'tiempo',
    '⏰': 'tiempo',
    '🎯': 'eventos',
    '🎁': 'cajita',
    '📊': 'analisis',
    '📈': 'analisis',
    '🌱': 'espacio',
    '👻': 'sigy',
    '✈️': 'calma',
    '✈': 'calma',
    '🛡️': 'admin',
    '🛡': 'admin',
    '🌙': 'luna',
    '🏆': 'trofeo',
    '✨': 'destellos',
    '📸': 'camara',
    '📍': 'ubicacion'
  };

  // Reemplazo automático seguro solo en elementos visuales de interfaz
  const SELECTORES_UI = [
    '.nav-item',
    '.stat-icon',
    '.stat-card > div:first-child',
    '.dashboard-match-icon',
    '.misiones-dashboard-icon',
    '.misiones-dashboard-title',
    '.frase-dia-icon',
    '.empty-state-icon',
    '.modo-avion-icon',
    '.sigy-intro-card-icon'
  ].join(',');

  function reemplazarEnContenedor(el) {
    if (!el || el.dataset.sigaIconDone === '1') return;

    // Si es un contenedor dedicado exclusivamente a un icono
    const textoLimpio = el.textContent.trim();
    if (el.children.length === 0 && MAPA_EMOJIS[textoLimpio]) {
      const clave = el.closest('.nav-item')?.textContent.includes('SIGy') ? 'sigy' : MAPA_EMOJIS[textoLimpio];
      el.innerHTML = sigaIcon(clave, 'siga-icon-lg');
      el.dataset.sigaIconDone = '1';
      return;
    }

    // Si es un botón o título con icono + texto (ej: nav-item o título de nivel)
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    const nodos = [];
    let n;
    while ((n = walker.nextNode())) nodos.push(n);

    let cambio = false;
    nodos.forEach(node => {
      const val = node.nodeValue;
      if (!val || !val.trim()) return;

      for (const [emoji, iconName] of Object.entries(MAPA_EMOJIS)) {
        if (val.includes(emoji)) {
          const claveFinal = (emoji === '✨' && el.textContent.includes('SIGy')) ? 'sigy' : iconName;
          const partes = val.split(emoji);
          const frag = document.createDocumentFragment();
          partes.forEach((parte, idx) => {
            if (parte) frag.appendChild(document.createTextNode(parte));
            if (idx < partes.length - 1) {
              const wrap = document.createElement('span');
              wrap.className = 'siga-icon-wrap';
              wrap.innerHTML = sigaIcon(claveFinal);
              frag.appendChild(wrap);
            }
          });
          node.parentNode.replaceChild(frag, node);
          cambio = true;
          break;
        }
      }
    });

    if (cambio) el.dataset.sigaIconDone = '1';
  }

  function aplicarIconosSiga() {
    document.querySelectorAll(SELECTORES_UI).forEach(reemplazarEnContenedor);
  }

  document.addEventListener('DOMContentLoaded', () => {
    aplicarIconosSiga();
    const obs = new MutationObserver(() => aplicarIconosSiga());
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.aplicarIconosSiga = aplicarIconosSiga;
})();
