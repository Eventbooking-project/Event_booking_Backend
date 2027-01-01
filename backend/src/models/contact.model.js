const { query } = require('../config/database');

const COLUMNS = 'id, name, email, subject, message, status, created_at';

exports.create = async ({ name, email, subject, message }) => {
  const { rows } = await query(
    `INSERT INTO public.contact_messages (name, email, subject, message)
     VALUES ($1, $2, $3, $4) RETURNING ${COLUMNS}`,
    [name, email, subject, message]
  );
  return rows[0];
};

exports.list = async () => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM public.contact_messages ORDER BY
      CASE WHEN status = 'unread' THEN 0 ELSE 1 END, created_at DESC, id DESC`
  );
  return rows;
};

exports.markRead = async (id) => {
  const { rows } = await query(
    `UPDATE public.contact_messages SET status = 'read' WHERE id = $1 RETURNING ${COLUMNS}`,
    [id]
  );
  return rows[0] || null;
};
