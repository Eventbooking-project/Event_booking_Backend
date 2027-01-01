# Bookvent API Postman Test Guide

This guide walks through the API in Postman and checks the expected response for each request.

## Import the ready-to-run Postman files

Import these two files in Postman (**Import** → **Files**):

- `Bookvent-Local.postman_collection.json`
- `Bookvent-Local.postman_environment.json`

Select the **Bookvent Local** environment. Set `adminEmail` and `adminPassword` to an existing local admin account (for example, the values configured locally for `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env`). Keep credentials in the local Postman environment; do not share or export them.

Run the collection in order with **Run collection**. It creates a unique disposable user and a temporary event, saves the returned IDs/tokens automatically, exercises booking and contact routes, then deletes the test user/event. Contact messages cannot be deleted through this API, so the collection leaves one test contact message and marks it read. For a different backend port, update both `baseUrl` and `webUrl`.

## Check the API URL before running requests

The API is served by the Node backend, whose default address is `http://localhost:3000`. In the selected **Bookvent Local** environment, use:

| Variable | Value |
| --- | --- |
| `baseUrl` | `http://localhost:3000/api` |
| `webUrl` | `http://localhost:3000` |

The collection appends each endpoint path to `baseUrl`. For example, **Health - API** must resolve to `http://localhost:3000/api/health`, and **List public events** must resolve to `http://localhost:3000/api/events?limit=5&page=1`.

If the website is open using VS Code Live Server (often port `5500`), do not use that port for `baseUrl`. Live Server serves frontend files and does not implement API routes. Keep `baseUrl` on the backend port (`3000` by default). If you changed `PORT` in `backend/.env`, replace `3000` in both environment variables with that port.

Run **Health - API** first. A `200` response with `{ "success": true, "status": "ok" }` confirms Postman reached the backend. If it returns `404`, inspect Postman's final resolved URL: it should use the backend port and contain `/api/health` exactly once. If it returns a connection error, start the backend and check its `PORT`.

## 1. Start the backend

From the project root, confirm `backend/.env` contains a working `DATABASE_URL` and a `JWT_SECRET` of at least 16 characters. Do not share or commit this file.

Initialize the database if needed, then start the backend:

```powershell
cd backend
npm run db:init
npm start
```

Keep the server terminal open. The default address is `http://localhost:3000`. If you use a different `PORT`, update the URL below.

## 2. Create a Postman environment

Create an environment named **Bookvent Local** with these variables:

| Variable | Initial value |
| --- | --- |
| `baseUrl` | `http://localhost:3000/api` |
| `userToken` | leave blank |
| `adminToken` | leave blank |
| `eventId` | leave blank |
| `bookingId` | leave blank |
| `userId` | leave blank |
| `contactId` | leave blank |

For JSON requests, choose **Body ? raw ? JSON**. Protected requests need **Authorization ? Bearer Token** with the relevant token variable. Alternatively, add header `Authorization: Bearer <token>`.

## 3. Verify the server

### Health check

- Method: `GET`
- URL: `{{baseUrl}}/health`
- Auth: none
- Expected: **200 OK**

The API also accepts `GET http://localhost:3000/health`.

```json
{ "success": true, "status": "ok" }
```

## 4. Register and verify a normal user

### Register

- Method: `POST`
- URL: `{{baseUrl}}/auth/register`
- Auth: raw
- Expected first time: **201 Created**

```json
{
  "name": "Postman User",
  "email": "postman.user.{{$timestamp}}@example.com",
  "password": "TestPass123"
}
```

Save `data.token` from the response into the environment's `userToken`. Use a new email for each register test; repeating the same email should return **409 Conflict**.

### Login

- Method: `POST`
- URL: `{{baseUrl}}/auth/login`
- Auth: raw
- Expected: **200 OK** and a token

```json
{
  "email": "postman.user@example.com",
  "password": "TestPass123"
}
```

### Get the signed-in profile

- Method: `GET`
- URL: `{{baseUrl}}/auth/me`
- Auth: Bearer Token `{{userToken}}`
- Expected: **200 OK**, with your user under `data.user`

Try this request without a token as a negative check; expected: **401 Unauthorized**.

## 5. Check public event endpoints

These requests do not need a token:

| Method | URL | Expected |
| --- | --- | --- |
| GET | `{{baseUrl}}/events` | 200, event list and pagination metadata |
| GET | `{{baseUrl}}/events/categories` | 200, category list |
| GET | `{{baseUrl}}/events/explore` | 200, featured/trending/this-week data and stats |
| GET | `{{baseUrl}}/events/1` | 200 if event 1 exists; otherwise 404 |

To check filtering, try `GET {{baseUrl}}/events?search=music&page=1&limit=5`.

## 6. Get an admin token

Use an admin account created by database initialization or configured for your local database. Sign in with `POST {{baseUrl}}/auth/login`, using that account's email and password, then save `data.token` as `adminToken`.

The API does not let a normal user change their own role. If you do not have an admin account, use the project's database initialization setup or ask the project owner to configure one; do not expose admin credentials in this document.

To confirm role protection, call `GET {{baseUrl}}/users` with `userToken`. Expected: **403 Forbidden**. Repeat with `adminToken`; expected: **200 OK**.

## 7. Test user management (admin only)

### List users

- `GET {{baseUrl}}/users`
- Auth: Bearer Token `{{adminToken}}`
- Expected: **200 OK**, array under `data`; user objects include `id`, `name`, `email`, `role`, and `created_at`. Password hashes must not appear.

### Get one user

- `GET {{baseUrl}}/users/{{userId}}`
- Auth: admin token
- First set `userId` to the registered user's `data.user.id` from registration.
- Expected: **200 OK** and one user object.

### Update a user's name and email

- `PATCH {{baseUrl}}/users/{{userId}}`
- Auth: admin token
- Body:

```json
{
  "name": "Postman User Updated",
  "email": "postman.user.updated@example.com"
}
```

Expected: **200 OK** and the changed values under `data`. The endpoint updates name and email only; it does not accept a role or password change.

### Delete a user

Use a disposable user account. `DELETE {{baseUrl}}/users/{{userId}}` returns **200 OK** with `{ "success": true, "message": "User deleted." }`. The database cascades this deletion to that user's bookings. The admin cannot delete their own account through this endpoint.

## 8. Create an event and booking

### Create an event (admin)

- `POST {{baseUrl}}/events`
- Auth: admin token
- Expected: **201 Created**. Set `eventId` from `data.id`.
- Body (use an ISO timestamp in the future):

```json
{
  "title": "Postman Test Event",
  "description": "Event created while verifying the API.",
  "category": "Music",
  "location": "Test Hall",
  "event_date": "2030-06-15T18:00:00.000Z",
  "price": 10,
  "capacity": 20,
  "is_featured": false
}
```

### Create a booking (signed-in user)

- `POST {{baseUrl}}/bookings`
- Auth: user token
- Expected: **201 Created**. Save `data.id` as `bookingId`.
- Body: `{"eventId": {{eventId}}, "quantity": 1}`

If your environment substitution inside raw JSON fails, replace `{{eventId}}` with its numeric value. `GET {{baseUrl}}/bookings/my` should then include the new booking.

### Cancel the booking

- `PATCH {{baseUrl}}/bookings/{{bookingId}}/cancel`
- Auth: user token
- Expected: **200 OK** and a cancelled booking.

## 9. Test contact messages

### Submit a message

- `POST {{baseUrl}}/contact`
- Auth: none
- Expected: **201 Created**. Save `data.id` as `contactId`.
- Body:

```json
{
  "name": "Postman Tester",
  "email": "postman.user@example.com",
  "subject": "Technical support",
  "message": "This is a test message to verify the contact endpoint.",
  "website": ""
}
```

### Read messages and mark one read (admin)

- `GET {{baseUrl}}/contact` with admin token should return **200 OK**.
- `PATCH {{baseUrl}}/contact/{{contactId}}` with admin token should return **200 OK** and status `read`.

The contact create endpoint is limited per IP (100 submissions per 15 minutes in development, 5 in production). Wait for the window to reset if you receive **429 Too Many Requests**.

## 10. Expected error checks

| Check | Expected status |
| --- | --- |
| `GET {{baseUrl}}/users` without token | 401 |
| `GET {{baseUrl}}/users` with normal user token | 403 |
| Register same email twice | 409 |
| Login with wrong password | 401 |
| Register with invalid email or short password | 400 |
| Request a missing user/event ID | 404 |
| Unknown endpoint | 404 |

Errors use this shape:

```json
{
  "success": false,
  "message": "Readable message",
  "errors": { "field": "Field-specific message" }
}
```

## 11. Troubleshooting

- **Connection refused:** start the backend and check `PORT`.
- **Server exits on startup:** check `DATABASE_URL`, PostgreSQL availability, and that `JWT_SECRET` has at least 16 characters.
- **401:** re-login and replace the expired or missing token.
- **403:** the token belongs to a normal user; use an admin token for admin routes.
- **409 on registration:** use a new email address.
- **500:** inspect the backend terminal for the server-side error, and confirm the database schema was initialized.

A successful local pass means health, register/login, profile, public event listing, admin user list/update/delete, booking, and contact requests return the expected status and response shape above.
