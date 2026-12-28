const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = require('./src/app');
const { pool } = require('./src/config/database');

const PORT = process.env.PORT || 3000;

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    console.error('\n✖ JWT_SECRET is missing or too short. Set a long random value in backend/.env\n');
    process.exit(1);
  }

  try {
    await pool.query('SELECT 1');
  } catch (err) {
    const reason = err.message || err.code || (err.errors && err.errors[0] && err.errors[0].message) || 'unknown error';
    console.error('\n✖ Could not connect to PostgreSQL.');
    console.error('  Check DATABASE_URL in backend/.env and make sure PostgreSQL is running.');
    console.error(`  Reason: ${reason}\n`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`✔ Bookvent is running at http://localhost:${PORT}`);
  });

  const shutdown = () => server.close(() => pool.end().then(() => process.exit(0)));
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
