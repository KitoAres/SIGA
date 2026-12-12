const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const db = require('../config/db');
const { requireAuth } = require('../middleware/auth');

function generarUuid() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

// Catálogo de Tests con los 45 ítems completos
const testsDisponibles = {
  sternberg: {
    id: 'sternberg',
    titulo: 'Escala Triangular del Amor de Sternberg',
    descripcion: 'Evalúa Intimidad, Pasión y Compromiso. Usa la escala del 1 (Nunca) al 5 (Siempre).',
    dimensiones: ['Intimidad', 'Compromiso', 'Pasión'],
    preguntas: [
      // --- INTIMIDAD (21 ítems) ---
      { id: 1, txt: 'Tengo una relación cariñosa con mi pareja.', dim: 'Intimidad' },
      { id: 2, txt: 'Me comunico bien con mi pareja.', dim: 'Intimidad' },
      { id: 3, txt: 'Apoyo activamente el bienestar de mi pareja.', dim: 'Intimidad' },
      { id: 4, txt: 'Siento que mi pareja me comprende.', dim: 'Intimidad' },
      { id: 5, txt: 'Mi relación con mi pareja es muy romántica.', dim: 'Intimidad' },
      { id: 6, txt: 'Aun en los momentos en que resulta difícil tratar con mi pareja, permanezco comprometido(a) en la relación.', dim: 'Intimidad' },
      { id: 7, txt: 'Permanecería con mi pareja incluso en tiempos difíciles.', dim: 'Intimidad' },
      { id: 8, txt: 'Estoy seguro(a) de mi amor por mi pareja.', dim: 'Intimidad' },
      { id: 9, txt: 'Siento que realmente comprendo a mi pareja.', dim: 'Intimidad' },
      { id: 10, txt: 'Recibo mucho apoyo emocional de mi pareja.', dim: 'Intimidad' },
      { id: 11, txt: 'Puedo contar con mi pareja en momentos de dificultad.', dim: 'Intimidad' },
      { id: 12, txt: 'Tengo una relación agradable con mi pareja.', dim: 'Intimidad' },
      { id: 13, txt: 'Considero mi relación con mi pareja como una buena decisión.', dim: 'Intimidad' },
      { id: 14, txt: 'Mi pareja puede contar conmigo en momentos de dificultad.', dim: 'Intimidad' },
      { id: 15, txt: 'Me siento emocionalmente cercano(a) a mi pareja.', dim: 'Intimidad' },
      { id: 16, txt: 'Doy mucho apoyo emocional a mi pareja.', dim: 'Intimidad' },
      { id: 17, txt: 'Considero sólida mi relación con mi pareja.', dim: 'Intimidad' },
      { id: 18, txt: 'Siento que realmente puedo confiar en mi pareja.', dim: 'Intimidad' },
      { id: 19, txt: 'Comparto información muy personal con mi pareja.', dim: 'Intimidad' },
      { id: 20, txt: 'Confío en la estabilidad de mi relación con mi pareja.', dim: 'Intimidad' },
      { id: 21, txt: 'Valoro a mi pareja mucho dentro de mi vida.', dim: 'Intimidad' },

      // --- COMPROMISO (15 ítems) ---
      { id: 22, txt: 'Prefiero estar con mi pareja antes que con cualquier otra persona.', dim: 'Compromiso' },
      { id: 23, txt: 'No puedo imaginarme que otra persona pueda hacerme tan feliz como mi pareja.', dim: 'Compromiso' },
      { id: 24, txt: 'Planeo continuar mi relación con mi pareja.', dim: 'Compromiso' },
      { id: 25, txt: 'Siempre sentiré un gran compromiso hacia mi pareja.', dim: 'Compromiso' },
      { id: 26, txt: 'No hay nada más importante para mí, que mi relación con mi pareja.', dim: 'Compromiso' },
      { id: 27, txt: 'Estoy dispuesto a entregar y compartir mis bienes con mi pareja.', dim: 'Compromiso' },
      { id: 28, txt: 'No puedo imaginar la vida sin mi pareja.', dim: 'Compromiso' },
      { id: 29, txt: 'Sé que tengo que cuidar de mi pareja.', dim: 'Compromiso' },
      { id: 30, txt: 'Adoro a mi pareja.', dim: 'Compromiso' },
      { id: 31, txt: 'Espero que mi amor por mi pareja se mantenga durante el resto de mi vida.', dim: 'Compromiso' },
      { id: 32, txt: 'No puedo imaginar la ruptura de mi relación con mi pareja.', dim: 'Compromiso' },
      { id: 33, txt: 'Considero mi relación con mi pareja como permanente.', dim: 'Compromiso' },
      { id: 34, txt: 'No podría permitir que algo interfiera en mi compromiso con mi pareja.', dim: 'Compromiso' },
      { id: 35, txt: 'Siento sentido de responsabilidad hacia mi pareja.', dim: 'Compromiso' },
      { id: 36, txt: 'Debido a mi relación con mi pareja, no dejaría que otras personas interfieran entre nosotros.', dim: 'Compromiso' },

      // --- PASIÓN (9 ítems) ---
      { id: 37, txt: 'Existe algo casi «mágico» en mi relación con mi pareja.', dim: 'Pasión' },
      { id: 38, txt: 'Idealizo a mi pareja.', dim: 'Pasión' },
      { id: 39, txt: 'Disfruto especialmente el contacto físico con mi pareja.', dim: 'Pasión' },
      { id: 40, txt: 'Cuando veo películas románticas o leo libros románticos pienso en mi pareja.', dim: 'Pasión' },
      { id: 41, txt: 'Me encuentro pensando en mi pareja frecuentemente en el día.', dim: 'Pasión' },
      { id: 42, txt: 'El solo hecho de ver a mi pareja me excita.', dim: 'Pasión' },
      { id: 43, txt: 'Fantaseo con mi pareja.', dim: 'Pasión' },
      { id: 44, txt: 'Mi relación con mi pareja es muy apasionada.', dim: 'Pasión' },
      { id: 45, txt: 'Encuentro a mi pareja muy atractivo(a).', dim: 'Pasión' }
    ]
  }
};


const { requireAdmin } = require('../middleware/auth');

const DIMENSIONES = ['Intimidad', 'Pasión', 'Compromiso'];
const COOLDOWN_DIAS = 30;

// Categorías del catálogo de misiones que trabajan cada arista del triángulo
const CATEGORIAS_POR_DIMENSION = {
  Intimidad: ['Conexión Profunda', 'Conexión', 'Comunicación'],
  Pasión: ['Romanticismo', 'Intimidad', 'Juego en Pareja'],
  Compromiso: ['Propósito', 'Hábito Diario', 'Comunicación']
};

const OBJETIVO_POR_DIMENSION = {
  Intimidad: 'fortalecer la cercanía emocional, la escucha y la confianza',
  Pasión: 'reavivar la atracción, el romance y la espontaneidad',
  Compromiso: 'consolidar acuerdos, rituales y un proyecto compartido'
};

function rowsDe(result) {
  if (result && Array.isArray(result.rows)) return result.rows;
  if (Array.isArray(result) && Array.isArray(result[0])) return result[0];
  return [];
}

function quitarAcentos(txt) {
  return String(txt || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Acepta tanto el formato nuevo {"Intimidad":"4.71"} como el antiguo {"intimidad": 88} (escala 0-100)
function normalizarPuntajes(puntajesJson) {
  let crudo = puntajesJson;
  if (typeof crudo === 'string') {
    try { crudo = JSON.parse(crudo); } catch { crudo = {}; }
  }
  const salida = {};
  DIMENSIONES.forEach(dim => {
    const clave = Object.keys(crudo || {}).find(k => quitarAcentos(k) === quitarAcentos(dim));
    let valor = clave !== undefined ? parseFloat(crudo[clave]) : NaN;
    if (!Number.isFinite(valor)) valor = null;
    else if (valor > 5) valor = valor / 20; // escala 0-100 → 0-5
    if (valor !== null) valor = Math.max(0, Math.min(5, Number(valor.toFixed(2))));
    salida[dim] = valor;
  });
  return salida;
}

function claveDePareja(a, b) {
  return [String(a), String(b)].sort().join('|');
}

async function obtenerParejaActiva(usuarioId) {
  const r = await db.query(
    `SELECT p.id, COALESCE(p.display_name, p.nombre, p.usuario) AS nombre
     FROM usuarios u
     JOIN usuarios p ON p.id = u.pareja_id
     WHERE u.id = $1 AND p.activo = 1 AND p.eliminado_en IS NULL`,
    [usuarioId]
  );
  return rowsDe(r)[0] || null;
}

async function ultimoResultado(usuarioId, testId) {
  const r = await db.query(
    `SELECT r.id, r.usuario_id, r.puntajes_json, r.fecha,
            COALESCE(u.display_name, u.nombre, u.usuario) AS nombre
     FROM siga_test_resultados r
     JOIN usuarios u ON u.id = r.usuario_id
     WHERE r.usuario_id = $1 AND r.test_id = $2
     ORDER BY r.fecha DESC
     LIMIT 1`,
    [usuarioId, testId]
  );
  const row = rowsDe(r)[0];
  if (!row) return null;
  return { ...row, puntajes: normalizarPuntajes(row.puntajes_json) };
}

function compararResultados(yo, pareja) {
  const metricas = DIMENSIONES.map(dim => {
    const v1 = yo.puntajes[dim] ?? 0;
    const v2 = pareja.puntajes[dim] ?? 0;
    return {
      dim,
      yo: Number(v1.toFixed(2)),
      pareja: Number(v2.toFixed(2)),
      promedio: Number(((v1 + v2) / 2).toFixed(2)),
      brecha: Number(Math.abs(v1 - v2).toFixed(2))
    };
  });

  const alta = d => metricas.find(m => m.dim === d).promedio >= 3.8;
  const [aI, aP, aC] = [alta('Intimidad'), alta('Pasión'), alta('Compromiso')];

  let arquetipo = 'Amor en Construcción';
  let resumen = 'Existen bases activas, pero al menos una arista del triángulo requiere refuerzo deliberado para consolidar el equilibrio.';
  if (aI && aP && aC) {
    arquetipo = 'Amor Consumado (Equilibrio Triangular)';
    resumen = 'Ambos perciben altos niveles de cercanía emocional, atracción y proyecto compartido. Es el perfil más completo de la teoría de Sternberg.';
  } else if (aI && aC && !aP) {
    arquetipo = 'Amor Compañero';
    resumen = 'Tienen una amistad profunda y compromiso sólido, pero la rutina puede estar reduciendo la espontaneidad o el factor sorpresa.';
  } else if (aI && aP && !aC) {
    arquetipo = 'Amor Romántico';
    resumen = 'Hay mucha conexión emocional y química, pero conviene aterrizar acuerdos o proyección a mediano plazo.';
  } else if (aP && aC && !aI) {
    arquetipo = 'Amor Fatuo';
    resumen = 'Existe atracción y decisión de estar juntos, pero falta fortalecer la escucha profunda y la vulnerabilidad cotidiana.';
  } else if (aI && !aP && !aC) {
    arquetipo = 'Cariño';
    resumen = 'Predomina la cercanía emocional. Pasión y compromiso necesitan espacios propios para crecer.';
  } else if (aP && !aI && !aC) {
    arquetipo = 'Encaprichamiento';
    resumen = 'La atracción es el motor principal. Conviene construir confianza y acuerdos que la sostengan.';
  } else if (aC && !aI && !aP) {
    arquetipo = 'Amor Vacío';
    resumen = 'Hay decisión de estar juntos, pero la cercanía y la chispa piden atención prioritaria.';
  }

  const porPromedio = [...metricas].sort((a, b) => a.promedio - b.promedio);
  const porBrecha = [...metricas].sort((a, b) => b.brecha - a.brecha);

  return {
    metricas,
    arquetipo,
    resumen,
    dimension_mas_baja: porPromedio[0],
    mayor_brecha: porBrecha[0],
    sincronia_global: Number((5 - metricas.reduce((acc, m) => acc + m.brecha, 0) / metricas.length).toFixed(2))
  };
}

function nivelesPreferidos(promedio) {
  if (promedio < 2.5) return ['facil', 'medio', 'dificil', 'hardcore'];
  if (promedio < 3.9) return ['medio', 'facil', 'dificil', 'hardcore'];
  return ['dificil', 'medio', 'facil', 'hardcore'];
}

// Elige misiones del catálogo según la comparación de ambos tests
async function elegirMisiones(comparacion, parejaClave, yo, pareja) {
  const objetivos = [];
  const baja = comparacion.dimension_mas_baja;
  const brecha = comparacion.mayor_brecha;

  objetivos.push({
    metrica: baja,
    cantidad: 2,
    motivo: `${baja.dim} es su arista más baja (promedio ${baja.promedio.toFixed(2)}/5 · ${yo.nombre} ${baja.yo.toFixed(2)} · ${pareja.nombre} ${baja.pareja.toFixed(2)}). Esta misión busca ${OBJETIVO_POR_DIMENSION[baja.dim]}.`
  });

  if (brecha.dim !== baja.dim && brecha.brecha >= 0.5) {
    const masBajo = brecha.yo < brecha.pareja ? yo.nombre : pareja.nombre;
    objetivos.push({
      metrica: brecha,
      cantidad: 1,
      motivo: `Hay una diferencia de ${brecha.brecha.toFixed(2)} puntos en ${brecha.dim} (${yo.nombre} ${brecha.yo.toFixed(2)} · ${pareja.nombre} ${brecha.pareja.toFixed(2)}): ${masBajo} lo percibe más bajo. Esta misión ayuda a sincronizar sus percepciones.`
    });
  } else {
    const segunda = [...comparacion.metricas].sort((a, b) => a.promedio - b.promedio)[1];
    objetivos.push({
      metrica: segunda,
      cantidad: 1,
      motivo: `${segunda.dim} está en ${segunda.promedio.toFixed(2)}/5. Misión de mantenimiento para ${OBJETIVO_POR_DIMENSION[segunda.dim]}.`
    });
  }

  const catalogo = rowsDe(await db.query(
    `SELECT e.id, e.titulo, e.categoria, e.nivel, e.tipo,
            (SELECT COUNT(*) FROM misiones_completadas mc
              WHERE mc.evento_id = e.id AND mc.eliminado_en IS NULL
                AND (mc.usuario_id = $1 OR mc.usuario_id = $2)) AS veces
     FROM eventos_preguntas e
     WHERE e.activo = 1`,
    [yo.usuario_id, pareja.usuario_id]
  ));

  const usados = new Set();
  const elegidas = [];

  objetivos.forEach((obj, idxObj) => {
    const categorias = CATEGORIAS_POR_DIMENSION[obj.metrica.dim];
    const niveles = nivelesPreferidos(obj.metrica.promedio);

    const candidatos = catalogo
      .filter(m => !usados.has(m.id))
      .map(m => {
        const idxCat = categorias.indexOf(m.categoria);
        const idxNivel = niveles.indexOf(m.nivel);
        const puntaje =
          (idxCat === -1 ? 100 : idxCat * 3) +
          (idxNivel === -1 ? 4 : idxNivel * 2) +
          Number(m.veces || 0) * 5;
        return { ...m, puntaje };
      })
      .sort((a, b) => a.puntaje - b.puntaje || String(a.titulo).localeCompare(String(b.titulo)));

    candidatos.slice(0, obj.cantidad).forEach(m => {
      usados.add(m.id);
      elegidas.push({
        evento_id: m.id,
        titulo: m.titulo,
        categoria: m.categoria,
        nivel: m.nivel,
        dimension: obj.metrica.dim,
        motivo: obj.motivo,
        prioridad: idxObj + 1
      });
    });
  });

  return elegidas;
}

async function misionesAsignadas(parejaClave) {
  return rowsDe(await db.query(
    `SELECT ma.id, ma.evento_id, ma.dimension, ma.motivo, ma.prioridad, ma.estado, ma.creado_en, ma.cumplida_en,
            ma.resultado_a_id, ma.resultado_b_id,
            e.titulo, e.categoria, e.nivel, e.tipo, e.duracion, e.descripcion
     FROM misiones_asignadas ma
     JOIN eventos_preguntas e ON e.id = ma.evento_id
     WHERE ma.pareja_clave = $1
       AND ma.estado IN ('asignada', 'cumplida')
       AND ma.eliminado_en IS NULL
     ORDER BY CASE ma.estado WHEN 'asignada' THEN 0 ELSE 1 END, ma.prioridad ASC, ma.creado_en DESC
     LIMIT 12`,
    [parejaClave]
  ));
}

// Asigna (o reutiliza) las misiones personalizadas para la pareja
async function asignarMisiones({ usuarioId, testId = 'sternberg', forzar = false }) {
  const pareja = await obtenerParejaActiva(usuarioId);
  if (!pareja) return { ok: false, motivo: 'sin_pareja' };

  const yo = await ultimoResultado(usuarioId, testId);
  const otro = await ultimoResultado(pareja.id, testId);
  if (!yo || !otro) return { ok: false, motivo: 'faltan_tests', yo: !!yo, pareja: !!otro };

  const parejaClave = claveDePareja(usuarioId, pareja.id);
  const [a, b] = [String(usuarioId), String(pareja.id)].sort();
  const resA = a === String(usuarioId) ? yo.id : otro.id;
  const resB = a === String(usuarioId) ? otro.id : yo.id;

  const comparacion = compararResultados(yo, otro);

  const vigentes = rowsDe(await db.query(
    `SELECT id FROM misiones_asignadas
     WHERE pareja_clave = $1 AND resultado_a_id = $2 AND resultado_b_id = $3
       AND estado IN ('asignada', 'cumplida') AND eliminado_en IS NULL
     LIMIT 1`,
    [parejaClave, resA, resB]
  ));

  let nuevas = false;
  if (!vigentes.length || forzar) {
    const elegidas = await elegirMisiones(comparacion, parejaClave, yo, otro);

    // Las asignaciones anteriores no se borran: quedan como "reemplazada"
    await db.query(
      `UPDATE misiones_asignadas SET estado = 'reemplazada'
       WHERE pareja_clave = $1 AND estado = 'asignada' AND eliminado_en IS NULL`,
      [parejaClave]
    );

    for (const m of elegidas) {
      await db.query(
        `INSERT INTO misiones_asignadas
          (id, pareja_clave, usuario_a, usuario_b, evento_id, dimension, motivo, prioridad, origen, resultado_a_id, resultado_b_id, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'sternberg', $9, $10, 'asignada')`,
        [generarUuid(), parejaClave, a, b, m.evento_id, m.dimension, m.motivo, m.prioridad, resA, resB]
      );
    }
    nuevas = true;
  }

  return {
    ok: true,
    nuevas,
    comparacion,
    yo: { usuario_id: yo.usuario_id, nombre: yo.nombre, fecha: yo.fecha, puntajes: yo.puntajes },
    pareja: { usuario_id: otro.usuario_id, nombre: otro.nombre, fecha: otro.fecha, puntajes: otro.puntajes },
    misiones: await misionesAsignadas(parejaClave)
  };
}

// ── RUTAS ─────────────────────────────────────────────────────

// Obtener un test para mostrarlo en el frontend
router.get('/test/:id', (req, res) => {
  const test = testsDisponibles[req.params.id];
  if (test) res.json(test);
  else res.status(404).json({ error: 'Test no encontrado' });
});

// Guardar resultados (valida dimensiones, rango 1-5 y cooldown de 30 días)
router.post('/guardar', requireAuth, async (req, res) => {
  const { test_id, puntajes } = req.body || {};
  const usuario_id = req.user.id;

  if (!testsDisponibles[test_id]) {
    return res.status(400).json({ error: 'Test no válido.' });
  }

  const normalizados = normalizarPuntajes(puntajes || {});
  const faltante = DIMENSIONES.find(d => normalizados[d] === null || normalizados[d] < 1 || normalizados[d] > 5);
  if (faltante) {
    return res.status(400).json({ error: `El puntaje de ${faltante} debe estar entre 1 y 5. Responde todas las preguntas.` });
  }

  try {
    const previo = await ultimoResultado(usuario_id, test_id);
    if (previo && previo.fecha) {
      const dias = Math.floor((Date.now() - new Date(previo.fecha).getTime()) / 86400000);
      if (dias < COOLDOWN_DIAS) {
        return res.status(429).json({ error: `Deben pasar ${COOLDOWN_DIAS} días entre evaluaciones. Te faltan ${COOLDOWN_DIAS - dias} días.` });
      }
    }

    const id = generarUuid();
    const puntajesTexto = {};
    DIMENSIONES.forEach(d => { puntajesTexto[d] = normalizados[d].toFixed(2); });

    await db.query(
      `INSERT INTO siga_test_resultados (id, usuario_id, usuario, test_id, puntajes_json)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, usuario_id, req.user.usuario || 'usuario', test_id, JSON.stringify(puntajesTexto)]
    );

    // Si la pareja ya hizo el test, se asignan de inmediato misiones personalizadas
    let asignacion = null;
    try {
      asignacion = await asignarMisiones({ usuarioId: usuario_id, testId: test_id, forzar: true });
    } catch (e) {
      console.warn('No se pudieron asignar misiones tras guardar test:', e.message);
    }

    res.json({
      success: true,
      id,
      message: 'Resultados guardados con éxito',
      misiones_asignadas: asignacion && asignacion.ok ? asignacion.misiones.length : 0
    });
  } catch (error) {
    console.error('Error al guardar test:', error);
    res.status(500).json({ error: error.message });
  }
});

// Comparación de ambos miembros + misiones personalizadas
router.get('/conjunto/:test_id', requireAuth, async (req, res) => {
  try {
    const resultado = await asignarMisiones({ usuarioId: req.user.id, testId: req.params.test_id });

    if (!resultado.ok) {
      const mensajes = {
        sin_pareja: 'Necesitas estar vinculado con tu pareja para ver el análisis conjunto.',
        faltan_tests: resultado.yo
          ? 'Tu pareja aún no completó el test. Cuando lo haga, SIGy cruzará ambos resultados.'
          : 'Primero completa tu test para poder comparar resultados.'
      };
      return res.json({ ok: false, motivo: resultado.motivo, mensaje: mensajes[resultado.motivo], resultados: [] });
    }

    res.json({
      ok: true,
      ...resultado,
      // compatibilidad con el formato anterior
      resultados: [
        { usuario_id: resultado.yo.usuario_id, nombre: resultado.yo.nombre, puntajes_json: resultado.yo.puntajes, fecha: resultado.yo.fecha },
        { usuario_id: resultado.pareja.usuario_id, nombre: resultado.pareja.nombre, puntajes_json: resultado.pareja.puntajes, fecha: resultado.pareja.fecha }
      ]
    });
  } catch (error) {
    console.error('Error al obtener análisis:', error);
    res.status(500).json({ ok: false, error: 'Error al cargar los datos conjuntos: ' + error.message });
  }
});

// Regenerar misiones personalizadas manualmente
router.post('/asignar-misiones', requireAuth, async (req, res) => {
  try {
    const resultado = await asignarMisiones({ usuarioId: req.user.id, testId: (req.body && req.body.test_id) || 'sternberg', forzar: true });
    if (!resultado.ok) {
      return res.status(400).json({ ok: false, error: resultado.motivo === 'sin_pareja' ? 'Necesitas estar vinculado con tu pareja.' : 'Ambos deben completar el test primero.' });
    }
    res.json({ ok: true, misiones: resultado.misiones, comparacion: resultado.comparacion });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Misiones asignadas vigentes de la pareja (para mostrarlas en Misiones SIGA)
router.get('/misiones-asignadas', requireAuth, async (req, res) => {
  try {
    const pareja = await obtenerParejaActiva(req.user.id);
    if (!pareja) return res.json({ ok: true, misiones: [] });
    const misiones = await misionesAsignadas(claveDePareja(req.user.id, pareja.id));
    res.json({ ok: true, misiones });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

// Obtener mis resultados y validar fecha del último test
router.get('/mis-resultados/:test_id/:usuario_ignorado', requireAuth, async (req, res) => {
  try {
    const row = await ultimoResultado(req.user.id, req.params.test_id);
    if (row) {
      res.json({ puntajes_json: row.puntajes, fecha: row.fecha });
    } else {
      res.json({ error: 'No hay tests previos' });
    }
  } catch (error) {
    console.error('Error al obtener mis resultados:', error);
    res.status(500).json({ error: 'Error en BD' });
  }
});

// Historial completo de tests (solo administrador)
router.get('/admin/historial', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT r.id, r.usuario_id, r.test_id, r.puntajes_json, r.fecha,
             COALESCE(u.display_name, u.nombre, u.usuario, 'Usuario') AS usuario_nombre
      FROM siga_test_resultados r
      LEFT JOIN usuarios u ON u.id = r.usuario_id
      ORDER BY r.fecha DESC
    `);
    res.json(rowsDe(result).map(r => ({ ...r, puntajes_json: normalizarPuntajes(r.puntajes_json) })));
  } catch (error) {
    console.error('Error al cargar historial admin:', error);
    res.status(500).json({ error: 'Error al obtener los datos de administración.' });
  }
});

module.exports = router;
module.exports.normalizarPuntajes = normalizarPuntajes;
module.exports.compararResultados = compararResultados;
