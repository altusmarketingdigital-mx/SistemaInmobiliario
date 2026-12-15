const { neon } = require('@neondatabase/serverless');
const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL || 'postgresql://dummy:dummy@dummy.neon.tech/dummy';
const isNeon = connectionString.includes('neon.tech');

if (isNeon) {
  const sql = neon(connectionString);
  module.exports = {
    query: async (text, params) => {
      // Usar la función query() del driver HTTP y envolver el resultado en { rows }
      // para mantener compatibilidad con el resto del backend.
      const result = await sql.query(text, params || []);
      return { rows: result };
    },
  };
} else {
  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  });
  module.exports = {
    query: (text, params) => pool.query(text, params || []),
  };
}
