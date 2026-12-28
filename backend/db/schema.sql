-- Bookvent database schema (PostgreSQL). Safe to run more than once.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(10)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS events (
  id              SERIAL PRIMARY KEY,
  title           VARCHAR(150)  NOT NULL,
  description     TEXT          NOT NULL DEFAULT '',
  category        VARCHAR(50)   NOT NULL,
  location        VARCHAR(200)  NOT NULL,
  event_date      TIMESTAMPTZ   NOT NULL,
  price           NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  capacity        INTEGER       NOT NULL CHECK (capacity > 0),
  available_seats INTEGER       NOT NULL,
  image_url       TEXT,
  is_featured     BOOLEAN       NOT NULL DEFAULT FALSE,
  created_by      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  CONSTRAINT seats_within_capacity CHECK (available_seats >= 0 AND available_seats <= capacity)
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS is_featured BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_events_event_date ON events (event_date);
CREATE INDEX IF NOT EXISTS idx_events_category   ON events (category);

CREATE TABLE IF NOT EXISTS bookings (
  id           SERIAL PRIMARY KEY,
  booking_ref  VARCHAR(20)   NOT NULL UNIQUE,
  user_id      INTEGER       NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  event_id     INTEGER       NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  quantity     INTEGER       NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  total_price  NUMERIC(10,2) NOT NULL CHECK (total_price >= 0),
  status       VARCHAR(12)   NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled')),
  created_at   TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_bookings_user  ON bookings (user_id);
CREATE INDEX IF NOT EXISTS idx_bookings_event ON bookings (event_id);

CREATE TABLE IF NOT EXISTS contact_messages (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(255) NOT NULL,
  subject    VARCHAR(40) NOT NULL,
  message    TEXT NOT NULL,
  status     VARCHAR(10) NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON contact_messages (status, created_at DESC);
