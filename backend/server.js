require('dotenv').config();

const express = require('express');
const cors = require('cors');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const app = express();

app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false
}));

// CORS: SIGA es una app privada para dos personas.
const ORIGENES_PERMITIDOS = [
  'https://siga-plai.vercel.app'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);

    const permitido =
      ORIGENES_PERMITIDOS.includes(origin) ||
      origin.includes('localhost') ||
      /^https:\/\/siga-[a-z0-9\-]+-[a-z0-9]+\.vercel\.app$/.test(origin);

    if (permitido) return callback(null, true);

    return callback(new Error(`CORS: origen no permitido → ${origin}`));
  },
  credentials: true
}));

// 8mb: permite subir la foto de evidencia de misiones (comprimida en el navegador)
app.use(express.json({ limit: '8mb' }));

// 1. Servir archivos estáticos ANTES del rateLimit para que nunca bloquee CSS/JS
const publicPath = path.join(__dirname, 'public');
app.use(express.static(publicPath));

// 2. Aplicar rateLimit solo a /api y con margen amplio para desarrollo
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 2000,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Demasiadas peticiones, espera un momento.' }
}));

// Ruta para probar si el backend está vivo
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    mensaje: 'SIGA backend vivo 💜',
    env: process.env.NODE_ENV || 'sin NODE_ENV',
    tieneDB: !!process.env.DATABASE_URL,
    tieneJWT: !!process.env.JWT_SECRET
  });
});

/* ======================================================
   RUTAS API SIGA
   ====================================================== */

const cartasRouter = require('./routes/cartas');

app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/recuerdos', require('./routes/recuerdos'));
app.use('/api/citas', require('./routes/citas'));
app.use('/api/playlist', require('./routes/playlist'));
app.use('/api/razones', require('./routes/razones'));
app.use('/api/promesas', require('./routes/promesas'));
app.use('/api/carta', cartasRouter);
app.use('/api/cartas', cartasRouter);
app.use('/api/tiempo', require('./routes/tiempo'));
app.use('/api/calma', require('./routes/calma'));
app.use('/api/cajita', require('./routes/cajita'));
app.use('/api/eventos', require('./routes/eventos'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/puntos', require('./routes/puntos'));
app.use('/api/espacio', require('./routes/espacio'));
app.use('/api/sigy', require('./routes/sigy'));
app.use('/api/analisis', require('./routes/analisis'));
app.use('/api/denuncias', require('./routes/denuncias'));

// Evitar que rutas /api no encontradas devuelvan HTML (compatible con Express 4 y 5)
app.use('/api', (req, res) => {
  res.status(404).json({ ok: false, error: 'Ruta API no encontrada' });
});

app.get('/', (req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

// Fallback SPA sin comodín '*' (compatible con Express 4 y 5)
app.use((req, res) => {
  res.sendFile(path.join(publicPath, 'index.html'));
});

// Manejador global de errores en formato JSON
app.use((err, req, res, next) => {
  console.error('Error en servidor SIGA:', err.message);
  const status = err.message && err.message.startsWith('CORS:') ? 403 : (err.status || 500);
  res.status(status).json({ ok: false, error: err.message || 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`💜 SIGA corriendo en puerto ${PORT}`);
  });
}

module.exports = app;
