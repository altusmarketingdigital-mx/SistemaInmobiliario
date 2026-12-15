const { neon } = require('@neondatabase/serverless');
const { Pool } = require('pg');
require('dotenv').config();

const connectionString = process.env.DATABASE_URL || 'postgresql://dummy:dummy@dummy.neon.tech/dummy';
const isNeon = connectionString.includes('neon.tech');

if (isNeon) {
  const sql = neon(connectionString);
  const query = async (text, params) => {
    const result = await sql.query(text, params || []);
    return { rows: result };
  };
  module.exports = {
    query,
    withTransaction: async (fn) => fn({ query }),
  };
} else {
  const pool = new Pool({
    connectionString,
    ssl: connectionString.includes('localhost') ? false : { rejectUnauthorized: false },
  });
  module.exports = {
    query: (text, params) => pool.query(text, params || []),
    withTransaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const res = await fn(client);
        await client.query('COMMIT');
        return res;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    },
  };
}
