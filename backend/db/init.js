/**
 * Creates the tables, the first admin account and (optionally) sample events.
 *   npm run db:init          -> tables + admin + sample events
 *   npm run db:init:empty    -> tables + admin only
 */
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { pool } = require('../src/config/database');

const daysFromNow = (days, hour, minute = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const SAMPLE_EVENTS = [
  ['Future of Web Development Summit', 'Technology', 'Grand Convention Center', daysFromNow(12, 9), 79, 350,
    'A full day of talks and live demos on modern frontend, backend and cloud development. Meet speakers, join hands-on sessions and network with developers from across the region.\n\nLunch and coffee breaks are included.', true],
  ['AI & Machine Learning Workshop', 'Education', 'Learning Lab, Room 204', daysFromNow(18, 10), 35, 45,
    'Explore practical artificial intelligence and machine learning concepts through guided exercises. Suitable for learners who know basic programming; bring a laptop.', false],
  ['Beginner Robotics Lab', 'Education', 'Innovation Hub, Level 2', daysFromNow(22, 13), 25, 40,
    'Build and program a small robot in this hands-on beginner workshop. Learn about sensors, simple circuits and coding with support from experienced instructors.', true],
  ['Startup Founders Meetup', 'Business', 'Innovation Hub, Level 3', daysFromNow(9, 18, 30), 0, 80,
    'A relaxed evening for founders and aspiring founders. Share your story, get feedback on your idea and meet potential co-founders, mentors and investors.', false],
  ['City Charity Fun Run 5K', 'Sports', 'Central Park, Gate A', daysFromNow(15, 6, 30), 15, 500,
    'A friendly 5K run open to all ages and fitness levels. All proceeds support local youth sports programs. Every finisher receives a medal and a free breakfast.', false],
  ['Contemporary Art Walk & Talk', 'Arts & Culture', 'Old Town Gallery District', daysFromNow(4, 16), 12, 60,
    'A guided walk through five galleries with short talks from the artists themselves. Small groups keep the experience personal, so spaces are limited.', false],
  ['Intro to Data Science Workshop', 'Education', 'Learning Lab, Room 204', daysFromNow(11, 10), 40, 30,
    'A beginner-friendly, hands-on workshop covering data cleaning, visualization and your first predictive model. Bring a laptop — no prior experience needed.', false],
  ['Neighborhood Clean-Up Day', 'Community', 'Community Center Lawn', daysFromNow(7, 8), 0, 120,
    'Join your neighbors for a morning of cleaning up streets and parks. Gloves, bags and refreshments are provided. Great for families and school groups.', false],
];

async function main() {
  const skipSample = process.argv.includes('--no-sample');

  await pool.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  console.log('✔ Tables are ready');

  const name = process.env.ADMIN_NAME || 'Admin';
  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@12345';

  const existing = await pool.query('SELECT id, role FROM users WHERE email = $1', [email]);
  let adminId = existing.rows[0] && existing.rows[0].id;
  if (!adminId) {
    const hash = await bcrypt.hash(password, 10);
    const created = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin') RETURNING id`,
      [name, email, hash]
    );
    adminId = created.rows[0].id;
    console.log(`✔ Admin account created: ${email}  (password from ADMIN_PASSWORD in .env)`);
  } else if (existing.rows[0].role !== 'admin') {
    await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [adminId]);
    console.log(`✔ Existing account promoted to admin: ${email}`);
  } else {
    console.log(`• Admin account already exists: ${email}`);
  }

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM events');
  if (rows[0].count === 0 && !skipSample) {
    for (const [title, category, location, date, price, capacity, description, isFeatured] of SAMPLE_EVENTS) {
      await pool.query(
        `INSERT INTO events (title, description, category, location, event_date, price, capacity, available_seats, is_featured, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9)`,
        [title, description, category, location, date, price, capacity, isFeatured, adminId]
      );
    }
    console.log(`✔ Added ${SAMPLE_EVENTS.length} sample events`);
  }
}

main()
  .catch((err) => {
    console.error('✖ Database setup failed:', err.message || err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
