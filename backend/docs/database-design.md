# Database Design (PostgreSQL)

The full schema is in `backend/db/schema.sql`. Running `npm run db:init` applies it (safe to run repeatedly).

## Entity relationship

users 1 ───< bookings >─── 1 events
contact_messages (public submissions; administered separately)

- A **user** can make many **bookings**.
- An **event** can have many **bookings**.
- Each booking belongs to exactly one user and one event.

## Tables

### users

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| name | VARCHAR(100) | |
| email | VARCHAR(255) | unique, stored lowercase |
| password_hash | VARCHAR(255) | bcrypt hash, never the password |
| role | VARCHAR(10) | `user` (default) or `admin` |
| created_at | TIMESTAMPTZ | |

### events

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| title | VARCHAR(150) | |
| description | TEXT | |
| category | VARCHAR(50) | one of the categories in `utils/constants.js` |
| location | VARCHAR(200) | |
| event_date | TIMESTAMPTZ | indexed |
| price | NUMERIC(10,2) | `>= 0`; 0 means free |
| capacity | INTEGER | `> 0` |
| available_seats | INTEGER | between 0 and capacity (CHECK constraint) |
| image_url | TEXT | optional |
| is_featured | BOOLEAN | appears in featured event collections |
| created_by | INTEGER FK → users | set to NULL if that user is deleted |
| created_at, updated_at | TIMESTAMPTZ | |

### bookings

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| booking_ref | VARCHAR(20) | unique, e.g. `EVT-9F3A1C7B` |
| user_id | INTEGER FK → users | `ON DELETE CASCADE` |
| event_id | INTEGER FK → events | `ON DELETE RESTRICT` (events with bookings cannot be deleted) |
| quantity | INTEGER | 1–10 |
| total_price | NUMERIC(10,2) | price × quantity at the time of booking |
| status | VARCHAR(12) | `confirmed` or `cancelled` |
| created_at, cancelled_at | TIMESTAMPTZ | |

### contact_messages

| Column | Type | Notes |
| --- | --- | --- |
| id | SERIAL PK | |
| name | VARCHAR(100) | validated and trimmed |
| email | VARCHAR(255) | normalized to lowercase |
| subject | VARCHAR(40) | from the supported subject list |
| message | TEXT | validated plain text |
| status | VARCHAR(10) | `unread` by default, then `read` |
| created_at | TIMESTAMPTZ | |

## Design decisions

- **No overselling.** Booking runs one atomic statement:
  `UPDATE events SET available_seats = available_seats - $qty WHERE id = $id AND available_seats >= $qty AND event_date > NOW()`.
  If no row is updated, the booking is rejected. The `CHECK (available_seats >= 0)` constraint is a second safety net.
- **Transactions.** Booking (seat decrement + booking row) and cancelling (status change + seat release) each succeed or fail together.
- **Price history.** `total_price` is stored on the booking, so later price changes don't alter past bookings.
- **Indexes** on `events(event_date)`, `events(category)`, `bookings(user_id)`, `bookings(event_id)` and contact message status/date keep common queries fast.
- `backend/db/migrations/001_explore_contact.sql` adds the featured flag and contact table idempotently; `db:init` also applies the matching schema.
