const { query } = require('../config/database');

const COLUMNS = `id, title, description, category, location, event_date,
  price::float8 AS price, capacity, available_seats, image_url, is_featured, created_at`;

const SORTS = {
  date_asc: 'event_date ASC, id ASC',
  date_desc: 'event_date DESC, id DESC',
  price_asc: 'price ASC, event_date ASC',
  price_desc: 'price DESC, event_date ASC',
};

/** Public listing: upcoming events only, with search, category filter, sorting and paging. */
exports.search = async ({
  search, category, sort = 'date_asc', page = 1, limit = 9,
  dateFrom, dateTo, minPrice, maxPrice, location, free,
}) => {
  const where = ['event_date >= NOW()'];
  const params = [];

  if (search) {
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    params.push(like);
    const n = params.length;
    where.push(`(title ILIKE $${n} OR location ILIKE $${n} OR description ILIKE $${n})`);
  }
  if (category) {
    params.push(category);
    where.push(`category = $${params.length}`);
  }
  if (dateFrom) {
    params.push(dateFrom);
    where.push(`event_date >= $${params.length}::date`);
  }
  if (dateTo) {
    params.push(dateTo);
    where.push(`event_date < ($${params.length}::date + INTERVAL '1 day')`);
  }
  if (minPrice !== undefined) {
    params.push(minPrice);
    where.push(`price >= $${params.length}`);
  }
  if (maxPrice !== undefined) {
    params.push(maxPrice);
    where.push(`price <= $${params.length}`);
  }
  if (location) {
    params.push(`%${location.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`location ILIKE $${params.length}`);
  }
  if (free) where.push('price = 0');

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const total = (await query(`SELECT COUNT(*)::int AS count FROM events ${whereSql}`, params)).rows[0].count;
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM events ${whereSql}
     ORDER BY ${SORTS[sort] || SORTS.date_asc}
     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, limit, (page - 1) * limit]
  );
  return { events: rows, total };
};

exports.explore = async () => {
  const [featured, trending, thisWeek, categoryCounts, stats] = await Promise.all([
    query(`SELECT ${COLUMNS} FROM events
      WHERE event_date >= NOW()
      ORDER BY is_featured DESC, event_date ASC, id ASC LIMIT 6`),
    query(`SELECT ${COLUMNS},
        COALESCE((SELECT SUM(b.quantity)::int FROM bookings b
          WHERE b.event_id = events.id AND b.status = 'confirmed'), 0) AS bookings
      FROM events
      WHERE event_date >= NOW()
      ORDER BY bookings DESC, event_date ASC, id ASC LIMIT 6`),
    query(`SELECT ${COLUMNS} FROM events
      WHERE event_date >= date_trunc('week', NOW())
        AND event_date < date_trunc('week', NOW()) + INTERVAL '1 week'
      ORDER BY event_date ASC, id ASC LIMIT 8`),
    query(`SELECT category, COUNT(*)::int AS count FROM events
      WHERE event_date >= NOW() GROUP BY category`),
    query(`SELECT
        (SELECT COUNT(*)::int FROM events) AS events_hosted,
        (SELECT COALESCE(SUM(quantity), 0)::int FROM bookings WHERE status = 'confirmed') AS tickets_booked,
        (SELECT COUNT(*)::int FROM users WHERE role = 'user') AS members`),
  ]);
  return {
    featured: featured.rows,
    trending: trending.rows,
    thisWeek: thisWeek.rows,
    categoryCounts: categoryCounts.rows,
    stats: stats.rows[0],
  };
};

/** Admin listing: every event (including past ones) with the number of tickets booked. */
exports.listAll = async () => {
  const { rows } = await query(
    `SELECT ${COLUMNS}, (capacity - available_seats) AS booked FROM events ORDER BY event_date DESC, id DESC`
  );
  return rows;
};

exports.findById = async (id) => {
  const { rows } = await query(`SELECT ${COLUMNS} FROM events WHERE id = $1`, [id]);
  return rows[0] || null;
};

exports.findSimilar = async (id, category, limit = 6) => {
  const { rows } = await query(
    `SELECT ${COLUMNS} FROM events
      WHERE id <> $1 AND category = $2 AND event_date >= NOW()
      ORDER BY event_date ASC, id ASC LIMIT $3`,
    [id, category, limit]
  );
  return rows;
};

exports.create = async (data, userId) => {
  const { rows } = await query(
    `INSERT INTO events (title, description, category, location, event_date, price, capacity, available_seats, image_url, is_featured, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10)
     RETURNING ${COLUMNS}`,
    [data.title, data.description, data.category, data.location, data.event_date, data.price, data.capacity, data.image_url, data.is_featured, userId]
  );
  return rows[0];
};

/**
 * Updates an event. Capacity changes keep the number of already-booked seats intact.
 * Returns null when the event does not exist OR the new capacity is below the seats already booked.
 */
exports.update = async (id, data) => {
  const { rows } = await query(
    `UPDATE events
        SET title = $1, description = $2, category = $3, location = $4, event_date = $5,
            price = $6, capacity = $7, available_seats = $7 - (capacity - available_seats),
            image_url = $8, is_featured = $9, updated_at = NOW()
      WHERE id = $10 AND $7 >= (capacity - available_seats)
      RETURNING ${COLUMNS}`,
    [data.title, data.description, data.category, data.location, data.event_date, data.price, data.capacity, data.image_url, data.is_featured, id]
  );
  return rows[0] || null;
};

exports.remove = async (id) => {
  const result = await query('DELETE FROM events WHERE id = $1', [id]);
  return result.rowCount > 0;
};
