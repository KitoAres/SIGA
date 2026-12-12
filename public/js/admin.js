/* SIGA — admin.js limpio, completo y corregido con Psicometría */

(function () {
  function qs(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function getUser() {
    if (typeof state !== 'undefined' && state.currentUser) {
      return state.currentUser;
    }

    try {
      return JSON.parse(sessionStorage.getItem('siga_user') || 'null');
    } catch {
      return null;
    }
  }

  function isAdmin() {
    const user = getUser();
    return !!(user && user.rol === 'admin');
  }

  function getToken() {
    return sessionStorage.getItem('siga_token') || '';
  }

  async function adminFetch(url, options = {}) {
    const token = getToken();

    const headers = {
      ...(options.headers || {})
    };

    if (token) {
      headers.Authorization = 'Bearer ' + token;
    }

    const response = await fetch(url, {
      ...options,
      headers
    });

    const text = await response.text();
    let data = {};

    try {
      data = text ? JSON.parse(text) : {};
    } catch (err) {
      console.error('Respuesta no JSON en admin:', text);
      return {
        ok: false,
        error: 'El servidor respondió algo raro. Revisa consola.'
      };
    }

    if (response.status === 401) {
      sessionStorage.removeItem('siga_token');
      sessionStorage.removeItem('siga_user');
    }

    if (!response.ok) {
      console.error('Error admin API:', data);
    }

    return data;
  }

  function fmt(value) {
    if (!value) return '—';

    const date = new Date(value);

    if (isNaN(date.getTime())) {
      return String(value).slice(0, 16);
    }

    return date.toLocaleString('es-BO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function labelFuente(fuente) {
    return {
      todos: 'Todos los puntos',
      misiones: 'Misiones',
      coincidencias: 'Coincidencias',
      planes: 'Planes',
      recuerdos: 'Recuerdos',
      playlist: 'Playlist',
      razones: 'Razones',
      promesas: 'Promesas',
      cajita: 'Cajita',
      cartas: 'Cartas',
      calma: 'Modo calma',
      espacio: 'Mi espacio',
      accesos: 'Accesos',
      ajuste_admin: 'Ajustes admin'
    }[fuente] || fuente;
  }

  function iconFuente(fuente) {
    return {
      todos: '🏆',
      misiones: '🎯',
      coincidencias: '🕐',
      planes: '📅',
      recuerdos: '🌸',
      playlist: '🎵',
      razones: '💜',
      promesas: '🤍',
      cajita: '🎁',
      cartas: '✉️',
      calma: '🌙',
      espacio: '🌿',
      accesos: '👤',
      ajuste_admin: '🛠️'
    }[fuente] || '✨';
  }

  function miniRow(icon, title, meta, action = '') {
    return `
      <div class="admin-mini-row">
        <div class="admin-mini-icon">${icon}</div>
        <div class="admin-mini-content">
          <div class="admin-mini-title">${title}</div>
          <div class="admin-mini-meta">${meta}</div>
        </div>
        ${action ? `<div class="admin-mini-action">${action}</div>` : ''}
      </div>
    `;
  }

  function sourceCard(fuente, total, puntos) {
    return `
      <button class="admin-source-card" onclick="abrirDetalleAdmin('${esc(fuente)}')">
        <div class="admin-source-icon">${iconFuente(fuente)}</div>
        <div>
          <div class="admin-source-title">${labelFuente(fuente)}</div>
          <div class="admin-source-meta">${Number(total || 0)} registro(s)</div>
        </div>
        <strong>${Number(puntos || 0)} pts</strong>
      </button>
    `;
  }

  function asegurarUIAdmin() {
    const navAdmin = qs('nav-admin-panel');

    if (navAdmin) {
      navAdmin.style.display = isAdmin() ? 'flex' : 'none';
      navAdmin.onclick = function () {
        if (typeof navigateTo === 'function') {
          navigateTo('admin');
        }
        setTimeout(cargarPanelAdmin, 100);
      };
    }

    if (!isAdmin()) return;

    const nav = document.querySelector('.sidebar-nav');

    if (nav && !qs('nav-admin-panel')) {
      const btn = document.createElement('button');
      btn.className = 'nav-item';
      btn.id = 'nav-admin-panel';
      btn.innerHTML = '<span class="nav-icon">📊</span> Panel admin';
      btn.onclick = function () {
        if (typeof navigateTo === 'function') {
          navigateTo('admin');
        }
        setTimeout(cargarPanelAdmin, 100);
      };

      const divider = nav.querySelector('.nav-divider');
      if (divider) {
        nav.insertBefore(btn, divider);
      } else {
        nav.appendChild(btn);
      }
    }

    const main = document.querySelector('.main-content');
    if (!main) return;

    let section = qs('page-admin');

    if (!section) {
      section = document.createElement('section');
      section.className = 'page';
      section.id = 'page-admin';
      main.appendChild(section);
    }

    // Evita reconstruir (y borrar) el panel si ya fue armado y cargado
    if (section.dataset.construido === '1') return;
    section.dataset.construido = '1';

    section.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">Panel <span>admin</span></h1>
          <p class="page-subtitle">Usuarios, parejas, denuncias, actividad y puntos de conexión.</p>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn" onclick="abrirAjusteAdmin()">Ajustar puntos</button>
          <button class="btn" onclick="cargarPanelAdmin()">Actualizar</button>
        </div>
      </div>

      <div class="admin-shell">
        <div class="admin-hero">
          <div class="admin-hero-icon">📊</div>
          <div>
            <h3 id="admin-nivel-titulo">Cargando nivel...</h3>
            <p id="admin-nivel-sub">Reuniendo puntos de conexión.</p>
            <div class="admin-progress-wrap">
              <div id="admin-progress-bar" class="admin-progress-bar" style="width:0%"></div>
            </div>
          </div>
        </div>

        <div id="admin-resumen-grid" class="admin-source-grid"></div>

        <div class="admin-two-cols">
          <div class="admin-box">
            <div class="admin-box-title">Puntos recientes</div>
            <div id="admin-puntos-recientes" class="admin-list-mini">Cargando...</div>
          </div>

          <div class="admin-box">
            <div class="admin-box-title">Accesos recientes <span class="admin-muted">(Panel General)</span></div>
            <div id="admin-accesos-recientes" class="admin-list-mini">Cargando...</div>
          </div>
        </div>

        <div class="admin-two-cols" style="margin-top:20px;">
          <div class="admin-box">
            <div class="admin-box-title">Actividad por usuario <span class="admin-muted">(Panel General)</span></div>
            <div id="admin-actividad-usuarios" class="admin-list-mini">Cargando...</div>
          </div>

          <div class="admin-box">
            <div class="admin-box-title">Historial de Tests <span class="admin-muted">(SiGy Analisi)</span></div>
            <div id="admin-lista-psicometria" class="admin-list-mini">Cargando...</div>
          </div>
        </div>

        <div class="admin-box" style="margin-top:20px;">
          <div class="admin-box-header">
            <div class="admin-box-title">🛡️ Denuncias protocolares <span class="admin-muted" id="admin-denuncias-contador"></span></div>
            <select onchange="filtrarDenunciasAdmin(this.value)" class="admin-select">
              <option value="">Todas (activas)</option>
              <option value="pendiente">Pendientes</option>
              <option value="en_revision">En revisión</option>
              <option value="resuelta">Resueltas</option>
              <option value="descartada">Descartadas</option>
              <option value="archivadas">Archivadas</option>
            </select>
          </div>
          <div id="admin-denuncias-lista" class="admin-list-mini">Cargando...</div>
        </div>

        <div class="admin-box" style="margin-top:20px;">
          <div class="admin-box-header">
            <div class="admin-box-title">👥 Usuarios y parejas <span class="admin-muted">(borrado lógico: nada se elimina de la BD)</span></div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
              <label class="admin-check"><input type="checkbox" onchange="toggleQuitadosAdmin(this.checked)"/> Ver quitados</label>
              <button class="btn btn-sm" onclick="abrirVincularParejaAdmin()">💞 Vincular pareja</button>
              <button class="btn btn-sm" onclick="abrirAgregarUsuarioAdmin()">+ Agregar usuario</button>
            </div>
          </div>
          <div id="admin-usuarios-lista" class="admin-list-mini">Cargando...</div>
        </div>

        <div class="admin-box" style="margin-top:20px;">
          <div class="admin-box-title">🛠️ Auditoría de acciones del administrador</div>
          <div id="admin-auditoria-lista" class="admin-list-mini">Cargando...</div>
        </div>
      </div>
    `;
  }

  async function cargarPanelAdmin() {
    asegurarUIAdmin();

    if (!isAdmin()) {
      alert('Solo admin.');
      return;
    }

    try {
      const data = await adminFetch('/api/admin/resumen?x=' + Date.now());

      if (!data.ok) {
        alert(data.error || 'No se pudo cargar panel admin.');
        return;
      }

      const puntos = data.puntos || {};
      const resumen = puntos.resumen || {};
      const nivel = puntos.nivel || {};
      const fuentes = puntos.por_fuente || [];
      const recientes = puntos.recientes || [];
      const accesos = data.accesos || {};

      if (qs('admin-nivel-titulo')) {
        qs('admin-nivel-titulo').textContent =
          `${nivel.emoji || '🏆'} Nivel ${nivel.nivel || 1} — ${nivel.nombre || 'Primeros destellos'} · ${resumen.puntos || 0} pts`;
      }

      if (qs('admin-nivel-sub')) {
        qs('admin-nivel-sub').textContent =
          `${resumen.registros || 0} acciones · ${resumen.hoy || 0} hoy · ${resumen.ultimos_7 || 0} en 7 días · faltan ${nivel.faltan || 0} pts`;
      }

      if (qs('admin-progress-bar')) {
        qs('admin-progress-bar').style.width = `${nivel.progreso || 0}%`;
      }

      if (qs('admin-resumen-grid')) {
        const cards = [
          sourceCard('todos', resumen.registros || 0, resumen.puntos || 0),
          sourceCard('accesos', accesos.resumen?.total || 0, 0),
          sourceCard('cartas', 0, 0),
          sourceCard('recuerdos', 0, 0),
          sourceCard('playlist', 0, 0),
          sourceCard('razones', 0, 0),
          sourceCard('promesas', 0, 0),
          sourceCard('cajita', 0, 0),
          ...fuentes.map(f => sourceCard(f.fuente, f.total, f.puntos))
        ];

        const unicas = [];
        const vistas = new Set();
        cards.forEach(html => {
          const match = html.match(/onclick="abrirDetalleAdmin\('(.+?)'\)"/);
          if (match && !vistas.has(match[1])) {
            vistas.add(match[1]);
            unicas.push(html);
          }
        });

        qs('admin-resumen-grid').innerHTML = unicas.join('');
      }

      if (qs('admin-puntos-recientes')) {
        if (!recientes.length) {
          qs('admin-puntos-recientes').innerHTML = '<div class="admin-empty">Todavía no hay puntos.</div>';
        } else {
          qs('admin-puntos-recientes').innerHTML = recientes.map(item => renderPuntoItem(item)).join('');
        }
      }

      if (qs('admin-accesos-recientes')) {
        const lista = accesos.recentes || [];

        if (!lista.length) {
          qs('admin-accesos-recientes').innerHTML = '<div class="admin-empty">Sin accesos registrados.</div>';
        } else {
          qs('admin-accesos-recientes').innerHTML = lista.map(item => renderAccesoItem(item)).join('');
        }
      }

      if (qs('admin-actividad-usuarios')) {
        const lista = accesos.por_usuario || [];

        if (!lista.length) {
          qs('admin-actividad-usuarios').innerHTML = '<div class="admin-empty">Sin actividad todavía.</div>';
        } else {
          qs('admin-actividad-usuarios').innerHTML = lista.map(item => `
            ${miniRow(
              '🟢',
              esc(item.usuario_nombre || 'Usuario'),
              `${item.total || 0} acceso(s) en 30 días · último ${fmt(item.ultimo)}`
            )}
          `).join('');
        }
      }

      await loadAnalisisAdmin();
      await Promise.all([loadDenunciasAdmin(), loadUsuariosAdmin(), loadAuditoriaAdmin()]);

    } catch (err) {
      console.error('Error cargando panel admin:', err);
      alert('Error cargando panel admin. Revisa consola.');
    }
  }

  function renderPuntoItem(item) {
    const puntos = Number(item.puntos || 0);
    const signo = puntos >= 0 ? '+' : '';

    return miniRow(
      iconFuente(item.fuente),
      `${esc(item.descripcion || labelFuente(item.fuente))} <span class="admin-chip">${signo}${puntos}</span>`,
      `${labelFuente(item.fuente)} · ${esc(item.usuario_nombre || 'Sin usuario')} · ${fmt(item.creado_en)}`,
      `<button class="btn-admin-danger" onclick="eliminarPuntoAdmin('${esc(item.id)}')">Anular</button>`
    );
  }

  function renderAccesoItem(item) {
    return miniRow(
      '👤',
      esc(item.usuario_nombre || item.usuario || 'Usuario'),
      `${esc(item.rol || '—')} · ${fmt(item.creado_en)}${item.ip ? ' · IP ' + esc(item.ip) : ''}`,
      item.id ? `<button class="btn-admin-danger" onclick="eliminarAccesoAdmin('${esc(item.id)}')">Ocultar</button>` : ''
    );
  }

  function renderItemParejaGenerico(item, tipo) {
    const titulo = esc(item.titulo || item.texto || item.contenido || 'Contenido sin título');
    const subtitulo = esc(item.descripcion || item.frase || item.artista || 'Sin descripción extra');
    const creador = esc(item.creador_nombre || 'Desconocido');

    return miniRow(
      iconFuente(tipo),
      `<strong>[${creador}]</strong> ${titulo}`,
      `${subtitulo} ${item.fecha ? ' · ' + fmt(item.fecha) : ''}`,
      ''
    );
  }

  function asegurarModalDetalleAdmin() {
    if (qs('admin-detalle-modal')) return;

    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'admin-detalle-modal';

    modal.innerHTML = `
      <div class="modal admin-detalle-modal">
        <div id="admin-detalle-contenido"></div>
        <div class="modal-actions">
          <button class="btn-cancel" onclick="cerrarDetalleAdmin()">Cerrar</button>
        </div>
      </div>
    `;

    modal.onclick = function (event) {
      if (event.target === modal) cerrarDetalleAdmin();
    };

    document.body.appendChild(modal);
  }

  async function abrirDetalleAdmin(fuente) {
    asegurarModalDetalleAdmin();

    const user = getUser();
    const modal = qs('admin-detalle-modal');
    const box = qs('admin-detalle-contenido');

    if (!user || !isAdmin()) return;

    box.innerHTML = '<div style="padding:18px;color:var(--text-muted);">Cargando...</div>';
    modal.classList.add('open');

    try {
      const data = await adminFetch(`/api/admin/detalle/${encodeURIComponent(fuente)}?x=${Date.now()}`);

      if (!data.ok) {
        box.innerHTML = `<div style="color:var(--danger);padding:18px;">${esc(data.error || 'Error al cargar detalle.')}</div>`;
        return;
      }

      const items = data.items || [];
      const tipoColeccion = data.tipo || fuente;

      const esTablaPareja = ['recuerdos', 'playlist', 'razones', 'promesas', 'cajita', 'cartas'].includes(tipoColeccion);

      box.innerHTML = `
        <div class="admin-detalle-header">
          <div class="admin-source-icon grande">${iconFuente(fuente)}</div>
          <div>
            <div class="admin-kicker">Detalle</div>
            <h2>${labelFuente(fuente)}</h2>
            <p>${items.length} registro(s)</p>
          </div>
        </div>

        <div class="admin-detalle-list" style="max-height:450px; overflow-y:auto;">
          ${
            items.length
              ? items.map(item => {
                  if (tipoColeccion === 'accesos') return renderAccesoItem(item);
                  if (esTablaPareja) return renderItemParejaGenerico(item, tipoColeccion);
                  return renderPuntoItem(item);
                }).join('')
              : '<div class="admin-empty">No hay registros.</div>'
          }
        </div>
      `;

    } catch (err) {
      console.error(err);
      box.innerHTML = '<div style="color:var(--danger);padding:18px;">Error al cargar detalle.</div>';
    }
  }

  function cerrarDetalleAdmin() {
    const modal = qs('admin-detalle-modal');
    if (modal) modal.classList.remove('open');
  }

  async function eliminarPuntoAdmin(id) {
    const user = getUser();

    if (!user || !isAdmin()) {
      alert('Solo admin.');
      return;
    }

    if (!confirm('¿Anular este registro de puntos? Quedará en 0 y se conservará en el historial (no se borra).')) {
      return;
    }

    try {
      const data = await adminFetch(`/api/admin/puntos/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });

      if (!data.ok) {
        alert(data.error || 'No se pudo anular.');
        return;
      }

      toast('Registro de puntos anulado.');
      await cargarPanelAdmin();

      if (typeof cargarProgresoGlobal === 'function') {
        cargarProgresoGlobal();
      }

      if (typeof cargarProgresoMisiones === 'function') {
        cargarProgresoMisiones();
      }

    } catch (err) {
      console.error(err);
      alert('Error al eliminar puntos.');
    }
  }

  async function eliminarAccesoAdmin(id) {
    const user = getUser();

    if (!user || !isAdmin()) {
      alert('Solo admin.');
      return;
    }

    if (!confirm('¿Ocultar este acceso del historial? El registro se conserva en la base de datos.')) {
      return;
    }

    try {
      const data = await adminFetch(`/api/admin/accesos/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });

      if (!data.ok) {
        alert(data.error || 'No se pudo ocultar el acceso.');
        return;
      }

      toast('Acceso ocultado.');
      await cargarPanelAdmin();

    } catch (err) {
      console.error(err);
      alert('Error al eliminar acceso.');
    }
  }

  async function abrirAjusteAdmin() {
    const user = getUser();

    if (!user || !isAdmin()) {
      alert('Solo admin.');
      return;
    }

    const puntosTexto = prompt(
      '¿Cuántos puntos quieres ajustar?\n\nUsa positivo para sumar. Ej: 20\nUsa negativo para quitar. Ej: -15'
    );

    if (puntosTexto === null) return;

    const puntos = Number(puntosTexto);

    if (!Number.isInteger(puntos) || puntos === 0 || Math.abs(puntos) > 1000) {
      alert('Ingresa un número entero diferente de 0, entre -1000 y 1000.');
      return;
    }

    const descripcion = prompt(
      'Descripción del ajuste:',
      puntos > 0 ? 'Puntos agregados por admin' : 'Puntos descontados por admin'
    );

    if (descripcion === null) return;

    const fuente = prompt(
      'Fuente del ajuste:\nmisiones, coincidencias, planes, recuerdos, playlist, razones, promesas, cajita, calma, espacio, ajuste_admin',
      'ajuste_admin'
    );

    if (fuente === null) return;

    try {
      const data = await adminFetch('/api/admin/ajuste', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          usuario_afectado_id: null,
          puntos,
          descripcion,
          fuente
        })
      });

      if (!data.ok) {
        alert(data.error || 'No se pudo hacer el ajuste.');
        return;
      }

      toast(puntos > 0 ? `Ajuste agregado: +${puntos} pts` : `Ajuste aplicado: ${puntos} pts`);

      await cargarPanelAdmin();

      if (typeof cargarProgresoGlobal === 'function') {
        cargarProgresoGlobal();
      }

      if (typeof cargarProgresoMisiones === 'function') {
        cargarProgresoMisiones();
      }

    } catch (err) {
      console.error(err);
      alert('Error al ajustar puntos.');
    }
  }

  async function loadAnalisisAdmin() {
    const contenedor = qs('admin-lista-psicometria');
    if (!contenedor) return;

    contenedor.innerHTML = '<div style="padding:10px;color:var(--text-muted);">Cargando registros psicométricos...</div>';

    try {
      const data = await adminFetch('/api/analisis/admin/historial?x=' + Date.now());

      if (!Array.isArray(data)) {
        contenedor.innerHTML = '<div class="admin-empty">No se pudo formatear el historial.</div>';
        return;
      }

      if (data.length === 0) {
        contenedor.innerHTML = '<div class="admin-empty">No hay tests registrados aún.</div>';
        return;
      }

      contenedor.innerHTML = data.map(item => {
        let pts = {};
        try {
          pts = typeof item.puntajes_json === 'string' ? JSON.parse(item.puntajes_json) : item.puntajes_json;
        } catch (e) {
          pts = {};
        }

        const nombreUsuario = item.usuario_nombre || item.usuario || 'Usuario';
        const fechaFormateada = fmt(item.fecha);
        const detalles = Object.entries(pts || {})
          .map(([dim, val]) => `${dim}: <strong>${Number(val).toFixed(2)}</strong>`)
          .join(' | ');

        return `
          <div class="admin-mini-row" style="border-bottom: 1px solid rgba(255,255,255,0.05); padding: 8px 0;">
            <div class="admin-mini-icon">🔺</div>
            <div class="admin-mini-content" style="color: #fff;">
              <div class="admin-mini-title" style="display:flex; justify-content:space-between;">
                <span style="color: #22d3ee; font-weight:bold;">${esc(nombreUsuario)}</span>
                <small style="color:var(--text-muted); font-size:0.75rem;">${fechaFormateada}</small>
              </div>
              <div class="admin-mini-meta" style="margin-top:2px;">Test: <span style="color:#ff6384;">${esc(item.test_id)}</span></div>
              <div style="font-size:0.78rem; color:#aaa; margin-top:3px;">${detalles}</div>
            </div>
          </div>
        `;
      }).join('');

    } catch (err) {
      console.error('Error cargando psicometría en admin:', err);
      contenedor.innerHTML = '<div class="admin-empty" style="color:var(--danger);">Error al conectar con el servidor.</div>';
    }
  }

  /* ======================================================
     GESTIÓN DE USUARIOS Y PAREJAS (borrado lógico)
     ====================================================== */
  const adminState = { usuarios: [], verQuitados: false, filtroDenuncias: '' };

  function estadoUsuarioChip(u) {
    if (u.eliminado_en) return '<span class="admin-estado quitado">Quitado</span>';
    if (Number(u.activo) !== 1) return '<span class="admin-estado inactivo">Desactivado</span>';
    return '<span class="admin-estado activo">Activo</span>';
  }

  async function loadUsuariosAdmin() {
    const box = qs('admin-usuarios-lista');
    if (!box) return;
    box.innerHTML = '<div class="admin-empty">Cargando usuarios...</div>';

    const data = await adminFetch('/api/admin/usuarios?eliminados=' + (adminState.verQuitados ? '1' : '0') + '&x=' + Date.now());
    if (!data.ok) {
      box.innerHTML = `<div class="admin-empty" style="color:var(--danger);">${esc(data.error || 'No se pudo cargar usuarios.')}</div>`;
      return;
    }

    adminState.usuarios = data.usuarios || [];
    const yo = getUser();

    box.innerHTML = adminState.usuarios.length ? `
      <div class="admin-tabla-wrap">
        <table class="admin-tabla">
          <thead><tr><th>Usuario</th><th>Rol</th><th>Pareja</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            ${adminState.usuarios.map(u => {
              const esYo = yo && String(yo.id) === String(u.id);
              const id = esc(u.id);
              let acciones = '';
              if (u.eliminado_en) {
                acciones = `<button class="btn-admin-mini" onclick="cambiarEstadoUsuarioAdmin('${id}','restaurar')">Restaurar</button>`;
              } else {
                acciones += Number(u.activo) === 1
                  ? (esYo ? '' : `<button class="btn-admin-mini warn" onclick="cambiarEstadoUsuarioAdmin('${id}','desactivar')">Desactivar</button>`)
                  : `<button class="btn-admin-mini" onclick="cambiarEstadoUsuarioAdmin('${id}','activar')">Activar</button>`;
                if (u.pareja_id) {
                  acciones += `<button class="btn-admin-mini" onclick="desvincularUsuarioAdmin('${id}')">Desvincular</button>`;
                  acciones += Number(u.activo) === 1 && Number(u.pareja_activo) === 1
                    ? (esYo ? '' : `<button class="btn-admin-mini warn" onclick="estadoParejaAdmin('${id}','desactivar')">Desactivar pareja</button>`)
                    : `<button class="btn-admin-mini" onclick="estadoParejaAdmin('${id}','activar')">Activar pareja</button>`;
                }
                if (!esYo) acciones += `<button class="btn-admin-danger" onclick="cambiarEstadoUsuarioAdmin('${id}','quitar')">Quitar</button>`;
              }
              return `
                <tr class="${u.eliminado_en ? 'fila-quitada' : ''}">
                  <td>
                    <strong>${esc(u.display_name || u.nombre)}</strong>${esYo ? ' <small>(tú)</small>' : ''}<br>
                    <small>@${esc(u.usuario)} · ${esc(u.email || 'sin correo')}</small>
                    ${Number(u.denuncias_recibidas) ? `<br><small style="color:var(--danger);">⚠ ${u.denuncias_recibidas} denuncia(s) recibida(s)</small>` : ''}
                    ${u.motivo_estado ? `<br><small class="admin-muted">Motivo: ${esc(u.motivo_estado)}</small>` : ''}
                  </td>
                  <td>${esc(u.rol)}</td>
                  <td>${u.pareja_nombre ? esc(u.pareja_nombre) : '<span class="admin-muted">—</span>'}</td>
                  <td>${estadoUsuarioChip(u)}</td>
                  <td class="admin-acciones">${acciones}</td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
      ${(data.historial_parejas || []).length ? `
        <div class="admin-subtitulo">Historial reciente de parejas</div>
        ${(data.historial_parejas || []).slice(0, 8).map(h => miniRow(
          h.accion === 'vinculada' ? '💞' : h.accion === 'desvinculada' ? '💔' : h.accion === 'desactivada' ? '⏸️' : '▶️',
          `${esc(h.nombre_a || 'Usuario')} ${h.nombre_b ? '↔ ' + esc(h.nombre_b) : ''} · <span class="admin-chip">${esc(h.accion)}</span>`,
          `${fmt(h.creado_en)}${h.motivo ? ' · ' + esc(h.motivo) : ''}`
        )).join('')}
      ` : ''}
    ` : '<div class="admin-empty">No hay usuarios.</div>';
  }

  async function cambiarEstadoUsuarioAdmin(id, accion) {
    const u = adminState.usuarios.find(x => String(x.id) === String(id));
    const nombre = u ? (u.display_name || u.nombre || u.usuario) : 'este usuario';
    const textos = {
      desactivar: `¿Desactivar a ${nombre}? No podrá iniciar sesión hasta que lo actives.`,
      activar: `¿Activar nuevamente a ${nombre}?`,
      quitar: `¿Quitar a ${nombre}? Se ocultará del sistema y se desvinculará de su pareja. Sus datos NO se borran y podrás restaurarlo.`,
      restaurar: `¿Restaurar a ${nombre}?`
    };
    if (!confirm(textos[accion])) return;

    let motivo = '';
    if (accion === 'desactivar' || accion === 'quitar') {
      motivo = prompt('Motivo (opcional, máx. 255 caracteres):') || '';
      if (motivo.length > 255) return alert('El motivo no puede superar 255 caracteres.');
    }

    const data = await adminFetch(`/api/admin/usuarios/${encodeURIComponent(id)}/estado`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion, motivo })
    });
    if (!data.ok) return alert(data.error || 'No se pudo actualizar el usuario.');
    toast('Usuario actualizado.');
    loadUsuariosAdmin();
    loadAuditoriaAdmin();
  }

  async function desvincularUsuarioAdmin(id) {
    if (!confirm('¿Desvincular a esta pareja? Ambos quedarán sin pareja vinculada (el historial se conserva).')) return;
    const motivo = prompt('Motivo (opcional):') || '';
    const data = await adminFetch(`/api/admin/usuarios/${encodeURIComponent(id)}/desvincular`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ motivo: motivo.slice(0, 255) })
    });
    if (!data.ok) return alert(data.error || 'No se pudo desvincular.');
    toast('Pareja desvinculada.');
    loadUsuariosAdmin();
    loadAuditoriaAdmin();
  }

  async function estadoParejaAdmin(id, accion) {
    if (!confirm(accion === 'desactivar'
      ? '¿Desactivar a ambos miembros de esta pareja? No podrán iniciar sesión.'
      : '¿Activar a ambos miembros de esta pareja?')) return;
    const motivo = accion === 'desactivar' ? (prompt('Motivo (opcional):') || '') : '';
    const data = await adminFetch(`/api/admin/parejas/${encodeURIComponent(id)}/estado`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion, motivo: motivo.slice(0, 255) })
    });
    if (!data.ok) return alert(data.error || 'No se pudo actualizar la pareja.');
    toast(accion === 'desactivar' ? 'Pareja desactivada.' : 'Pareja activada.');
    loadUsuariosAdmin();
    loadAuditoriaAdmin();
  }

  function toggleQuitadosAdmin(checked) {
    adminState.verQuitados = !!checked;
    loadUsuariosAdmin();
  }

  function asegurarModalUsuarioAdmin() {
    if (qs('admin-modal-usuario')) return;
    const modal = document.createElement('div');
    modal.className = 'modal-overlay';
    modal.id = 'admin-modal-usuario';
    modal.innerHTML = `
      <div class="modal">
        <h2 class="modal-title" id="admin-mu-titulo">Agregar usuario</h2>
        <div class="modal-form" id="admin-mu-form"></div>
        <div class="form-error" id="admin-mu-error"></div>
        <div class="modal-actions">
          <button class="btn-cancel" onclick="document.getElementById('admin-modal-usuario').classList.remove('open')">Cancelar</button>
          <button class="btn-save" id="admin-mu-guardar">Guardar</button>
        </div>
      </div>`;
    modal.onclick = e => { if (e.target === modal) modal.classList.remove('open'); };
    document.body.appendChild(modal);
  }

  function abrirAgregarUsuarioAdmin() {
    asegurarModalUsuarioAdmin();
    qs('admin-mu-titulo').textContent = 'Agregar usuario';
    qs('admin-mu-error').textContent = '';
    qs('admin-mu-form').innerHTML = `
      <label>Nombre</label><input type="text" id="admin-mu-nombre" maxlength="150"/>
      <label>Usuario</label><input type="text" id="admin-mu-usuario" maxlength="30" placeholder="sin espacios"/>
      <label>Correo electrónico</label><input type="email" id="admin-mu-email" maxlength="255"/>
      <label>Contraseña temporal</label><input type="password" id="admin-mu-pass" maxlength="72" placeholder="mínimo 6 caracteres"/>
      <label>Rol</label>
      <select id="admin-mu-rol"><option value="user">user</option><option value="ella">ella</option><option value="yo">yo</option><option value="admin">admin</option></select>`;
    qs('admin-mu-guardar').onclick = guardarUsuarioAdmin;
    qs('admin-modal-usuario').classList.add('open');
  }

  async function guardarUsuarioAdmin() {
    const body = {
      nombre: qs('admin-mu-nombre').value.trim(),
      usuario: qs('admin-mu-usuario').value.trim().toLowerCase(),
      email: qs('admin-mu-email').value.trim().toLowerCase(),
      password: qs('admin-mu-pass').value,
      rol: qs('admin-mu-rol').value
    };
    const err =
      (body.nombre.length < 2 ? 'El nombre debe tener al menos 2 caracteres.' : '') ||
      (!/^[a-z0-9_.]{2,30}$/.test(body.usuario) ? 'Usuario inválido (2-30 caracteres: letras, números, punto o guion bajo).' : '') ||
      (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(body.email) ? 'Correo electrónico inválido.' : '') ||
      (body.password.length < 6 ? 'La contraseña debe tener al menos 6 caracteres.' : '');
    if (err) { qs('admin-mu-error').textContent = err; return; }

    const data = await adminFetch('/api/admin/usuarios', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!data.ok) { qs('admin-mu-error').textContent = data.error || 'No se pudo crear el usuario.'; return; }
    qs('admin-modal-usuario').classList.remove('open');
    toast(`Usuario creado. Código de pareja: ${data.codigo_pareja}`);
    loadUsuariosAdmin();
    loadAuditoriaAdmin();
  }

  function abrirVincularParejaAdmin() {
    asegurarModalUsuarioAdmin();
    const libres = adminState.usuarios.filter(u => !u.eliminado_en && Number(u.activo) === 1 && !u.pareja_id);
    qs('admin-mu-titulo').textContent = 'Vincular pareja';
    qs('admin-mu-error').textContent = libres.length < 2 ? 'Se necesitan al menos dos usuarios activos sin pareja.' : '';
    const opciones = libres.map(u => `<option value="${esc(u.id)}">${esc(u.display_name || u.nombre)} (@${esc(u.usuario)})</option>`).join('');
    const hoy = new Date();
    const max = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    qs('admin-mu-form').innerHTML = `
      <label>Integrante 1</label><select id="admin-vp-a"><option value="">Elegir...</option>${opciones}</select>
      <label>Integrante 2</label><select id="admin-vp-b"><option value="">Elegir...</option>${opciones}</select>
      <label>Fecha de inicio de la relación (opcional)</label><input type="date" id="admin-vp-fecha" max="${max}"/>`;
    qs('admin-mu-guardar').onclick = guardarVinculoAdmin;
    qs('admin-modal-usuario').classList.add('open');
  }

  async function guardarVinculoAdmin() {
    const a = qs('admin-vp-a').value;
    const b = qs('admin-vp-b').value;
    const fecha = qs('admin-vp-fecha').value;
    if (!a || !b) { qs('admin-mu-error').textContent = 'Elige a los dos integrantes.'; return; }
    if (a === b) { qs('admin-mu-error').textContent = 'Elige dos usuarios distintos.'; return; }
    if (fecha && fecha > qs('admin-vp-fecha').max) { qs('admin-mu-error').textContent = 'La fecha no puede estar en el futuro.'; return; }

    const data = await adminFetch('/api/admin/parejas/vincular', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario_a: a, usuario_b: b, fecha_relacion: fecha || null })
    });
    if (!data.ok) { qs('admin-mu-error').textContent = data.error || 'No se pudo vincular.'; return; }
    qs('admin-modal-usuario').classList.remove('open');
    toast('Pareja vinculada 💞');
    loadUsuariosAdmin();
    loadAuditoriaAdmin();
  }

  /* ======================================================
     DENUNCIAS PROTOCOLARES
     ====================================================== */
  const CAT_DENUNCIA = {
    violencia_psicologica: 'Violencia psicológica',
    violencia_fisica: 'Violencia física',
    acoso_o_control: 'Acoso o control',
    amenazas: 'Amenazas',
    contenido_inapropiado: 'Contenido inapropiado',
    suplantacion_o_cuenta: 'Suplantación / cuenta',
    otro: 'Otro'
  };
  const EST_DENUNCIA = { pendiente: 'Pendiente', en_revision: 'En revisión', resuelta: 'Resuelta', descartada: 'Descartada' };

  async function loadDenunciasAdmin() {
    const box = qs('admin-denuncias-lista');
    if (!box) return;
    box.innerHTML = '<div class="admin-empty">Cargando denuncias...</div>';

    const filtro = adminState.filtroDenuncias;
    const url = filtro === 'archivadas'
      ? '/api/admin/denuncias?archivadas=1'
      : '/api/admin/denuncias?estado=' + encodeURIComponent(filtro);
    const data = await adminFetch(url + '&x=' + Date.now());

    if (!data.ok) {
      box.innerHTML = `<div class="admin-empty" style="color:var(--danger);">${esc(data.error || 'Error al cargar denuncias.')}</div>`;
      return;
    }

    const resumen = {};
    (data.resumen || []).forEach(r => { resumen[r.estado] = Number(r.total || 0); });
    const contador = qs('admin-denuncias-contador');
    if (contador) contador.textContent = resumen.pendiente ? `${resumen.pendiente} pendiente(s)` : '';

    const items = data.items || [];
    box.innerHTML = items.length ? items.map(d => `
      <div class="admin-denuncia prioridad-${esc(d.prioridad)}">
        <div class="admin-denuncia-top">
          <strong>${esc(CAT_DENUNCIA[d.categoria] || d.categoria)}</strong>
          <span class="admin-estado den-${esc(d.estado)}">${esc(EST_DENUNCIA[d.estado] || d.estado)}</span>
        </div>
        <div class="admin-mini-meta">
          De: <strong>${esc(d.denunciante_nombre || 'Usuario')}</strong> (@${esc(d.denunciante_usuario || '—')})
          ${d.denunciado_nombre ? ` · Sobre: <strong>${esc(d.denunciado_nombre)}</strong>${Number(d.denunciado_activo) === 1 ? '' : ' (desactivado)'}` : ''}
          · ${fmt(d.creado_en)} · prioridad ${esc(d.prioridad)}
          ${d.fecha_incidente ? ` · incidente: ${esc(String(d.fecha_incidente).slice(0, 10))}` : ''}
        </div>
        <p class="admin-denuncia-desc">${esc(d.descripcion)}</p>
        ${d.respuesta_admin ? `<p class="admin-denuncia-resp">Respuesta: ${esc(d.respuesta_admin)}${d.revisor_nombre ? ' — ' + esc(d.revisor_nombre) : ''}</p>` : ''}
        <div class="admin-acciones">
          ${d.eliminado_en
            ? `<button class="btn-admin-mini" onclick="archivarDenunciaAdmin('${esc(d.id)}', true)">Restaurar</button>`
            : `
              <button class="btn-admin-mini" onclick="gestionarDenunciaAdmin('${esc(d.id)}')">Gestionar</button>
              ${d.denunciado_id && Number(d.denunciado_activo) === 1 ? `<button class="btn-admin-mini warn" onclick="cambiarEstadoUsuarioAdmin('${esc(d.denunciado_id)}','desactivar')">Desactivar denunciado</button>` : ''}
              <button class="btn-admin-mini" onclick="archivarDenunciaAdmin('${esc(d.id)}', false)">Archivar</button>`}
        </div>
      </div>
    `).join('') : '<div class="admin-empty">No hay denuncias con este filtro.</div>';

    window.__denunciasAdmin = items;
  }

  async function gestionarDenunciaAdmin(id) {
    const d = (window.__denunciasAdmin || []).find(x => String(x.id) === String(id));
    if (!d) return;
    asegurarModalUsuarioAdmin();
    qs('admin-mu-titulo').textContent = 'Gestionar denuncia';
    qs('admin-mu-error').textContent = '';
    qs('admin-mu-form').innerHTML = `
      <label>Estado</label>
      <select id="admin-dn-estado">
        ${Object.entries(EST_DENUNCIA).map(([k, v]) => `<option value="${k}" ${d.estado === k ? 'selected' : ''}>${v}</option>`).join('')}
      </select>
      <label>Prioridad</label>
      <select id="admin-dn-prioridad">
        ${['baja', 'media', 'alta'].map(p => `<option value="${p}" ${d.prioridad === p ? 'selected' : ''}>${p}</option>`).join('')}
      </select>
      <label>Respuesta / resolución (visible para quien denunció)</label>
      <textarea id="admin-dn-respuesta" maxlength="2000">${esc(d.respuesta_admin || '')}</textarea>`;
    qs('admin-mu-guardar').onclick = async () => {
      const estado = qs('admin-dn-estado').value;
      const respuesta = qs('admin-dn-respuesta').value.trim();
      if (['resuelta', 'descartada'].includes(estado) && respuesta.length < 5) {
        qs('admin-mu-error').textContent = 'Para cerrar la denuncia escribe una resolución (mínimo 5 caracteres).';
        return;
      }
      const data = await adminFetch(`/api/admin/denuncias/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado, prioridad: qs('admin-dn-prioridad').value, respuesta_admin: respuesta })
      });
      if (!data.ok) { qs('admin-mu-error').textContent = data.error || 'No se pudo guardar.'; return; }
      qs('admin-modal-usuario').classList.remove('open');
      toast('Denuncia actualizada.');
      loadDenunciasAdmin();
      loadAuditoriaAdmin();
    };
    qs('admin-modal-usuario').classList.add('open');
  }

  async function archivarDenunciaAdmin(id, restaurar) {
    if (!confirm(restaurar ? '¿Restaurar esta denuncia?' : '¿Archivar esta denuncia? Se ocultará de la bandeja, pero no se borra.')) return;
    const data = await adminFetch(`/api/admin/denuncias/${encodeURIComponent(id)}/archivar`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ restaurar: !!restaurar })
    });
    if (!data.ok) return alert(data.error || 'No se pudo actualizar.');
    loadDenunciasAdmin();
    loadAuditoriaAdmin();
  }

  function filtrarDenunciasAdmin(valor) {
    adminState.filtroDenuncias = valor;
    loadDenunciasAdmin();
  }

  async function loadAuditoriaAdmin() {
    const box = qs('admin-auditoria-lista');
    if (!box) return;
    const data = await adminFetch('/api/admin/auditoria?x=' + Date.now());
    if (!data.ok) { box.innerHTML = '<div class="admin-empty">Sin datos de auditoría.</div>'; return; }
    const items = data.items || [];
    box.innerHTML = items.length
      ? items.slice(0, 25).map(a => miniRow('🛠️', `${esc(a.accion)} <span class="admin-chip">${esc(a.entidad)}</span>`, `${esc(a.admin_nombre || 'admin')} · ${fmt(a.creado_en)}${a.detalle ? ' · ' + esc(a.detalle) : ''}`)).join('')
      : '<div class="admin-empty">Aún no hay acciones registradas.</div>';
  }

  window.cambiarEstadoUsuarioAdmin = cambiarEstadoUsuarioAdmin;
  window.desvincularUsuarioAdmin = desvincularUsuarioAdmin;
  window.estadoParejaAdmin = estadoParejaAdmin;
  window.toggleQuitadosAdmin = toggleQuitadosAdmin;
  window.abrirAgregarUsuarioAdmin = abrirAgregarUsuarioAdmin;
  window.abrirVincularParejaAdmin = abrirVincularParejaAdmin;
  window.gestionarDenunciaAdmin = gestionarDenunciaAdmin;
  window.archivarDenunciaAdmin = archivarDenunciaAdmin;
  window.filtrarDenunciasAdmin = filtrarDenunciasAdmin;

  window.cargarPanelAdmin = cargarPanelAdmin;
  window.loadAdminPanel = cargarPanelAdmin;
  window.abrirDetalleAdmin = abrirDetalleAdmin;
  window.cerrarDetalleAdmin = cerrarDetalleAdmin;
  window.eliminarPuntoAdmin = eliminarPuntoAdmin;
  window.eliminarAccesoAdmin = eliminarAccesoAdmin;
  window.abrirAjusteAdmin = abrirAjusteAdmin;

  document.addEventListener('DOMContentLoaded', asegurarUIAdmin);
  setTimeout(asegurarUIAdmin, 500);
  setTimeout(asegurarUIAdmin, 1500);
})();