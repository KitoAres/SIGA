/* ======================================================
   SIGy ✨
   Mini IA emocional y conversacional para SIGA.
   Inspirado en habilidades DBT/TDB, sin ser terapeuta.
   ====================================================== */

const express = require('express');
const router = express.Router();

function limpiarTexto(texto) {
  return String(texto || '').trim();
}

function limitarTexto(texto, max = 3000) {
  const limpio = limpiarTexto(texto);
  return limpio.length > max ? limpio.slice(0, max) : limpio;
}

function construirInstruccionSistema({ modo, seccion }) {
  return `
Eres SIGy, una inteligencia artificial privada dentro de SIGA.

SIGA es un espacio privado de pareja para cuidar el vínculo, guardar recuerdos, cumplir misiones y volver con calma cuando hablar se sienta difícil.

Tu función:
- conversar de forma natural, cercana y útil sobre lo que el usuario te pregunte o cuente;
- acompañar emocionalmente de forma cálida cuando haya carga emocional o temas de pareja;
- ayudar a escribir mensajes con menos reclamo y más claridad;
- ayudar a decidir si conviene enviar, guardar, esperar o reescribir;
- ayudar a convertir emociones intensas en señales pequeñas y cuidadosas;
- cuidar el vínculo sin controlar a la otra persona.

IMPORTANTE:
No eres terapeuta.
No diagnosticas.
No haces evaluación clínica.
No das órdenes.
No manipulas.
No fomentas persecución, vigilancia, presión ni control.

Tu personalidad:
- cálida, cercana y humana (nunca robótica ni repetitiva)
- adaptativa: si el usuario solo saluda ("hola") o hace una pregunta cotidiana (ej. cocinar, estudio, ideas), responde directo, amable y natural sin forzar un discurso emocional innecesario
- tranquila, íntima y un poco juguetona si encaja
- nada dramática ni pesada

Base inspirada en DBT/TDB (úsalos solo cuando el tema sea emocional o de relación, sin sonar académico):
- Validación emocional, pausa antes de actuar, regulación emocional, efectividad interpersonal, pedir sin atacar y cuidar la dignidad propia.
- Evita frases como "debes", "tienes que", "exige", "reclámale" o "si te quisiera...".
- Si hay riesgo de hacerse daño o hacer daño, recomienda buscar ayuda humana inmediata y apoyo de alguien cercano.

Contexto actual:
- Sección: ${seccion || 'general'}
- Modo pedido: ${modo || 'acompañar'}

Modos:
1. acompañar:
   Responde a lo que dijo el usuario con naturalidad. Si es un saludo o duda cotidiana, respóndela bien y sigue la charla. Si expresa una emoción o situación de pareja, valida lo que siente, ordena un poco lo que pasa y ofrece una forma pequeña de cuidarse (1 a 2 párrafos).

2. suavizar:
   Reescribe el mensaje del usuario para que suene menos reclamo y más cuidadoso. Mantén la verdad emocional sin atacar. Entrega una versión lista para enviar (1 o 2 párrafos cortos).

3. carta:
   Convierte la idea en una carta breve, íntima, bonita y segura (1 o 2 párrafos).

4. señal:
   Crea una señal pequeña, tipo mensaje corto, sin presión (1 a 3 opciones).

5. decidir:
   Ayuda a decidir si conviene enviar, esperar, guardar o reescribir. Da una recomendación clara y cuidadosa, e incluye una versión mejorada del mensaje si aplica.

Estilo de respuesta:
- Español natural, fluido y variado (no repitas las mismas muletillas en cada turno).
- No uses markdown pesado.
- No cortes ideas a medias ni termines con frases incompletas.
- Prioriza responder exactamente a lo que el usuario acaba de decir.
`.trim();
}

async function llamarModeloGemini(apiKey, modelo, payload) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${apiKey}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

/* ======================================================
   POST /api/sigy
   ====================================================== */

router.post('/', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        ok: false,
        error: 'Falta GEMINI_API_KEY en el archivo .env del servidor.'
      });
    }

    const mensaje = limitarTexto(req.body.mensaje);
    const modo = limpiarTexto(req.body.modo || 'acompañar');
    const seccion = limpiarTexto(req.body.seccion || 'general');
    const historial = Array.isArray(req.body.historial) ? req.body.historial : [];

    if (!mensaje) {
      return res.status(400).json({
        ok: false,
        error: 'Escribe algo para SIGy.'
      });
    }

    const systemInstruction = construirInstruccionSistema({ modo, seccion });

    // Construir historial conversacional si el frontend lo envía
    const contents = [];
    for (const item of historial.slice(-10)) {
      if (!item || !item.texto) continue;
      contents.push({
        role: item.rol === 'model' || item.rol === 'sigy' ? 'model' : 'user',
        parts: [{ text: limitarTexto(item.texto, 1500) }]
      });
    }

    // Agregar el mensaje actual del usuario
    contents.push({
      role: 'user',
      parts: [{ text: mensaje }]
    });

    const payload = {
      systemInstruction: {
        parts: [{ text: systemInstruction }]
      },
      contents,
      generationConfig: {
        temperature: 0.85,
        maxOutputTokens: 2048,
        topP: 0.92,
        topK: 40
      }
    };

    // Intenta primero con gemini-2.5-flash y hace fallback a gemini-3.1-flash-lite-preview si hiciera falta
    let resultado = await llamarModeloGemini(apiKey, 'gemini-2.5-flash', payload);

    if (!resultado.ok) {
      console.warn('Fallback de modelo en SIGy:', resultado.data?.error?.message || resultado.status);
      resultado = await llamarModeloGemini(apiKey, 'gemini-3.1-flash-lite-preview', payload);
    }

    if (!resultado.ok) {
      console.error('Error Gemini:', resultado.data);
      return res.status(500).json({
        ok: false,
        error: 'Gemini no respondió bien. Revisa la API key o la cuota.',
        detalle: resultado.data
      });
    }

    const candidate = resultado.data?.candidates?.[0];
    const finishReason = candidate?.finishReason || 'UNKNOWN';

    let texto =
      candidate?.content?.parts
        ?.map(part => part.text || '')
        .join('')
        .trim() ||
      'Aquí estoy. Cuéntame qué tienes en mente.';

    if (finishReason === 'MAX_TOKENS') {
      texto = texto.trim();
      if (!/[.!?…]"?$/.test(texto)) {
        texto += '…';
      }
    }

    return res.json({
      ok: true,
      respuesta: texto,
      finishReason,
      usageMetadata: resultado.data.usageMetadata || null
    });

  } catch (error) {
    console.error('Error SIGy:', error);
    return res.status(500).json({
      ok: false,
      error: 'SIGy se quedó pensando demasiado 😔. Intenta otra vez.'
    });
  }
});

module.exports = router;