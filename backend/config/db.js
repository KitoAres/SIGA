/* ======================================================
   SIGA — config/db.js
   Conexión a PostgreSQL (Supabase) con el driver `pg`.

   Incluye una capa de compatibilidad para que las rutas
   puedan seguir usando cualquiera de estas formas:
     const [rows] = await pool.query(sql, params)
     const result = await pool.query(sql, params); result.rows
     const conn = await pool.getConnection(); conn.beginTransaction() ...
   y placeholders `?` o `$1, $2...` indistintamente.
   ====================================================== */
const { Pool, types } = require('pg');
require('dotenv').config();

// BIGINT (COUNT, SUM) y NUMERIC como números, DATE como texto 'YYYY-MM-DD'
types.setTypeParser(20, v => (v === null ? null : parseInt(v, 10)));
types.setTypeParser(1700, v => (v === null ? null : parseFloat(v)));
types.setTypeParser(1082, v => v);

const tzRaw = String(process.env.TZ_SIGA || 'America/La_Paz').trim();
const ZONA_HORARIA = /^[A-Za-z0-9_\/+-]+$/.test(tzRaw) ? tzRaw : 'America/La_Paz';
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.warn('⚠️ Falta DATABASE_URL en el archivo .env (cadena de conexión de Supabase).');
}

// SSL obligatorio en Supabase; se puede desactivar para un PostgreSQL local con DB_SSL=false
const usarSSL = process.env.DB_SSL !== 'false' && !/localhost|127\.0\.0\.1|host=\//.test(connectionString || '');

const pool = new Pool({
  connectionString,
  ssl: usarSSL ? { rejectUnauthorized: false } : false,
  max: Number(process.env.DB_POOL_MAX || 6),
  idleTimeoutMillis: 15000,
  connectionTimeoutMillis: 8000,
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000
});

// Configura la zona horaria una sola vez por conexión ANTES de ejecutar consultas
// (evita el aviso "Calling client.query() when the client is already executing a query")
const rawConnect = pool.connect.bind(pool);
pool.connect = function (cb) {
  if (typeof cb === 'function') {
    return rawConnect((err, client, done) => {
      if (err || !client) return cb(err, client, done);
      if (client._tzConfigured) return cb(null, client, done);
      client._tzConfigured = true;
      client.query(`SET TIME ZONE '${ZONA_HORARIA}'`, () => {
        cb(null, client, done);
      });
    });
  }

  return rawConnect().then(async (client) => {
    if (!client._tzConfigured) {
      client._tzConfigured = true;
      await client.query(`SET TIME ZONE '${ZONA_HORARIA}'`).catch(() => {});
    }
    return client;
  });
};

pool.on('error', err => {
  console.error('Error inesperado en el pool de PostgreSQL:', err.message);
});

// `?` → `$1, $2...` (si la consulta ya usa $n, se respeta tal cual)
function traducirPlaceholders(sql) {
  if (/\$\d+/.test(sql)) return sql;
  let i = 0;
  return sql.replace(/\?/g, () => `$${++i}`);
}

// En PostgreSQL no existe insertId: se agrega RETURNING a los INSERT
function agregarReturning(sql) {
  if (!/^\s*INSERT\s/i.test(sql) || /\bRETURNING\b/i.test(sql)) return sql;
  const limpio = sql.replace(/;\s*$/, '');
  // No devolver la foto completa (base64) de las evidencias
  return /misiones_evidencias/i.test(limpio) ? `${limpio} RETURNING id` : `${limpio} RETURNING *`;
}

function adaptarResultado(res) {
  const filas = res.rows || [];
  if (res.command === 'SELECT' || res.command === 'SHOW') {
    const resultado = [filas, res.fields];
    resultado.rows = filas;
    resultado.rowCount = filas.length;
    return resultado;
  }

  const afectados = res.rowCount || 0;
  const header = {
    affectedRows: afectados,
    rowCount: afectados,
    insertId: filas[0] && filas[0].id !== undefined ? filas[0].id : undefined,
    rows: filas
  };
  const resultado = [header, res.fields];
  resultado.rows = filas;
  resultado.rowCount = afectados;
  resultado.affectedRows = afectados;
  resultado.insertId = header.insertId;
  return resultado;
}

async function ejecutar(cliente, sql, params) {
  const sqlFinal = agregarReturning(traducirPlaceholders(String(sql)));
  const res = await cliente.query(sqlFinal, Array.isArray(params) ? params : []);
  return adaptarResultado(res);
}

const db = {
  query: (sql, params) => ejecutar(pool, sql, params),

  // Transacciones (compatible con el estilo mysql2 usado en las rutas)
  getConnection: async () => {
    const client = await pool.connect();
    let cola = Promise.resolve();

    const encolar = (fn) => {
      const siguiente = cola.then(fn, fn);
      cola = siguiente.catch(() => {});
      return siguiente;
    };

    return {
      query: (sql, params) => encolar(() => {
        const s = String(sql).trim().toUpperCase();
        if (s === 'BEGIN' || s === 'COMMIT' || s === 'ROLLBACK') return client.query(s);
        return ejecutar(client, sql, params);
      }),
      beginTransaction: () => encolar(() => client.query('BEGIN')),
      commit: () => encolar(() => client.query('COMMIT')),
      rollback: () => encolar(() => client.query('ROLLBACK')),
      release: () => client.release()
    };
  },

  end: () => pool.end(),
  pool
};

db.connect = db.getConnection;

module.exports = db;
