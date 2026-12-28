const { query } = require('../config/database');

const PUBLIC_COLUMNS = 'id, name, email, role, created_at';

exports.findByEmail = async (email) => {
  const { rows } = await query(
    'SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = $1',
    [email]
  );
  return rows[0] || null;
};

exports.findById = async (id) => {
  const { rows } = await query(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = $1`, [id]);
  return rows[0] || null;
};

exports.create = async ({ name, email, passwordHash, role = 'user' }) => {
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING ${PUBLIC_COLUMNS}`,
    [name, email, passwordHash, role]
  );
  return rows[0];
};

exports.list = async () => {
  const { rows } = await query(`SELECT ${PUBLIC_COLUMNS} FROM users ORDER BY id`);
  return rows;
};

exports.updateProfile = async (id, { name, email }) => {
  const { rows } = await query(
    `UPDATE users SET name = $2, email = $3 WHERE id = $1 RETURNING ${PUBLIC_COLUMNS}`,
    [id, name, email]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id]);
  return rowCount > 0;
};
