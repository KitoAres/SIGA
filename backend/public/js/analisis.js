let testActual = null;

// Extraemos el usuario y el token correctamente del sessionStorage
let usuarioLogueado = 'Franco';
try {
    const userObj = JSON.parse(sessionStorage.getItem('siga_user'));
    if (userObj && userObj.usuario) {
        usuarioLogueado = userObj.usuario;
    }
} catch (e) {
    console.warn("No se pudo parsear siga_user");
}

function switchAnalisisTab(tab) {
    document.querySelectorAll('#page-analisis .tiempo-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('#page-analisis .tiempo-tab-content').forEach(c => c.classList.remove('active'));

    document.getElementById(`atab-${tab}`).classList.add('active');
    document.getElementById(`acontent-${tab}`).classList.add('active');

    if (tab === 'tests') cargarCatalogoTests();
    if (tab === 'mis') cargarMisResultados();
    if (tab === 'nuestros') cargarNuestrosResultados();
}

function cargarCatalogoTests() {
    const el = document.getElementById('lista-tests-disponibles');
    if (!el) return;
    el.innerHTML = `
        <div class="stat-card" style="cursor:pointer;" onclick="validarYEmpezarTest('sternberg')">
            <div class="stat-icon">🔺</div>
            <div class="stat-label" style="font-size: 1.1rem; color: #fff;">Escala de Sternberg</div>
            <div style="font-size: 0.8rem; color: #aaa; margin-top:5px;">Mide Intimidad, Pasión y Compromiso.</div>
        </div>
    `;
}

// Validación de los 30 días
async function validarYEmpezarTest(test_id) {
    try {
        const token = sessionStorage.getItem('siga_token');
        const res = await fetch(`/api/analisis/mis-resultados/${test_id}/${usuarioLogueado}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        const text = await res.text();
        let data = {};
        if (text) {
            data = JSON.parse(text);
        }

        if (!data.error && data.fecha) {
            const fechaUltimoTest = new Date(data.fecha);
            const fechaActual = new Date();
            const diasPasados = Math.floor((fechaActual - fechaUltimoTest) / (1000 * 60 * 60 * 24));

            if (diasPasados < 30) {
                alert(`Deben pasar al menos 30 días para volver a evaluar este constructo y evitar sesgos. Te faltan ${30 - diasPasados} días.`);
                return;
            }
        }

        iniciarTest(test_id);
    } catch (err) {
        console.error("Error validando test previo:", err);
        iniciarTest(test_id);
    }
}

async function iniciarTest(test_id) {
    document.getElementById('lista-tests-disponibles').style.display = 'none';
    document.getElementById('contenedor-hacer-test').style.display = 'block';
    document.getElementById('titulo-test-activo').innerText = "Cargando test...";

    try {
        const res = await fetch(`/api/analisis/test/${test_id}`);
        testActual = await res.json();

        document.getElementById('titulo-test-activo').innerText = testActual.titulo;
        document.getElementById('desc-test-activo').innerText = testActual.descripcion;

        let formHtml = '';
        testActual.preguntas.forEach((p, i) => {
            formHtml += `
            <div style="margin-bottom: 15px; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 10px;">
                <p style="margin-bottom: 8px;"><strong>${i + 1}.</strong> ${p.txt}</p>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    ${[1, 2, 3, 4, 5].map(n =>
                        `<label style="background:rgba(0,0,0,0.3); padding:5px 10px; border-radius:5px; cursor:pointer;">
                            <input type="radio" name="preg_${p.id}" value="${n}" data-dim="${p.dim}" required> ${n}
                        </label>`
                    ).join('')}
                </div>
            </div>`;
        });
        document.getElementById('formulario-test-activo').innerHTML = formHtml;
    } catch (err) {
        alert("Error al cargar el test.");
    }
}

function cerrarTest() {
    document.getElementById('contenedor-hacer-test').style.display = 'none';
    document.getElementById('lista-tests-disponibles').style.display = 'grid';
}

async function procesarTest() {
    const form = document.getElementById('formulario-test-activo');
    if (!form.checkValidity()) {
        alert("Por favor, responde todas las preguntas.");
        return;
    }

    const puntajes = {};
    const conteo = {};

    testActual.dimensiones.forEach(d => { puntajes[d] = 0; conteo[d] = 0; });

    const inputs = form.querySelectorAll('input[type="radio"]:checked');
    inputs.forEach(input => {
        const dim = input.getAttribute('data-dim');
        puntajes[dim] += parseInt(input.value, 10);
        conteo[dim]++;
    });

    for (let dim in puntajes) {
        puntajes[dim] = (puntajes[dim] / conteo[dim]).toFixed(2);
    }

    const token = sessionStorage.getItem('siga_token');

    try {
        const peticion = await fetch('/api/analisis/guardar', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ usuario: usuarioLogueado, test_id: testActual.id, puntajes })
        });

        const respuesta = await peticion.json();

        if (!peticion.ok || respuesta.error) {
            alert("Error del servidor: " + (respuesta.error || "No se pudo guardar en la BD."));
            return;
        }

        if (respuesta.misiones_asignadas) {
            alert(`¡Test guardado! SIGy comparó tus resultados con los de tu pareja y les asignó ${respuesta.misiones_asignadas} misiones personalizadas. Próxima evaluación en 30 días.`);
            cerrarTest();
            switchAnalisisTab('nuestros');
        } else {
            alert("¡Test guardado! Cuando tu pareja complete el suyo, SIGy les asignará misiones personalizadas. Próxima evaluación en 30 días.");
            cerrarTest();
            switchAnalisisTab('mis');
        }

    } catch (error) {
        console.error(error);
        alert("Error de conexión: No se pudo contactar al servidor.");
    }
}

async function cargarMisResultados() {
    const container = document.getElementById('mis-resultados-container');
    if (!container) return;

    container.innerHTML = "<p>Procesando perfil individual...</p>";

    try {
        const token = sessionStorage.getItem('siga_token');
        const res = await fetch(`/api/analisis/mis-resultados/sternberg/${usuarioLogueado}`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        const data = await res.json();

        if (data.error) {
            container.innerHTML = `<p>${data.error}</p>`;
            return;
        }

        const pts = typeof data.puntajes_json === 'string' ? JSON.parse(data.puntajes_json) : (data.puntajes_json || {});
        const fecha = new Date(data.fecha).toLocaleDateString('es-BO');

        const obtenerAnalisisCualitativo = (dimension, valor) => {
            const val = parseFloat(valor);
            if (val < 2.50) {
                return {
                    rango: "Bajo",
                    color: "#ff6384",
                    desc: `Nivel crítico en ${dimension}. Indica un déficit percibido en este componente dentro de la dinámica actual. Se recomienda activar misiones específicas de aproximación para evitar el distanciamiento.`
                };
            } else if (val <= 3.90) {
                return {
                    rango: "Moderado",
                    color: "#ffca28",
                    desc: `Nivel estable en ${dimension}. El componente está presente de forma adaptativa, pero muestra vulnerabilidad frente a la habituación o la rutina de la convivencia. Conviene reforzar de forma deliberada.`
                };
            } else {
                return {
                    rango: "Alto",
                    color: "#22d3ee",
                    desc: `Nivel consolidado en ${dimension}. Representa una fortaleza actual en tu percepción de la relación. El objetivo aquí es mantener la tasa de reforzamiento positivo para preservar esta base.`
                };
            }
        };

        let bloquesHtml = `
            <h3 style="margin-bottom:5px;">Análisis de Perfil Individual</h3>
            <p style="color:var(--text-muted); font-size:0.8rem; margin-bottom:20px;">Corte psicométrico: ${fecha}</p>
        `;

        for (let dim in pts) {
            const val = parseFloat(pts[dim]);
            const interpretacion = obtenerAnalisisCualitativo(dim, val);

            bloquesHtml += `
                <div class="card-siga" style="margin-bottom: 15px; padding: 15px; border-left: 4px solid ${interpretacion.color}; background: rgba(30, 20, 45, 0.4);">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <strong style="font-size:1.05rem; color:#fff;">${dim}</strong>
                        <span style="color:${interpretacion.color}; font-weight:bold; font-size:1.1rem;">${val.toFixed(2)} / 5.00</span>
                    </div>
                    <div style="font-size:0.8rem; color:${interpretacion.color}; font-weight:500; margin-top:2px;">Estado: ${interpretacion.rango}</div>
                    <p style="font-size:0.85rem; color:#ddd; margin-top:8px; line-height:1.4;">${interpretacion.desc}</p>
                </div>
            `;
        }

        container.innerHTML = bloquesHtml;

    } catch (err) {
        console.error(err);
        container.innerHTML = "<p style='color:#ff6384;'>Error al procesar la matriz psicométrica individual.</p>";
    }
}

async function cargarNuestrosResultados() {
    const box = document.getElementById('sigy-diagnostico-box');
    if (!box) return;

    box.innerHTML = `<p style="color:#aaa;">SiGy está cruzando ambos Tests de Sternberg...</p>`;

    try {
        const token = sessionStorage.getItem('siga_token');
        const res = await fetch(`/api/analisis/conjunto/sternberg`, {
            method: 'GET',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (!data.ok) {
            box.innerHTML = `
                <p style="color:#fff;"><strong>Análisis pendiente:</strong></p>
                <p style="color:#ddd; margin-top:6px;">${escAnalisis(data.mensaje || data.error || 'SiGy necesita que ambos completen el test para comparar resultados.')}</p>
            `;
            dibujarRadarComparativo(null);
            return;
        }

        const comp = data.comparacion;
        const nombreYo = data.yo.nombre || 'Tú';
        const nombrePareja = data.pareja.nombre || 'Tu pareja';

        const filasComparativa = comp.metricas.map(m => {
            const colorBrecha = m.brecha > 1.2 ? '#ff6384' : m.brecha > 0.6 ? '#ffca28' : '#4ade80';
            const textoBrecha = m.brecha > 1.2 ? `Brecha alta (Δ ${m.brecha.toFixed(2)})` : m.brecha > 0.6 ? `Brecha leve (Δ ${m.brecha.toFixed(2)})` : `Sincronía alta (Δ ${m.brecha.toFixed(2)})`;
            const pctYo = Math.round((m.yo / 5) * 100);
            const pctPareja = Math.round((m.pareja / 5) * 100);

            return `
                <div class="analisis-fila">
                    <div class="analisis-fila-top">
                        <strong>${m.dim}</strong>
                        <span style="color:${colorBrecha};">${textoBrecha}</span>
                    </div>
                    <div class="analisis-barra-linea"><span>${escAnalisis(nombreYo)}</span><div class="analisis-barra"><div style="width:${pctYo}%;background:#22d3ee;"></div></div><b>${m.yo.toFixed(2)}</b></div>
                    <div class="analisis-barra-linea"><span>${escAnalisis(nombrePareja)}</span><div class="analisis-barra"><div style="width:${pctPareja}%;background:#c084fc;"></div></div><b>${m.pareja.toFixed(2)}</b></div>
                    <div class="analisis-promedio">Promedio de la pareja: <strong>${m.promedio.toFixed(2)}</strong> / 5</div>
                </div>
            `;
        }).join('');

        const pendientes = (data.misiones || []).filter(m => m.estado === 'asignada');
        const cumplidas = (data.misiones || []).filter(m => m.estado === 'cumplida');

        const misionesHtml = pendientes.length
            ? pendientes.map(m => `
                <div class="analisis-mision">
                    <div class="analisis-mision-top">
                        <span class="analisis-mision-dim">${escAnalisis(m.dimension)}</span>
                        <span class="analisis-mision-nivel">${escAnalisis(m.categoria || '')} · ${escAnalisis(m.nivel || '')}</span>
                    </div>
                    <div class="analisis-mision-titulo">🎯 ${escAnalisis(m.titulo)}</div>
                    <div class="analisis-mision-motivo">${escAnalisis(m.motivo || '')}</div>
                    <div class="item-actions">
                        <button class="btn btn-sm" onclick="abrirMisionAsignada('${escAnalisis(m.evento_id)}')">Ver misión</button>
                        <button class="btn btn-sm btn-mision-done" onclick="cumplirMisionAsignada('${escAnalisis(m.evento_id)}')">Cumplida 📸</button>
                    </div>
                </div>
            `).join('')
            : '<p style="color:#4ade80;margin-top:8px;">🎉 ¡Cumplieron todas las misiones asignadas! Pueden regenerar nuevas misiones.</p>';

        box.innerHTML = `
            <div style="margin-bottom:16px;">
                <div class="analisis-kicker">Perfil relacional detectado</div>
                <h3 style="color:#fff; font-size:1.15rem; margin:4px 0;">🔺 ${escAnalisis(comp.arquetipo)}</h3>
                <p style="color:#d1d5db; font-size:0.86rem; line-height:1.45;">${escAnalisis(comp.resumen)}</p>
                <p style="color:#aaa; font-size:0.8rem; margin-top:6px;">Sincronía global: <strong style="color:#fff;">${comp.sincronia_global.toFixed(2)} / 5</strong></p>
            </div>

            <div style="margin-bottom:16px;">
                <div class="analisis-kicker" style="color:#aaa;">Comparativa ${escAnalisis(nombreYo)} vs ${escAnalisis(nombrePareja)}</div>
                ${filasComparativa}
            </div>

            <div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
                    <div class="analisis-kicker">
                        Misiones personalizadas asignadas (foco en ${escAnalisis(comp.dimension_mas_baja.dim)}${comp.mayor_brecha.dim !== comp.dimension_mas_baja.dim && comp.mayor_brecha.brecha >= 0.5 ? ' y brecha en ' + escAnalisis(comp.mayor_brecha.dim) : ''})
                    </div>
                    <button class="btn btn-sm" onclick="regenerarMisionesAsignadas()">↻ Regenerar</button>
                </div>
                ${misionesHtml}
                ${cumplidas.length ? `<p style="color:#aaa;font-size:0.8rem;margin-top:10px;">✓ Ya cumplidas: ${cumplidas.map(m => escAnalisis(m.titulo)).join(', ')}</p>` : ''}
            </div>
        `;

        dibujarRadarComparativo({ comp, nombreYo, nombrePareja });
    } catch (err) {
        console.error("Error en análisis conjunto:", err);
        box.innerHTML = `<p style="color:#ff6384;">Error al procesar el análisis conjunto de SiGy.</p>`;
    }
}

function escAnalisis(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Radar simple dibujado en el <canvas> existente (sin librerías externas)
function dibujarRadarComparativo(info) {
    const canvas = document.getElementById('radarChartAnalisis');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const size = 320;
    canvas.width = size;
    canvas.height = size;
    ctx.clearRect(0, 0, size, size);
    if (!info) return;

    const cx = size / 2, cy = size / 2 + 10, r = 110;
    const dims = info.comp.metricas;
    const angulo = i => (-Math.PI / 2) + (i * 2 * Math.PI / dims.length);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    for (let n = 1; n <= 5; n++) {
        ctx.beginPath();
        dims.forEach((_, i) => {
            const x = cx + Math.cos(angulo(i)) * r * n / 5;
            const y = cy + Math.sin(angulo(i)) * r * n / 5;
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();
    }

    ctx.fillStyle = '#ddd';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    dims.forEach((m, i) => {
        ctx.fillText(m.dim, cx + Math.cos(angulo(i)) * (r + 20), cy + Math.sin(angulo(i)) * (r + 20) + 4);
    });

    [['yo', 'rgba(34,211,238,0.30)', '#22d3ee'], ['pareja', 'rgba(192,132,252,0.30)', '#c084fc']].forEach(([k, fill, stroke]) => {
        ctx.beginPath();
        dims.forEach((m, i) => {
            const x = cx + Math.cos(angulo(i)) * r * (m[k] / 5);
            const y = cy + Math.sin(angulo(i)) * r * (m[k] / 5);
            i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('■ ' + info.nombreYo, 8, 16);
    ctx.fillStyle = '#c084fc';
    ctx.fillText('■ ' + info.nombrePareja, 8, 32);
}

async function regenerarMisionesAsignadas() {
    if (!confirm('¿Generar un nuevo set de misiones? Las pendientes se reemplazarán (quedan en el historial).')) return;
    const token = sessionStorage.getItem('siga_token');
    const res = await fetch('/api/analisis/asignar-misiones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ test_id: 'sternberg' })
    });
    const data = await res.json();
    if (!data.ok) {
        alert(data.error || 'No se pudieron regenerar las misiones.');
        return;
    }
    if (typeof toast === 'function') toast('Nuevas misiones asignadas ✨');
    cargarNuestrosResultados();
}

function abrirMisionAsignada(eventoId) {
    if (typeof abrirDetalleEvento === 'function') abrirDetalleEvento(eventoId);
}

function cumplirMisionAsignada(eventoId) {
    if (typeof completarMision === 'function') completarMision(eventoId);
}

function cargarAnalisisPagina() {
    const activa = document.querySelector('#page-analisis .tiempo-tab.active');
    const tab = activa ? activa.id.replace('atab-', '') : 'tests';
    switchAnalisisTab(tab);
}

window.cargarAnalisisPagina = cargarAnalisisPagina;
window.switchAnalisisTab = switchAnalisisTab;
window.regenerarMisionesAsignadas = regenerarMisionesAsignadas;
window.abrirMisionAsignada = abrirMisionAsignada;
window.cumplirMisionAsignada = cumplirMisionAsignada;

document.addEventListener('DOMContentLoaded', () => {
    cargarCatalogoTests();
});