/* ======================================================
   SIGA — js/icons.js
   Sistema de iconos vectoriales exclusivos de SIGA
   Estilo: "Constelación & Lacre Editorial" (duotono grabado)
   ====================================================== */
'use strict';

(function () {
  const SVG_ATTRS =
    'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

  // Inyecta definiciones SVG globales (degradados cálidos exclusivos de SIGA)
  function inyectarDefsSiga() {
    if (document.getElementById('siga-svg-defs')) return;
    const svgDefs = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgDefs.id = 'siga-svg-defs';
    svgDefs.setAttribute('width', '0');
    svgDefs.setAttribute('height', '0');
    svgDefs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;';
    svgDefs.innerHTML = `
      <defs>
        <linearGradient id="siga-grad-fill" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#d98a8c" stop-opacity="0.30"/>
          <stop offset="100%" stop-color="#9e4b57" stop-opacity="0.10"/>
        </linearGradient>
        <linearGradient id="siga-grad-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#ede4e6" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#c46874" stop-opacity="0.14"/>
        </linearGradient>
      </defs>
    `;
    document.body.prepend(svgDefs);
  }

  const ICONOS_SIGA = {
    // ── Navegación principal (exclusivos SIGA) ──────────────────────
    dashboard: `
      <path d="M5.2 16.8A8.5 8.5 0 1 1 18.8 7.2" stroke-width="1.05" stroke-dasharray="2.4 2.2" opacity="0.65"/>
      <path d="M12 3.1L13.75 10.25L20.9 12L13.75 13.75L12 20.9L10.25 13.75L3.1 12L10.25 10.25Z" fill="url(#siga-grad-fill)"/>
      <circle cx="18.3" cy="17.8" r="0.95" fill="currentColor" stroke="none"/>
      <circle cx="6.1" cy="6.4" r="0.75" fill="currentColor" stroke="none"/>
    `,
    recuerdos: `
      <path d="M12 11.2C10.1 8.5 10.2 4.7 12 4.7C13.8 4.7 13.9 8.5 12 11.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M12.7 11.7C14.7 9.1 18.3 8 19 9.8C19.7 11.6 16 12.9 12.7 11.7Z" fill="url(#siga-grad-fill)"/>
      <path d="M12.4 12.6C15.5 13.5 17.7 16.6 16.1 17.8C14.5 19 12.2 15.8 12.4 12.6Z" fill="url(#siga-grad-fill)"/>
      <path d="M11.6 12.6C11.8 15.8 9.5 19 7.9 17.8C6.3 16.6 8.5 13.5 11.6 12.6Z" fill="url(#siga-grad-fill)"/>
      <path d="M11.3 11.7C8 12.9 4.3 11.6 5 9.8C5.7 8 9.3 9.1 11.3 11.7Z" fill="url(#siga-grad-fill)"/>
      <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none"/>
      <circle cx="18.5" cy="5.5" r="0.85" fill="currentColor" stroke="none"/>
      <circle cx="5.4" cy="17.2" r="0.75" fill="currentColor" stroke="none"/>
    `,
    citas: `
      <circle cx="9.6" cy="12" r="5.6" fill="url(#siga-grad-fill)"/>
      <circle cx="14.4" cy="12" r="5.6" fill="url(#siga-grad-fill)"/>
      <path d="M12 9.4L12.55 11.45L14.6 12L12.55 12.55L12 14.6L11.45 12.55L9.4 12L11.45 11.45Z" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="4.2" r="0.85" fill="currentColor" stroke="none"/>
    `,
    playlist: `
      <circle cx="10.8" cy="13.2" r="7" fill="url(#siga-grad-fill)"/>
      <path d="M7.2 10.2A4.8 4.8 0 0 1 13.8 9.6" stroke-width="0.95" opacity="0.75"/>
      <circle cx="10.8" cy="13.2" r="2.1"/>
      <path d="M16.6 11.5V4.2L20.6 5.6"/>
      <circle cx="15.3" cy="11.5" r="1.35" fill="currentColor" stroke="none"/>
    `,
    razones: `
      <path d="M12 20.3C12 20.3 4.2 15.1 4.2 9.3C4.2 6.6 6.3 4.7 8.7 4.7C10.3 4.7 11.5 5.6 12 6.9C12.5 5.6 13.7 4.7 15.3 4.7C17.7 4.7 19.8 6.6 19.8 9.3C19.8 14.1 14.9 18 12.7 19.8" fill="url(#siga-grad-fill)"/>
      <path d="M7.4 9.2C7.4 7.8 8.4 6.9 9.7 6.9" stroke-width="0.95" opacity="0.8"/>
      <circle cx="12" cy="20.4" r="0.95" fill="currentColor" stroke="none"/>
      <circle cx="19.4" cy="5.4" r="0.8" fill="currentColor" stroke="none"/>
    `,
    promesas: `
      <path d="M8.3 15.4C5.7 15.4 4 13.8 4 11.8C4 9.8 5.7 8.2 8.3 8.2C11.3 8.2 12.7 15.4 15.7 15.4C18.3 15.4 20 13.8 20 11.8C20 9.8 18.3 8.2 15.7 8.2C12.7 8.2 11.3 15.4 8.3 15.4Z" fill="url(#siga-grad-fill)"/>
      <path d="M6.4 15.1L4.7 18.2M17.6 15.1L19.3 18.2" stroke-width="1.1"/>
      <circle cx="12" cy="11.8" r="1.15" fill="currentColor" stroke="none"/>
    `,
    carta: `
      <path d="M3.5 9.2L12 14.6L20.5 9.2V18.3C20.5 19.2 19.8 19.9 18.9 19.9H5.1C4.2 19.9 3.5 19.2 3.5 18.3V9.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M3.5 9.2L12 3.8L20.5 9.2"/>
      <path d="M8.5 9.2H15.5" stroke-width="0.95" opacity="0.75"/>
      <circle cx="12" cy="14.6" r="1.75" fill="currentColor" stroke="none"/>
    `,
    tiempo: `
      <path d="M6.8 3.6H17.2M6.8 20.4H17.2"/>
      <path d="M8.2 3.6C8.2 8.1 12 10.5 12 12C12 13.5 8.2 15.9 8.2 20.4H15.8C15.8 15.9 12 13.5 12 12C12 10.5 15.8 8.1 15.8 3.6Z" fill="url(#siga-grad-fill)"/>
      <circle cx="12" cy="14.8" r="0.75" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="17.2" r="0.75" fill="currentColor" stroke="none"/>
      <path d="M9.6 19.2Q12 17.8 14.4 19.2" stroke-width="1"/>
    `,
    eventos: `
      <path d="M4.8 16.5A8.8 8.8 0 0 1 17.5 5.2" stroke-width="1" stroke-dasharray="2 2.2" opacity="0.65"/>
      <path d="M5.5 17.5L10.4 11.6L15.2 14.1L19.4 6.6"/>
      <circle cx="5.5" cy="17.5" r="1.35" fill="currentColor" stroke="none"/>
      <circle cx="10.4" cy="11.6" r="1.2" fill="currentColor" stroke="none"/>
      <circle cx="15.2" cy="14.1" r="1.2" fill="currentColor" stroke="none"/>
      <path d="M19.4 4.2L20 6L21.8 6.6L20 7.2L19.4 9L18.8 7.2L17 6.6L18.8 6Z" fill="currentColor" stroke="none"/>
    `,
    cajita: `
      <rect x="4.5" y="11.2" width="15" height="8.6" rx="2.2" fill="url(#siga-grad-fill)"/>
      <path d="M4 11.2L6.2 7.6H17.8L20 11.2"/>
      <path d="M12 11.2V19.8"/>
      <path d="M12 2.8L12.65 4.55L14.4 5.2L12.65 5.85L12 7.6L11.35 5.85L9.6 5.2L11.35 4.55Z" fill="currentColor" stroke="none"/>
    `,
    analisis: `
      <circle cx="12" cy="12" r="8.4" stroke-width="1" opacity="0.65"/>
      <circle cx="12" cy="12" r="4.4" stroke-width="0.95" stroke-dasharray="1.8 2" opacity="0.65"/>
      <path d="M12 5.2L17.4 12L12 18.2L6.8 12Z" fill="url(#siga-grad-fill)"/>
      <circle cx="12" cy="5.2" r="1.15" fill="currentColor" stroke="none"/>
      <circle cx="17.4" cy="12" r="1.15" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="18.2" r="1.15" fill="currentColor" stroke="none"/>
      <circle cx="6.8" cy="12" r="1.15" fill="currentColor" stroke="none"/>
    `,
    espacio: `
      <path d="M9.4 4.4A8.4 8.4 0 0 0 9.4 19.6" stroke-width="1.05" opacity="0.7"/>
      <path d="M11.6 19.4C12 14.4 13.8 9.6 17.6 5.6"/>
      <path d="M13.5 14.2C16.2 14.3 18.2 12.7 18.4 10.4C15.9 10.3 13.8 11.8 13.5 14.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M14.7 10.2C12.3 9.7 10.9 7.8 11.3 5.6C13.6 6 14.9 7.8 14.7 10.2Z" fill="url(#siga-grad-fill)"/>
    `,
    sigy: `
      <path d="M12 2.7C13.4 3.1 13.8 4.5 13.2 5.3C15.9 6.3 17.9 8.9 17.9 12.4V18.2C17.9 19 17 19.4 16.4 18.9L14.9 17.6L13.3 19C12.5 19.6 11.5 19.6 10.7 19L9.1 17.6L7.6 18.9C7 19.4 6.1 19 6.1 18.2V12.4C6.1 8.8 8.4 6.1 11.4 5.2C10.9 4.4 11.2 3.2 12 2.7Z" fill="url(#siga-grad-fill)"/>
      <circle cx="9.8" cy="11.7" r="1.05" fill="currentColor" stroke="none"/>
      <circle cx="14.2" cy="11.7" r="1.05" fill="currentColor" stroke="none"/>
      <ellipse cx="8.3" cy="13.4" rx="1.15" ry="0.65" fill="#d98a8c" stroke="none" opacity="0.75"/>
      <ellipse cx="15.7" cy="13.4" rx="1.15" ry="0.65" fill="#d98a8c" stroke="none" opacity="0.75"/>
      <path d="M11 13.6Q12 14.5 13 13.6" stroke-width="1.15"/>
    `,
    calma: `
      <path d="M20.4 4.5L3.6 11.2L10.3 13.6L17.6 7.2L12.3 14.5L18.2 17.2L20.4 4.5Z" fill="url(#siga-grad-fill)"/>
      <path d="M10.3 13.6V18.6L13.1 15.6"/>
      <path d="M3.6 17.8Q6.5 19.4 9.2 17.9" stroke-width="1" stroke-dasharray="1.6 2" opacity="0.75"/>
    `,
    admin: `
      <circle cx="8" cy="12" r="3.9" fill="url(#siga-grad-fill)"/>
      <circle cx="8" cy="12" r="1.6" stroke-width="0.95"/>
      <path d="M11.9 12H20.5"/>
      <path d="M16.6 12V15.3M19.5 12V16"/>
      <circle cx="8" cy="5.5" r="0.8" fill="currentColor" stroke="none"/>
    `,

    // ── Dashboard, estados y herramientas ───────────────────────────
    luna: `
      <path d="M18.8 14.8A7.3 7.3 0 0 1 9.2 5.2A7.3 7.3 0 1 0 18.8 14.8Z" fill="url(#siga-grad-fill)"/>
      <path d="M16.5 4.2V6.3" stroke-width="0.95" opacity="0.7"/>
      <path d="M16.5 6.4L17 7.8L18.4 8.3L17 8.8L16.5 10.2L16 8.8L14.6 8.3L16 7.8Z" fill="currentColor" stroke="none"/>
    `,
    trofeo: `
      <path d="M7.5 4.4H16.5V9.8C16.5 12.6 14.5 14.8 12 14.8C9.5 14.8 7.5 12.6 7.5 9.8V4.4Z" fill="url(#siga-grad-gold)"/>
      <path d="M7.5 6.4H5.3C4.6 6.4 4 7 4 7.7C4 9.5 5.4 11 7.5 11M16.5 6.4H18.7C19.4 6.4 20 7 20 7.7C20 9.5 18.6 11 16.5 11"/>
      <path d="M12 14.8V19.2M8.3 19.5H15.7"/>
      <path d="M12 7L12.6 8.6L14.2 9.2L12.6 9.8L12 11.4L11.4 9.8L9.8 9.2L11.4 8.6Z" fill="currentColor" stroke="none"/>
    `,
    destellos: `
      <path d="M10.4 3.4L12 8.4L17 10L12 11.6L10.4 16.6L8.8 11.6L3.8 10L8.8 8.4Z" fill="url(#siga-grad-fill)"/>
      <path d="M18 14L18.75 16.25L21 17L18.75 17.75L18 20L17.25 17.75L15 17L17.25 16.25Z" fill="currentColor" stroke="none"/>
    `,
    frase: `
      <path d="M19.5 4.4C15.4 4.9 11.5 8.4 9.5 13.4L8 18.5L13.1 17C18.1 15 20.5 10.5 19.5 4.4Z" fill="url(#siga-grad-fill)"/>
      <path d="M6 20L14.5 10.5"/>
    `,
    camara: `
      <rect x="3.5" y="7" width="17" height="12.5" rx="2.6" fill="url(#siga-grad-fill)"/>
      <path d="M8.5 7L10 4.8H14L15.5 7"/>
      <circle cx="12" cy="13.2" r="3.2"/>
      <circle cx="17.2" cy="9.8" r="0.75" fill="currentColor" stroke="none"/>
    `,
    ubicacion: `
      <path d="M12 20.5C12 20.5 18 15.1 18 10.2C18 6.9 15.3 4.2 12 4.2C8.7 4.2 6 6.9 6 10.2C6 15.1 12 20.5 12 20.5Z" fill="url(#siga-grad-fill)"/>
      <circle cx="12" cy="10.2" r="2.1"/>
    `,
    vinculo: `
      <path d="M10 14L14 10"/>
      <path d="M14.5 13.5L16.5 11.5A3.2 3.2 0 0 0 12 7L10 9"/>
      <path d="M9.5 10.5L7.5 12.5A3.2 3.2 0 0 0 12 17L14 15"/>
    `,
    dado: `
      <rect x="4.5" y="4.5" width="15" height="15" rx="3.2" fill="url(#siga-grad-fill)"/>
      <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="9" r="1" fill="currentColor" stroke="none"/>
      <circle cx="12" cy="12" r="1.15" fill="currentColor" stroke="none"/>
      <circle cx="9" cy="15" r="1" fill="currentColor" stroke="none"/>
      <circle cx="15" cy="15" r="1" fill="currentColor" stroke="none"/>
    `,
    nota: `
      <path d="M14.5 4.2L19.8 9.5L9.5 19.8H4.2V14.5L14.5 4.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M12.5 6.2L17.8 11.5"/>
    `,
    perfil: `
      <circle cx="12" cy="8.5" r="3.6" fill="url(#siga-grad-fill)"/>
      <path d="M5.5 19.2C6.4 15.8 9 14.2 12 14.2C15 14.2 17.6 15.8 18.5 19.2"/>
    `,
    mente: `
      <path d="M12 18.5C12 14.5 9.2 11.5 5.5 11.5C5.5 15.2 8.2 18.5 12 18.5Z" fill="url(#siga-grad-fill)"/>
      <path d="M12 18.5C12 14.5 14.8 11.5 18.5 11.5C18.5 15.2 15.8 18.5 12 18.5Z" fill="url(#siga-grad-fill)"/>
      <path d="M12 18.5C9.5 15 9.5 10 12 6.2C14.5 10 14.5 15 12 18.5Z" fill="url(#siga-grad-fill)"/>
      <circle cx="12" cy="4.2" r="0.85" fill="currentColor" stroke="none"/>
    `,
    lista: `
      <rect x="5" y="4" width="14" height="16" rx="2.5" fill="url(#siga-grad-fill)"/>
      <path d="M9 8.5H15.5M9 12H15.5M9 15.5H13"/>
      <circle cx="7.2" cy="8.5" r="0.75" fill="currentColor" stroke="none"/>
      <circle cx="7.2" cy="12" r="0.75" fill="currentColor" stroke="none"/>
      <circle cx="7.2" cy="15.5" r="0.75" fill="currentColor" stroke="none"/>
    `,
    dialogo: `
      <path d="M5 6.5H19A2.5 2.5 0 0 1 21.5 9V15A2.5 2.5 0 0 1 19 17.5H9.5L5.5 20.5V17.5H5A2.5 2.5 0 0 1 2.5 15V9A2.5 2.5 0 0 1 5 6.5Z" fill="url(#siga-grad-fill)"/>
      <path d="M8.5 11.5H15.5M8.5 14H12.5" stroke-width="1.1"/>
    `,
    juego: `
      <rect x="3.5" y="7.5" width="17" height="10" rx="4.5" fill="url(#siga-grad-fill)"/>
      <path d="M8 10.8V14.2M6.3 12.5H9.7"/>
      <circle cx="15.2" cy="11.4" r="0.85" fill="currentColor" stroke="none"/>
      <circle cx="17.2" cy="13.4" r="0.85" fill="currentColor" stroke="none"/>
    `,
    libro: `
      <path d="M12 6.2C9.8 4.8 6.8 4.5 4 5.4V18.6C6.8 17.7 9.8 18 12 19.4C14.2 18 17.2 17.7 20 18.6V5.4C17.2 4.5 14.2 4.8 12 6.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M12 6.2V19.4"/>
    `,
    espera: `
      <circle cx="12" cy="12" r="8.2" fill="url(#siga-grad-fill)"/>
      <path d="M12 7.5V12L15 13.8"/>
    `,
    check: `
      <circle cx="12" cy="12" r="8.2" fill="url(#siga-grad-fill)"/>
      <path d="M8.6 12.2L10.9 14.5L15.6 9.8"/>
    `,
    escudo: `
      <path d="M12 3.2L19 6.3V11.8C19 16.4 16 20 12 21.4C8 20 5 16.4 5 11.8V6.3L12 3.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M12 8.5V12.5"/>
      <circle cx="12" cy="15.2" r="0.85" fill="currentColor" stroke="none"/>
    `,
    fuego: `
      <path d="M12.5 3.5C13.8 6.4 17.5 8.5 17.5 13.2A5.5 5.5 0 0 1 6.5 13.2C6.5 10.6 8 8.8 9.2 7.6C9.1 9.2 10.1 10.2 11 10.2C10.5 7.6 11.4 5.2 12.5 3.5Z" fill="url(#siga-grad-fill)"/>
    `,
    alerta: `
      <path d="M12 4.2L20.2 18.6H3.8L12 4.2Z" fill="url(#siga-grad-fill)"/>
      <path d="M12 10V13.8"/>
      <circle cx="12" cy="16.2" r="0.85" fill="currentColor" stroke="none"/>
    `
  };

  function sigaIcon(nombre, extraClass = '') {
    inyectarDefsSiga();
    const inner = ICONOS_SIGA[nombre] || ICONOS_SIGA.destellos;
    const cls = ['siga-icon', extraClass].filter(Boolean).join(' ');
    return `<svg class="${cls}" ${SVG_ATTRS}>${inner}</svg>`;
  }

  window.sigaIcon = sigaIcon;
  window.ICONOS_SIGA = ICONOS_SIGA;

  // Mapa completo de todos los emojis usados en SIGA → icono SVG artesanal
  const MAPA_EMOJIS = {
    '✦': 'dashboard',
    '✧': 'dashboard',
    '🌸': 'recuerdos',
    '📅': 'citas',
    '🎵': 'playlist',
    '🎶': 'playlist',
    '💜': 'razones',
    '🤍': 'promesas',
    '❤️': 'razones',
    '❤': 'razones',
    '💖': 'razones',
    '💘': 'razones',
    '💕': 'razones',
    '✉️': 'carta',
    '✉': 'carta',
    '💌': 'carta',
    '📨': 'carta',
    '🕐': 'tiempo',
    '🕒': 'tiempo',
    '⏰': 'tiempo',
    '⏳': 'espera',
    '🎯': 'eventos',
    '🎁': 'cajita',
    '📊': 'analisis',
    '📈': 'analisis',
    '🌿': 'espacio',
    '🌱': 'espacio',
    '👻': 'sigy',
    '✈️': 'calma',
    '✈': 'calma',
    '🛡️': 'escudo',
    '🛡': 'escudo',
    '🔑': 'admin',
    '🌙': 'luna',
    '🏆': 'trofeo',
    '✨': 'destellos',
    '⭐': 'destellos',
    '🌟': 'destellos',
    '📸': 'camara',
    '📍': 'ubicacion',
    '🔗': 'vinculo',
    '🎲': 'dado',
    '📝': 'nota',
    '✍️': 'nota',
    '✍': 'nota',
    '👤': 'perfil',
    '🧠': 'mente',
    '📋': 'lista',
    '💬': 'dialogo',
    '🧭': 'dashboard',
    '🎮': 'juego',
    '📖': 'libro',
    '✅': 'check',
    '🔥': 'fuego',
    '⚠️': 'alerta',
    '⚠': 'alerta'
  };

  // Ordenar claves de mayor a menor longitud para evitar conflictos con variation selectors (\uFE0F)
  const EMOJIS_ORDENADOS = Object.keys(MAPA_EMOJIS).sort((a, b) => b.length - a.length);
  const REGEX_EMOJIS = new RegExp(
    '(' + EMOJIS_ORDENADOS.map(e => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')',
    'g'
  );

  // Tags y clases que NO deben tocarse (inputs, scripts, partículas animadas de SIGy)
  const TAGS_IGNORADOS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'CODE', 'SVG']);

  function debeIgnorarNodo(node) {
    const parent = node.parentElement;
    if (!parent) return true;
    if (TAGS_IGNORADOS.has(parent.tagName)) return true;
    if (parent.closest('.sigy-corazon, .sigy-heart-pop, .mision-confetti, [data-no-siga-icon]')) return true;
    return false;
  }

  function resolverIconoContextual(emoji, parentEl) {
    const textoContexto = (parentEl?.textContent || '').trim();
    if (textoContexto.includes('SIGy') && (emoji === '✨' || emoji === '👻')) {
      return 'sigy';
    }
    if (textoContexto.includes('Panel admin') && emoji === '📊') {
      return 'admin';
    }
    return MAPA_EMOJIS[emoji] || 'destellos';
  }

  function reemplazarEmojisEnArbol(raiz = document.body) {
    if (!raiz) return;
    inyectarDefsSiga();

    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
    const nodosTexto = [];
    let actual;
    while ((actual = walker.nextNode())) {
      if (!debeIgnorarNodo(actual) && REGEX_EMOJIS.test(actual.nodeValue)) {
        nodosTexto.push(actual);
      }
      REGEX_EMOJIS.lastIndex = 0;
    }

    nodosTexto.forEach(node => {
      const texto = node.nodeValue;
      const parent = node.parentElement;
      if (!parent || !texto) return;

      const soloEmoji = EMOJIS_ORDENADOS.includes(texto.trim()) && parent.children.length === 0;
      const esGrande = soloEmoji && Boolean(
        parent.closest('.stat-icon, .dashboard-match-icon, .misiones-dashboard-icon, .frase-dia-icon, .empty-state-icon, .modo-avion-icon, .sigy-intro-card-icon, .eventos-hero-icon, .cajita-intro-icon, .espacio-intro-icon, .calma-intro-icon, .admin-hero-icon, .tiempo-login-icon')
      );

      const partes = texto.split(REGEX_EMOJIS);
      const frag = document.createDocumentFragment();

      partes.forEach((trozo, i) => {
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
    reemplazarEmojisEnArbol(document.body);
    const obs = new MutationObserver(() => programarReemplazo());
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.aplicarIconosSiga = () => reemplazarEmojisEnArbol(document.body);
})();
