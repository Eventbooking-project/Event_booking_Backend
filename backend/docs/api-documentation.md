# Bookvent API Documentation

Base URL: `http://localhost:3000/api`

All responses are JSON.

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { ... } }
// error
{ "success": false, "message": "Readable message", "errors": { "field": "Field-specific message" } }
```

**Authentication:** send `Authorization: Bearer <token>` (the token comes from register/login).
**Roles:** `user` (default) and `admin`.

## Auth

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/auth/register` | none | Create an account |
| POST | `/auth/login` | none | Log in |
| GET | `/auth/me` | user | Current user |

**POST /auth/register**: body `{ "name", "email", "password" }` (password: 8–72 chars, at least one letter and one number).
Returns `201` with `{ "data": { "token", "user": { "id", "name", "email", "role", "created_at" } } }`.
Errors: `400` validation, `409` email already registered.

**POST /auth/login**: body `{ "email", "password" }`. Returns `200` with the same shape. Error: `401` incorrect email or password.

## Users

All `/users` endpoints require an admin Bearer token. Password hashes are never returned. Deleting a user also deletes that user's bookings because of the database foreign-key cascade.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/users` | admin | List users |
| GET | `/users/:id` | admin | Get one user |
| PATCH | `/users/:id` | admin | Update name and email |
| DELETE | `/users/:id` | admin | Delete user and their bookings |

`PATCH /users/:id` body: `{ "name": "Updated Name", "email": "updated@example.com" }`. Admins cannot delete their own account through this endpoint.

<!-- ## Events -->
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/events` | none | List upcoming events |
| GET | `/events/explore` | none | Featured, trending, this-week events, category counts and public totals |
| GET | `/events/categories` | none | List of categories |
| GET | `/events/:id` | none | One event |
| GET | `/events/manage/all` | admin | All events (including past) with `booked` count |
| POST | `/events` | admin | Create an event |
| PUT | `/events/:id` | admin | Update an event |
| DELETE | `/events/:id` | admin | Delete an event (blocked if it has bookings) |

**GET /events** query parameters:

| Param | Default | Notes |
| --- | --- | --- |
| `search` | | Matches title, location and description |
| `category` | | One of the categories |
| `dateFrom` | | Inclusive start date (`YYYY-MM-DD`) |
| `dateTo` | | Inclusive end date (`YYYY-MM-DD`) |
| `minPrice` | | Minimum ticket price (0–100,000) |
| `maxPrice` | | Maximum ticket price (0–100,000) |
| `location` | | Partial venue/location match |
| `free` | `false` | `true` to list only free events |
| `sort` | `date_asc` | `date_asc`, `date_desc`, `price_asc`, `price_desc` |
| `page` | `1` | |
| `limit` | `9` | 1–50 |

Response includes `meta: { page, limit, total, totalPages }`.

<!-- **Event object** -->

```json
{
  "id": 1,
  "title": "Riverside Jazz Night",
  "description": "…",
  "category": "Music",
  "location": "Riverside Amphitheater",
  "event_date": "2026-12-25T19:00:00.000Z",
  "price": 25,
  "capacity": 200,
  "available_seats": 187,
  "image_url": null,
  "is_featured": true,
  "created_at": "…"
}
```

**GET /events/explore** returns `{ featured, trending, thisWeek, categoryCounts, stats }`. `trending` is ranked by confirmed ticket quantity. `stats` contains `events_hosted`, `tickets_booked`, and `members`.

**POST /events** and **PUT /events/:id** accept JSON (`title`, `category`, `location`, `event_date`, `price`, `capacity`, optional `description`, `image_url`, `is_featured`) or `multipart/form-data` with the same fields and an optional `image` file. Upload only JPG, PNG, or WebP images, up to 3 MB. Uploaded files are served from `/uploads/…`. Creating requires a future date. When updating, `capacity` cannot go below the tickets already booked (`409`).

## Contact messages

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/contact` | none | Submit a validated contact message |
| GET | `/contact` | admin | List messages (unread first) |
| PATCH | `/contact/:id` | admin | Mark a message as read |

`POST /contact` body: `{ "name", "email", "subject", "message", "contact_check": "" }`. `contact_check` is a honeypot and must remain empty; `website` is also accepted for existing clients. Messages are rate-limited to 5 submissions per IP per 15 minutes. The subject must be one of General question, Booking help, Event organizer, Technical support, or Newsletter signup. Newsletter requests are saved as contact messages; connect a mailing-list provider before sending campaigns.

## Bookings

All booking endpoints require login.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| POST | `/bookings` | user | Book tickets |
| POST | `/bookings/:id/qr` | booking owner | Generate a QR image for a same-origin `#receipt=` URL |
| GET | `/bookings/my` | user | My bookings |
| PATCH | `/bookings/:id/cancel` | user | Cancel my booking |
| GET | `/bookings` | admin | All bookings with customer name and email |

**POST /bookings**: body `{ "eventId": 1, "quantity": 2 }` (quantity 1–10). Returns `201` with the booking:

```json
{
  "id": 12, "booking_ref": "EVT-9F3A1C7B", "quantity": 2, "total_price": 50,
  "status": "confirmed", "created_at": "…", "cancelled_at": null,
  "event_id": 1, "title": "Riverside Jazz Night", "category": "Music",
  "location": "Riverside Amphitheater", "event_date": "…", "image_url": null
}
```

Errors: `404` event not found, `400` event already started, `409` sold out or not enough seats.

**POST /bookings/:id/qr**: body `{ "url": "https://your-site/booking.html#receipt=<base64url-payload>" }`. The signed-in user must own the booking, and the URL must use the request origin. Returns `{ "data": { "qr_code": "data:image/png;base64,..." } }`.

**PATCH /bookings/:id/cancel**: returns the cancelled booking and releases the seats. Errors: `404` not found (or not yours), `409` already cancelled, `400` event already started.

The demo receipt payload is base64url-encoded and is not encrypted or signed. It contains attendee details; production deployments should use an opaque server-backed receipt URL and verify a server signature before returning receipt data.

## Other

- `GET /health` returns `{ "success": true, "status": "ok" }`.
- Rate limits: 600 requests per 15 minutes per IP overall, 40 per 15 minutes on `/auth/*`, and 5 per 15 minutes on `POST /contact`.

## Status codes

`200` OK · `201` created · `400` invalid input · `401` not logged in / bad token · `403` not an admin · `404` not found · `409` conflict (duplicate, sold out, has bookings) · `429` too many requests · `500` server error
