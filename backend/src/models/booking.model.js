const crypto = require('crypto');
const { query, withTransaction } = require('../config/database');
const AppError = require('../utils/appError');

const COLUMNS = `b.id, b.booking_ref, b.quantity, b.total_price::float8 AS total_price,
  b.status, b.created_at, b.cancelled_at,
  e.id AS event_id, e.title, e.category, e.location, e.event_date, e.image_url`;

const makeRef = () => `EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

const selectOne = async (client, id) => {
  const { rows } = await client.query(
    `SELECT ${COLUMNS} FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.id = $1`,
    [id]
  );
  return rows[0];
};

/**
 * Books tickets. The seat check and the decrement happen in ONE atomic UPDATE,
 * so two people can never buy the last seat at the same time.
 */
exports.create = ({ userId, eventId, quantity }) =>
  withTransaction(async (client) => {
    const reserved = await client.query(
      `UPDATE events
          SET available_seats = available_seats - $1
        WHERE id = $2 AND available_seats >= $1 AND event_date > NOW()
        RETURNING price::float8 AS price`,
      [quantity, eventId]
    );

    if (!reserved.rowCount) {
      const { rows } = await client.query('SELECT available_seats, event_date FROM events WHERE id = $1', [eventId]);
      const ev = rows[0];
      if (!ev) throw new AppError('Event not found.', 404);
      if (new Date(ev.event_date) <= new Date()) throw new AppError('This event has already started.', 400);
      if (ev.available_seats === 0) throw new AppError('Sorry, this event is sold out.', 409);
      throw new AppError(`Only ${ev.available_seats} seat${ev.available_seats === 1 ? '' : 's'} left for this event.`, 409);
    }

    const total = Math.round(reserved.rows[0].price * quantity * 100) / 100;
    const inserted = await client.query(
      `INSERT INTO bookings (booking_ref, user_id, event_id, quantity, total_price)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [makeRef(), userId, eventId, quantity, total]
    );
    return selectOne(client, inserted.rows[0].id);
  });

exports.listByUser = async (userId) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM bookings b JOIN events e ON e.id = b.event_id
      WHERE b.user_id = $1 ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );
  return rows;
};

exports.existsForUser = async ({ id, userId }) => {
  const { rows } = await query(
    'SELECT 1 FROM bookings WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  return rows.length > 0;
};

exports.listAll = async () => {
  const { rows } = await query(
    `SELECT ${COLUMNS}, u.name AS customer_name, u.email AS customer_email
       FROM bookings b
       JOIN events e ON e.id = b.event_id
       JOIN users  u ON u.id = b.user_id
      ORDER BY b.created_at DESC, b.id DESC`
  );
  return rows;
};

/** Cancels the user's own booking and returns the seats to the event. */
exports.cancel = ({ id, userId }) =>
  withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT b.status, b.quantity, b.event_id, e.event_date
         FROM bookings b JOIN events e ON e.id = b.event_id
        WHERE b.id = $1 AND b.user_id = $2
        FOR UPDATE`,
      [id, userId]
    );
    const booking = rows[0];
    if (!booking) throw new AppError('Booking not found.', 404);
    if (booking.status === 'cancelled') throw new AppError('This booking is already cancelled.', 409);
    if (new Date(booking.event_date) <= new Date()) {
      throw new AppError('This event has already started, so the booking can no longer be cancelled.', 400);
    }

    await client.query(`UPDATE bookings SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1`, [id]);
    await client.query('UPDATE events SET available_seats = available_seats + $1 WHERE id = $2', [
      booking.quantity,
      booking.event_id,
    ]);
    return selectOne(client, id);
  });
