/* ============================================================
   SIGA — eventos.js
   Módulo: Misiones de conexión + puntos + niveles (Soporte UUID)
   ============================================================ */

'use strict';

const eventosState = {
  editandoId: null,
  cargando: false,
  guardando: false
};

let eventosCache = [];
let eventosBuscarTimer = null;

function eventoVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function escHtmlEvento(str) {
  if (typeof esc === 'function') return esc(str);
  if (str === undefined || str === null) return '';
  const mapa = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };
  return String(str).replace(/[&<>"']/g, (m) => mapa[m]);
}

function escAttr(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
    .replace(/`/g, '&#96;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function normalizarNivel(nivel) {
  const raw = String(nivel || 'facil')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (raw === 'suave' || raw === 'facil') return 'facil';
  if (raw === 'medio' || raw === 'media') return 'medio';
  if (raw === 'profundo' || raw === 'dificil') return 'dificil';
  if (raw === 'hardcore' || raw === 'legendaria' || raw === 'legendario') return 'hardcore';
  return 'facil';
}

function eventoIcono(tipo, size = '') {
  const t = String(tipo || '').trim().toLowerCase();
  const iconosImg = {
    pregunta: 'razones.jpg',
    actividad: 'sigy.jpg',
    reto: 'misiones.jpg',
    cita: 'planes.jpg',
    juego: 'cajita.jpg',
    detalle: 'carta.jpg',
    intimidad: 'promesas.jpg',
    guia: 'analisis.jpg'
  };
  const emojisFallback = {
    pregunta: '💬',
    actividad: '✨',
    reto: '🎯',
    cita: '📅',
    juego: '🎲',
    detalle: '💌',
    intimidad: '🔥',
    guia: '📖'
  };

  const archivo = iconosImg[t] || 'misiones.jpg';
  const emoji = emojisFallback[t] || '🌟';
  const wrapClass = size ? `siga-icon-wrap siga-icon-wrap-${size}` : 'siga-icon-wrap';
  const imgClass = size ? `siga-chibi-img siga-icon-${size}` : 'siga-chibi-img';

  return `<span class="${wrapClass}"><img src="img/icons/${archivo}" alt="${escAttr(eventoTipoLabel(t))}" class="${imgClass}" onerror="this.parentElement.textContent='${emoji}'"/></span>`;
}

function eventoTipoLabel(tipo) {
  return {
    pregunta: 'Pregunta',
    actividad: 'Actividad',
    reto: 'Reto',
    cita: 'Cita',
    juego: 'Juego',
    detalle: 'Detalle',
    intimidad: 'Intimidad',
    guia: 'Guía'
  }[String(tipo || '').trim().toLowerCase()] || 'Misión';
}

function eventoNivelLabel(nivel) {
  const n = normalizarNivel(nivel);
  return {
    facil: 'Fácil',
    medio: 'Media',
    dificil: 'Difícil',
    hardcore: 'Legendaria'
  }[n] || 'Fácil';
}

function eventoNivelClass(nivel) {
  return 'nivel-' + normalizarNivel(nivel);
}

function puntosPorNivel(nivel) {
  const n = normalizarNivel(nivel);
  return { facil: 10, medio: 25, dificil: 50, hardcore: 100 }[n] || 10;
}

function recompensaTexto(nivel) {
  const frases = {
    facil: [
      'Mini chispa desbloqueada ✨',
      'Un detalle más para la historia 💫',
      'Pequeño momento, gran suma 🌙'
    ],
    medio: [
      'Conexión fortalecida 💜',
      'Misión bonita completada 🏆',
      'Subió la ternura del equipo ✨'
    ],
    dificil: [
      'Nivel de confianza aumentado 🔥',
      'Conversación valiente desbloqueada 🌌',
      'Esto ya suma historia 📖'
    ],
    hardcore: [
      'Misión legendaria completada 👑',
      'Modo épico de conexión desbloqueado 🌠',
      'Esto merece guardarse en la memoria del sistema 🏆'
    ]
  };
  const n = normalizarNivel(nivel);
  const lista = frases[n] || frases.facil;
  return lista[Math.floor(Math.random() * lista.length)];
}

function parsearPasosEvento(item) {
  let pasos = Array.isArray(item?.items) ? item.items : [];
  if (!pasos.length && item?.preguntas) {
    try {
      const parsed = typeof item.preguntas === 'string' ? JSON.parse(item.preguntas) : item.preguntas;
      if (Array.isArray(parsed)) {
        pasos = parsed.map((p, idx) => ({
          orden: p.orden || idx + 1,
          bloque: p.bloque || null,
          contenido: p.contenido || p.texto || ''
        }));
      }
    } catch {}
  }
  return pasos;
}

function eventoTextoCompleto(item) {
  let texto = `${item.titulo}\n\n${item.descripcion || ''}`;

  if (item.instrucciones) {
    texto += `\n\nCómo hacerlo:\n${item.instrucciones}`;
  }

  const pasos = parsearPasosEvento(item);
  if (pasos.length) {
    texto += '\n\nPreguntas / pasos:';
    pasos.forEach((paso, index) => {
      const bloque = paso.bloque ? `[${paso.bloque}] ` : '';
      texto += `\n${index + 1}. ${bloque}${paso.contenido || paso.texto || ''}`;
    });
  }

  if (item.duracion) texto += `\n\nDuración sugerida: ${item.duracion}`;
  if (item.fuente) texto += `\nIdea base: ${item.fuente}`;

  return texto;
}

function itemsDesdeTextarea() {
  const texto = eventoVal('evento-items');
  if (!texto) return [];

  return texto
    .split('\n')
    .map(linea => linea.trim())
    .filter(Boolean)
    .map((linea, index) => {
      let bloque = null;
      let contenido = linea;

      const match = linea.match(/^\[(.+?)\]\s*(.+)$/);
      if (match) {
        bloque = match[1].trim();
        contenido = match[2].trim();
      }

      return {
        orden: index + 1,
        bloque,
        tipo_item: 'pregunta',
        contenido
      };
    });
}

function itemsATextarea(items) {
  if (!Array.isArray(items) || !items.length) return '';
  return items.map(item => {
    const bloque = item.bloque ? `[${item.bloque}] ` : '';
    return `${bloque}${item.contenido || item.texto || ''}`;
  }).join('\n');
}

function esAdminEventos() {
  try {
    if (typeof state !== 'undefined' && state.currentUser && state.currentUser.rol === 'admin') {
      return true;
    }
    const userSession = JSON.parse(sessionStorage.getItem('siga_user') || 'null');
    return !!(userSession && userSession.rol === 'admin');
  } catch (e) {
    console.warn('No se pudo validar el rol de administración:', e);
    return false;
  }
}

function asegurarModalEvento() {
  if (document.getElementById('modal-evento')) return;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-evento';
  modal.innerHTML = `
    <div class="modal modal-evento-editar">
      <h2 class="modal-title" id="modal-evento-title">Nueva misión</h2>

      <div class="modal-form">
        <label>Título</label>
        <input type="text" id="evento-titulo" maxlength="200" placeholder="Ej: Café con pregunta sorpresa"/>

        <label>Tipo</label>
        <select id="evento-tipo">
          <option value="pregunta">Pregunta</option>
          <option value="actividad">Actividad</option>
          <option value="reto">Reto</option>
          <option value="cita">Cita</option>
          <option value="juego">Juego</option>
          <option value="detalle">Detalle</option>
          <option value="intimidad">Intimidad</option>
          <option value="guia">Guía con pasos</option>
        </select>

        <label>Categoría</label>
        <input type="text" id="evento-categoria" maxlength="100" placeholder="Ej: conversación, presencial, conexión, calma..."/>

        <label>Nivel</label>
        <select id="evento-nivel">
          <option value="facil">Fácil · 10 pts</option>
          <option value="medio">Media · 25 pts</option>
          <option value="dificil">Difícil · 50 pts</option>
          <option value="hardcore">Legendaria · 100 pts</option>
        </select>

        <label>Duración estimada</label>
        <input type="text" id="evento-duracion" maxlength="80" placeholder="Ej: 15 min, 45 min, 1 hora..."/>

        <label>Descripción corta</label>
        <textarea id="evento-descripcion" maxlength="3000" placeholder="Describe la misión o el sentido de la guía..."></textarea>

        <label>Cómo hacerla</label>
        <textarea id="evento-instrucciones" maxlength="3000" placeholder="Ej: Respondan por turnos, sin presionar, pueden parar cuando quieran..."></textarea>

        <label>Preguntas o pasos extra</label>
        <textarea id="evento-items" maxlength="6000" placeholder="Una pregunta o paso por línea. Puedes usar [Etapa 1] Pregunta..."></textarea>

        <label>Fuente / idea base opcional</label>
        <input type="text" id="evento-fuente" maxlength="200" placeholder="Ej: 36 preguntas, idea propia, terapia breve..."/>
      </div>

      <div class="modal-actions">
        <button type="button" class="btn-cancel" onclick="cerrarModalEvento()">Cancelar</button>
        <button type="button" class="btn-save" id="btn-guardar-evento" onclick="guardarEvento()">Guardar misión</button>
      </div>
    </div>
  `;

  modal.addEventListener('click', function(e) {
    if (e.target === modal) cerrarModalEvento();
  });

  document.body.appendChild(modal);
}

function asegurarModalDetalleEvento() {
  if (document.getElementById('modal-evento-detalle')) return;

  const modal = document.createElement('div');
  modal.className = 'modal-overlay';
  modal.id = 'modal-evento-detalle';
  modal.innerHTML = `
    <div class="modal modal-evento-detalle-card">
      <div id="evento-detalle-contenido"></div>
      <div class="modal-actions">
        <button type="button" class="btn-cancel" onclick="cerrarDetalleEvento()">Cerrar</button>
      </div>
    </div>
  `;

  modal.addEventListener('click', function(e) {
    if (e.target === modal) cerrarDetalleEvento();
  });

  document.body.appendChild(modal);
}

function cerrarModalEvento() {
  const modal = document.getElementById('modal-evento');
  if (modal) modal.classList.remove('open');
  eventosState.editandoId = null;
}

function cerrarDetalleEvento() {
  const modal = document.getElementById('modal-evento-detalle');
  if (modal) modal.classList.remove('open');
}

document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape') {
    const m1 = document.getElementById('modal-evento');
    const m2 = document.getElementById('modal-evento-detalle');
    if (m1 && m1.classList.contains('open')) cerrarModalEvento();
    if (m2 && m2.classList.contains('open')) cerrarDetalleEvento();
  }
});

async function abrirModalEvento(item) {
  asegurarModalEvento();

  let completo = item || null;
  if (item?.id) {
    try {
      completo = await obtenerEventoCompleto(item.id);
    } catch {
      completo = item;
    }
  }

  eventosState.editandoId = completo?.id ? String(completo.id) : null;

  document.getElementById('modal-evento-title').textContent = completo ? 'Editar misión' : 'Nueva misión';
  document.getElementById('evento-titulo').value = completo?.titulo || '';
  document.getElementById('evento-tipo').value = completo?.tipo || 'pregunta';
  document.getElementById('evento-categoria').value = completo?.categoria || '';
  document.getElementById('evento-nivel').value = normalizarNivel(completo?.nivel);
  document.getElementById('evento-duracion').value = completo?.duracion || '';
  document.getElementById('evento-descripcion').value = completo?.descripcion || '';
  document.getElementById('evento-instrucciones').value = completo?.instrucciones || '';
  document.getElementById('evento-fuente').value = completo?.fuente || '';
  document.getElementById('evento-items').value = itemsATextarea(parsearPasosEvento(completo));

  document.getElementById('modal-evento').classList.add('open');

  setTimeout(() => {
    const input = document.getElementById('evento-titulo');
    if (input) input.focus();
  }, 80);
}

async function guardarEvento() {
  if (eventosState.guardando) return;

  const items = itemsDesdeTextarea();
  const body = {
    titulo: eventoVal('evento-titulo'),
    tipo: eventoVal('evento-tipo') || 'pregunta',
    categoria: eventoVal('evento-categoria'),
    nivel: normalizarNivel(eventoVal('evento-nivel')),
    duracion: eventoVal('evento-duracion'),
    descripcion: eventoVal('evento-descripcion'),
    modo: items.length ? 'guia' : 'simple',
    instrucciones: eventoVal('evento-instrucciones'),
    fuente: eventoVal('evento-fuente'),
    creado_por: (typeof state !== 'undefined' && state.currentUser && state.currentUser.id) ? String(state.currentUser.id) : null,
    items
  };

  if (!body.titulo || body.titulo.length < 2) {
    return toast('El título es obligatorio (mínimo 2 caracteres).');
  }
  if (!body.descripcion || body.descripcion.length < 3) {
    return toast('La descripción es obligatoria.');
  }

  const btn = document.getElementById('btn-guardar-evento');
  eventosState.guardando = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Guardando...';
  }

  try {
    const editId = eventosState.editandoId;
    const method = editId ? 'PUT' : 'POST';
    const url = '/api/eventos' + (editId ? '/' + encodeURIComponent(editId) : '');
    const data = await api(method, url, body);

    if (data && data.error) {
      toast(data.error);
      return;
    }

    cerrarModalEvento();
    toast(editId ? '✓ Misión actualizada' : '✓ Misión guardada');
    await loadEventos();
    await cargarProgresoMisiones();
  } catch (err) {
    console.error(err);
    toast('Error al guardar la misión.');
  } finally {
    eventosState.guardando = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Guardar misión';
    }
  }
}

function filtrarEventosDebounced() {
  clearTimeout(eventosBuscarTimer);
  eventosBuscarTimer = setTimeout(() => {
    loadEventos();
  }, 280);
}

async function loadEventos() {
  const container = document.getElementById('list-eventos');
  if (!container) return;

  container.innerHTML = '<div style="color:var(--text-muted);padding:20px;">Cargando misiones...</div>';

  const q = encodeURIComponent(eventoVal('evento-buscar'));
  const tipo = encodeURIComponent(eventoVal('evento-filtro-tipo'));
  const nivel = encodeURIComponent(eventoVal('evento-filtro-nivel'));

  try {
    const items = await api('GET', `/api/eventos?q=${q}&tipo=${tipo}&nivel=${nivel}`);

    if (!Array.isArray(items) || !items.length) {
      eventosCache = [];
      container.innerHTML = typeof emptyState === 'function'
        ? emptyState('🎯', 'Aún no hay misiones con esos filtros.')
        : '<div class="empty-state"><div class="empty-state-text">Aún no hay misiones con esos filtros.</div></div>';
      await cargarProgresoMisiones();
      await cargarMisionesAsignadasBox();
      return;
    }

    eventosCache = items;
    container.innerHTML = items.map(item => renderEventoCard(item)).join('');
    await cargarProgresoMisiones();
    await cargarMisionesAsignadasBox();
  } catch (err) {
    console.error(err);
    container.innerHTML = '<div style="color:var(--danger);padding:20px;">Error al cargar misiones.</div>';
  }
}

function renderEventoCard(item) {
  const pts = puntosPorNivel(item.nivel);
  const completada = Number(item.completada_total || 0);
  const safeId = escAttr(item.id);
  const soyAdmin = esAdminEventos();

  return `
    <div class="item-card evento-card ${eventoNivelClass(item.nivel)}">
      <div class="evento-card-top">
        <div class="evento-icon">${eventoIcono(item.tipo)}</div>
        <div style="flex:1;min-width:0;">
          <div class="item-title">${escHtmlEvento(item.titulo)}</div>
          <div class="item-meta">
            ${escHtmlEvento(eventoTipoLabel(item.tipo))}
            ${item.categoria ? ' · ' + escHtmlEvento(item.categoria) : ''}
            ${item.duracion ? ' · ⏱ ' + escHtmlEvento(item.duracion) : ''}
            ${item.total_items ? ' · ' + Number(item.total_items) + ' pasos' : ''}
            ${completada ? ' · 🏁 ' + completada + ' vez/veces' : ''}
          </div>
          ${Number(item.asignada_sternberg || 0) ? '<span class="badge badge-asignada">✨ Asignada por SIGy</span>' : ''}
        </div>
        <span class="badge badge-pending mission-badge ${eventoNivelClass(item.nivel)}">${eventoNivelLabel(item.nivel)} · +${pts}</span>
      </div>

      <p class="item-desc evento-desc">${escHtmlEvento(item.descripcion || '')}</p>

      <div class="item-actions">
        <button type="button" class="btn btn-sm" onclick="abrirDetalleEvento('${safeId}')">Abrir</button>
        <button type="button" class="btn btn-sm btn-mision-done" onclick="completarMision('${safeId}')">Cumplida 📸 +${pts}</button>
        <button type="button" class="btn btn-sm" onclick="crearPlanDesdeEvento('${safeId}')">Usar en plan</button>
        <button type="button" class="btn btn-sm" onclick="copiarEvento('${safeId}')">Copiar</button>
        ${soyAdmin ? `
          <button type="button" class="btn btn-sm btn-edit" onclick="editarEventoDesdeCache('${safeId}')">Editar</button>
          <button type="button" class="btn btn-sm btn-delete" onclick="eliminarEvento('${safeId}')">Desactivar</button>
        ` : ''}
      </div>
    </div>
  `;
}

function obtenerEventoCache(id) {
  return eventosCache.find(e => String(e.id) === String(id));
}

async function obtenerEventoCompleto(id) {
  const data = await api('GET', '/api/eventos/' + encodeURIComponent(id));
  if (!data || data.error) throw new Error(data?.error || 'No se encontró la misión');
  return data;
}

async function abrirDetalleEvento(id) {
  asegurarModalDetalleEvento();

  const box = document.getElementById('evento-detalle-contenido');
  if (!box) return;

  box.innerHTML = '<div style="color:var(--text-muted);padding:18px;">Cargando misión...</div>';
  document.getElementById('modal-evento-detalle').classList.add('open');

  try {
    const item = await obtenerEventoCompleto(id);
    box.innerHTML = renderDetalleEvento(item);
  } catch (err) {
    console.error(err);
    const cached = obtenerEventoCache(id);
    if (cached) {
      box.innerHTML = renderDetalleEvento(cached);
    } else {
      box.innerHTML = '<div style="color:var(--danger);padding:18px;">No se pudo cargar la misión.</div>';
    }
  }
}

function agruparItems(items) {
  const grupos = {};
  (items || []).forEach(item => {
    const key = item.bloque || 'Guía';
    if (!grupos[key]) grupos[key] = [];
    grupos[key].push(item);
  });
  return grupos;
}

function renderDetalleEvento(item) {
  const listaItems = parsearPasosEvento(item);
  const grupos = agruparItems(listaItems);
  const nombres = Object.keys(grupos);
  const pts = puntosPorNivel(item.nivel);
  const safeId = escAttr(item.id);
  const soyAdmin = esAdminEventos();

  const bloquesHtml = nombres.map(nombre => `
    <div class="evento-detalle-bloque evento-bloque">
      <h3 class="evento-bloque-title">${escHtmlEvento(nombre)}</h3>
      <div class="evento-pasos-lista evento-pasos-list">
        ${grupos[nombre].map((paso, index) => `
          <div class="evento-paso">
            <div class="evento-paso-num">${index + 1}</div>
            <div class="evento-paso-text">${escHtmlEvento(paso.contenido || paso.texto || '')}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');

  return `
    <div class="evento-detalle-header">
      <div class="evento-icon grande">${eventoIcono(item.tipo, 'lg')}</div>
      <div>
        <div class="evento-detalle-label">${escHtmlEvento(eventoTipoLabel(item.tipo))} · ${eventoNivelLabel(item.nivel)} · +${pts} pts</div>
        <h2>${escHtmlEvento(item.titulo)}</h2>
        <div class="item-meta">
          ${item.categoria ? escHtmlEvento(item.categoria) : 'sin categoría'}
          ${item.duracion ? ' · ⏱ ' + escHtmlEvento(item.duracion) : ''}
          ${item.fuente ? ' · ' + escHtmlEvento(item.fuente) : ''}
        </div>
      </div>
    </div>

    <p class="evento-detalle-desc">${escHtmlEvento(item.descripcion || '')}</p>

    ${item.instrucciones ? `
      <div class="evento-instrucciones">
        <strong>Cómo hacerla:</strong><br>
        ${escHtmlEvento(item.instrucciones)}
      </div>
    ` : ''}

    ${bloquesHtml || `
      <div class="evento-instrucciones">
        Esta misión no tiene pasos extra. Pueden hacerla como actividad simple.
      </div>
    `}

    <div class="item-actions evento-detalle-actions">
      <button type="button" class="btn btn-sm btn-mision-done" onclick="completarMision('${safeId}')">Marcar cumplida 📸 +${pts}</button>
      <button type="button" class="btn btn-sm" onclick="crearPlanDesdeEvento('${safeId}')">Usar en plan</button>
      <button type="button" class="btn btn-sm" onclick="copiarEventoCompleto('${safeId}')">Copiar guía completa</button>
      ${soyAdmin ? `
        <button type="button" class="btn btn-sm btn-edit" onclick="editarEventoDesdeDetalle('${safeId}')">Editar</button>
      ` : ''}
    </div>
  `;
}

async function editarEventoDesdeCache(id) {
  try {
    const item = await obtenerEventoCompleto(id);
    abrirModalEvento(item);
  } catch {
    const cached = obtenerEventoCache(id);
    if (cached) abrirModalEvento(cached);
    else toast('No se pudo abrir la misión.');
  }
}

async function editarEventoDesdeDetalle(id) {
  try {
    const item = await obtenerEventoCompleto(id);
    cerrarDetalleEvento();
    abrirModalEvento(item);
  } catch {
    const cached = obtenerEventoCache(id);
    if (cached) {
      cerrarDetalleEvento();
      abrirModalEvento(cached);
    } else {
      toast('No se pudo editar la misión.');
    }
  }
}

async function copiarEvento(id) {
  try {
    let item;
    try { item = await obtenerEventoCompleto(id); } catch { item = obtenerEventoCache(id); }
    if (!item) throw new Error('No encontrada');
    await navigator.clipboard.writeText(eventoTextoCompleto(item));
    toast('Misión copiada ♡');
  } catch {
    toast('No se pudo copiar la misión.');
  }
}

async function copiarEventoCompleto(id) {
  try {
    let item;
    try { item = await obtenerEventoCompleto(id); } catch { item = obtenerEventoCache(id); }
    if (!item) throw new Error('No encontrada');
    await navigator.clipboard.writeText(eventoTextoCompleto(item));
    toast('Guía completa copiada ♡');
  } catch {
    toast('No se pudo copiar la guía.');
  }
}

async function crearPlanDesdeEvento(id) {
  let item;

  try {
    item = await obtenerEventoCompleto(id);
  } catch {
    item = obtenerEventoCache(id);
  }

  if (!item) {
    return toast('No se encontró la misión.');
  }

  if (typeof openModal !== 'function') {
    toast('No se pudo abrir el formulario de planes.');
    return;
  }

  cerrarDetalleEvento();
  openModal('citas');

  setTimeout(() => {
    const titulo = document.getElementById('f-titulo');
    const descripcion = document.getElementById('f-descripcion');

    if (titulo) titulo.value = item.titulo || '';
    if (descripcion) descripcion.value = eventoTextoCompleto(item);
  }, 80);
}

// ── EVIDENCIA FOTOGRÁFICA AL CUMPLIR UNA MISIÓN ─────────────────
const evidenciaState = { dataUrl: null, item: null };

const EVIDENCIA_MAX_MB = 15;
const EVIDENCIA_LADO_MAX = 1280;

function comprimirImagen(file) {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('El archivo no es una imagen válida.'));
      img.onload = () => {
        const escala = Math.min(1, EVIDENCIA_LADO_MAX / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        let calidad = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', calidad);
        while (dataUrl.length > 1.8 * 1024 * 1024 && calidad > 0.4) {
          calidad -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', calidad);
        }
        resolve(dataUrl);
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(file);
  });
}

async function previsualizarEvidencia(input) {
  const errEl = document.getElementById('evidencia-error');
  const preview = document.getElementById('evidencia-preview');
  const placeholder = document.getElementById('evidencia-placeholder');
  errEl.textContent = '';
  evidenciaState.dataUrl = null;

  const file = input.files && input.files[0];
  if (!file) return;

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    errEl.textContent = 'Solo se aceptan imágenes JPG, PNG o WEBP.';
    input.value = '';
    return;
  }
  if (file.size > EVIDENCIA_MAX_MB * 1024 * 1024) {
    errEl.textContent = `La imagen supera ${EVIDENCIA_MAX_MB} MB.`;
    input.value = '';
    return;
  }

  try {
    placeholder.textContent = 'Procesando foto...';
    evidenciaState.dataUrl = await comprimirImagen(file);
    preview.src = evidenciaState.dataUrl;
    preview.style.display = 'block';
    placeholder.style.display = 'none';
  } catch (err) {
    errEl.textContent = err.message;
    placeholder.innerHTML = 'Toca para tomar o elegir una foto<br><small>JPG, PNG o WEBP · máx. 15 MB</small>';
  }
}

function abrirModalEvidencia(item, puntos) {
  evidenciaState.dataUrl = null;
  evidenciaState.item = item;
  document.getElementById('evidencia-evento-id').value = item.id;
  document.getElementById('evidencia-mision-titulo').textContent = `${item.titulo} · +${puntos} pts al subir la foto`;
  document.getElementById('evidencia-archivo').value = '';
  document.getElementById('evidencia-comentario').value = '';
  document.getElementById('evidencia-error').textContent = '';
  document.getElementById('evidencia-preview').style.display = 'none';
  const ph = document.getElementById('evidencia-placeholder');
  ph.style.display = 'block';
  ph.innerHTML = 'Toca para tomar o elegir una foto<br><small>JPG, PNG o WEBP · máx. 15 MB</small>';
  document.getElementById('modal-evidencia').classList.add('open');
}

async function completarMision(id) {
  let item = obtenerEventoCache(id);
  if (!item) {
    try { item = await obtenerEventoCompleto(id); } catch {}
  }
  if (!item) return toast('No se encontró la misión.');

  try {
    const check = await api('GET', `/api/eventos/${encodeURIComponent(id)}/puede-completar`);
    if (!check || check.ok === false) {
      toast((check && check.error) || 'No se pudo verificar la misión.');
      return;
    }
    if (!check.puede) {
      toast(check.mensaje || 'Esta misión ya fue completada hoy.');
      return;
    }
    cerrarDetalleEvento();
    abrirModalEvidencia(item, check.puntos || puntosPorNivel(item.nivel));
  } catch (err) {
    console.error(err);
    toast('No se pudo verificar la misión.');
  }
}

async function enviarEvidenciaMision() {
  const id = document.getElementById('evidencia-evento-id').value;
  const comentario = document.getElementById('evidencia-comentario').value.trim();
  const errEl = document.getElementById('evidencia-error');
  const btn = document.getElementById('evidencia-btn');
  errEl.textContent = '';

  if (!evidenciaState.dataUrl) {
    errEl.textContent = 'Primero sube una fotografía como evidencia de la misión.';
    return;
  }
  if (comentario.length > 1000) {
    errEl.textContent = 'El comentario no puede superar 1000 caracteres.';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Subiendo foto...';
  try {
    const data = await api('POST', `/api/eventos/${encodeURIComponent(id)}/completar`, {
      comentario,
      imagen: evidenciaState.dataUrl
    });

    if (!data || data.error) {
      errEl.textContent = (data && data.error) || 'No se pudo completar la misión.';
      return;
    }

    closeModal('modal-evidencia');

    if (data.repetida) {
      toast('Esta misión ya fue completada hoy por este usuario. Mañana vuelve a sumar ♡');
    } else {
      lanzarConfettiMision();
      const nivel = evidenciaState.item?.nivel || 'facil';
      toast(`${recompensaTexto(nivel)} +${data.completada?.puntos || puntosPorNivel(nivel)} pts · foto guardada en Recuerdos 📸`);
    }

    if (typeof sincronizarProgresoRapido === 'function') {
      await sincronizarProgresoRapido();
    } else if (typeof cargarProgresoGlobal === 'function') {
      await cargarProgresoGlobal();
    }
    await loadEventos();
  } catch (err) {
    console.error(err);
    errEl.textContent = 'Error de conexión al subir la foto.';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Subir foto y marcar cumplida';
  }
}

window.previsualizarEvidencia = previsualizarEvidencia;
window.enviarEvidenciaMision = enviarEvidenciaMision;

// ── MISIONES ASIGNADAS POR EL ANÁLISIS DE STERNBERG ─────────────
async function cargarMisionesAsignadasBox() {
  const box = document.getElementById('misiones-asignadas-box');
  if (!box) return;

  try {
    const data = await api('GET', '/api/analisis/misiones-asignadas');
    const pendientes = ((data && data.misiones) || []).filter(m => m.estado === 'asignada');

    if (!pendientes.length) {
      box.style.display = 'none';
      box.innerHTML = '';
      return;
    }

    box.style.display = 'block';
    box.innerHTML = `
      <div class="misiones-asignadas-header">
        <div>
          <h3>✨ Asignadas para ustedes por SIGy</h3>
          <p>Basadas en la comparación de sus Tests de Sternberg.</p>
        </div>
        <button type="button" class="btn btn-sm" onclick="navigateTo('analisis'); setTimeout(() => { if (typeof switchAnalisisTab === 'function') switchAnalisisTab('nuestros'); }, 150);">Ver análisis</button>
      </div>
      <div class="misiones-asignadas-lista">
        ${pendientes.map(m => `
          <div class="mision-asignada-item">
            <div class="mision-asignada-dim">${escHtmlEvento(m.dimension)}</div>
            <div class="mision-asignada-titulo" style="display:flex;align-items:center;gap:8px;">${eventoIcono(m.tipo)} <span>${escHtmlEvento(m.titulo)}</span></div>
            <div class="mision-asignada-motivo">${escHtmlEvento(m.motivo || '')}</div>
            <div class="item-actions">
              <button type="button" class="btn btn-sm" onclick="abrirDetalleEvento('${escAttr(m.evento_id)}')">Abrir</button>
              <button type="button" class="btn btn-sm btn-mision-done" onclick="completarMision('${escAttr(m.evento_id)}')">Cumplida 📸 +${puntosPorNivel(m.nivel)}</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    console.warn('No se pudieron cargar misiones asignadas:', err);
  }
}

window.cargarMisionesAsignadasBox = cargarMisionesAsignadasBox;

async function eliminarEvento(id) {
  if (!confirm('¿Desactivar esta misión del catálogo? Quedará guardada como inactiva.')) return;

  try {
    const data = await api('DELETE', '/api/eventos/' + encodeURIComponent(id));

    if (data && data.error) {
      toast(data.error);
      return;
    }

    toast('Misión desactivada.');
    await loadEventos();
  } catch {
    toast('Error al eliminar la misión.');
  }
}

async function sugerirEventoAleatorio() {
  const box = document.getElementById('evento-random-box');
  if (!box) return;

  box.innerHTML = '<div class="eventos-random-empty">Buscando una misión...</div>';

  try {
    const tipo = encodeURIComponent(eventoVal('evento-filtro-tipo'));
    const nivel = encodeURIComponent(eventoVal('evento-filtro-nivel'));
    const item = await api('GET', `/api/eventos/aleatorio?tipo=${tipo}&nivel=${nivel}`);

    if (!item || item.error) {
      box.innerHTML = '<div class="eventos-random-empty">No encontré misiones con esos filtros.</div>';
      return;
    }

    const pts = puntosPorNivel(item.nivel);
    const safeId = escAttr(item.id);

    box.innerHTML = `
      <div class="evento-random-picked ${eventoNivelClass(item.nivel)}" style="width:100%;">
        <div class="evento-card-top">
          <div class="evento-icon">${eventoIcono(item.tipo)}</div>
          <div style="flex:1;min-width:0;">
            <div class="item-title">${escHtmlEvento(item.titulo)}</div>
            <div class="item-meta">${escHtmlEvento(eventoTipoLabel(item.tipo))} · ${eventoNivelLabel(item.nivel)} · +${pts} pts</div>
          </div>
        </div>
        <p class="item-desc">${escHtmlEvento(item.descripcion || '')}</p>
        <div class="item-actions">
          <button type="button" class="btn btn-sm" onclick="abrirDetalleEvento('${safeId}')">Abrir</button>
          <button type="button" class="btn btn-sm btn-mision-done" onclick="completarMision('${safeId}')">Cumplida 📸 +${pts}</button>
          <button type="button" class="btn btn-sm" onclick="crearPlanDesdeEvento('${safeId}')">Usar en plan</button>
        </div>
      </div>
    `;
  } catch (err) {
    console.error(err);
    box.innerHTML = '<div class="eventos-random-empty">Error al elegir misión sorpresa.</div>';
  }
}

async function cargarProgresoMisiones() {
  try {
    const data = await api('GET', '/api/eventos/progreso');
    if (!data || data.error || data.skipped) return;

    if (typeof pintarProgresoEnUI === 'function') {
      pintarProgresoEnUI(data);
    }

    try {
      const uid = (typeof state !== 'undefined' && state.currentUser?.id) ? state.currentUser.id : 'default';
      localStorage.setItem('siga_progreso_' + uid, JSON.stringify(data));
    } catch {}

    const nivelObj = (data.nivel && typeof data.nivel === 'object') ? data.nivel : {};
    const nivelNum = nivelObj.nivel ?? (typeof data.nivel === 'number' ? data.nivel : 1);
    const nivelNombre = nivelObj.nombre || data.nombre_nivel || 'Primeros destellos';
    const nivelEmoji = nivelObj.emoji || '🏆';
    const puntos = Number(data.puntos ?? data.puntos_totales ?? 0);
    const progresoPct = Number(nivelObj.progreso ?? data.progreso ?? 0);
    const siguiente = nivelObj.siguiente ?? data.siguiente_nivel ?? null;
    const faltan = nivelObj.faltan ?? (siguiente ? Math.max(0, siguiente - puntos) : 0);

    const puntosEl = document.getElementById('misiones-puntos-total');
    const nombreEl = document.getElementById('misiones-nivel-nombre');
    const textoEl = document.getElementById('misiones-nivel-texto');
    const barEl = document.getElementById('misiones-progress-bar');
    const detalleEl = document.getElementById('misiones-progreso-detalle');

    if (puntosEl) puntosEl.textContent = puntos;
    if (nombreEl) nombreEl.textContent = `${nivelEmoji} Nivel ${nivelNum} — ${nivelNombre}`;
    if (textoEl) textoEl.textContent = `${data.completadas || 0} misiones cumplidas · ${data.hoy || 0} hoy`;
    if (barEl) barEl.style.width = `${progresoPct}%`;
    if (detalleEl) {
      detalleEl.textContent = siguiente
        ? `${puntos} / ${siguiente} pts · faltan ${faltan}`
        : `${puntos} pts · nivel máximo simbólico`;
    }

    const hero = document.getElementById('evento-random-box');
    if (hero && !hero.dataset.progresoPintado && puntos) {
      hero.dataset.progresoPintado = '1';
    }
  } catch (err) {
    console.warn('No se pudo cargar progreso de misiones:', err);
  }
}

function lanzarConfettiMision() {
  const emojis = ['✨', '💜', '🏆', '🌙', '💫', '🎯'];
  for (let i = 0; i < 24; i++) {
    const p = document.createElement('div');
    p.className = 'mision-confetti';
    p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
    p.style.left = Math.random() * 100 + 'vw';
    p.style.animationDelay = (Math.random() * 0.3) + 's';
    p.style.fontSize = (16 + Math.random() * 14) + 'px';
    document.body.appendChild(p);
    setTimeout(() => p.remove(), 1800);
  }
}

window.loadEventos = loadEventos;
window.filtrarEventosDebounced = filtrarEventosDebounced;
window.abrirModalEvento = abrirModalEvento;
window.cerrarModalEvento = cerrarModalEvento;
window.guardarEvento = guardarEvento;
window.sugerirEventoAleatorio = sugerirEventoAleatorio;
window.abrirDetalleEvento = abrirDetalleEvento;
window.cerrarDetalleEvento = cerrarDetalleEvento;
window.copiarEvento = copiarEvento;
window.copiarEventoCompleto = copiarEventoCompleto;
window.crearPlanDesdeEvento = crearPlanDesdeEvento;
window.editarEventoDesdeCache = editarEventoDesdeCache;
window.editarEventoDesdeDetalle = editarEventoDesdeDetalle;
window.eliminarEvento = eliminarEvento;
window.completarMision = completarMision;
window.cargarProgresoMisiones = cargarProgresoMisiones;
