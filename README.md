# Student Event Management

Student event management app with a React/Vite frontend and an Express, TypeORM,
and MySQL backend.

## Local setup

1. Create a MySQL database and apply [`database/schema.sql`](./database/schema.sql).
2. Copy [`server/.env.example`](./server/.env.example) to `server/.env`. Set
   database and SMTP credentials, and generate three different random secrets
   of at least 32 characters for `JWT_SECRET`, `REFRESH_SECRET`, and
   `PASSWORD_RESET_SECRET`.
3. Copy `client/.env.example` to `client/.env.local` if the API is not running at
   `http://localhost:5000/api`.
4. Install dependencies in both `server` and `client`:

   ```powershell
   cd server
   npm install
   cd ..\client
   npm install
   ```

5. Start the backend and frontend in separate terminals:

   ```powershell
   cd server
   npm run migration:run
   npm run seed
   npm run dev
   ```

   ```powershell
   cd client
   npm run dev
   ```

Registration and password reset require working SMTP settings. New accounts
must verify their email before signing in. Refresh tokens are held in
HTTP-only cookies; access tokens are kept in memory by the client and restored
through the refresh endpoint after a page reload. The example secret values
are blank intentionally; generate independent values before starting the
backend.

## Student event portal

The authenticated student portal supports event discovery with category/date
filters and 10-item pagination, event details and countdowns, registration and
waitlisting, and cancellation with automatic promotion of the next waitlisted
student. Event registration and cancellation serialize on the event row to
protect seat counts. Registration and waitlist emails use the configured SMTP
transport. Only student accounts can create new event registrations; users can
view their current registration status and cancel from both the event detail
page and their registration list.

API routes:

- `GET /api/events?page=1&category=...&date=YYYY-MM-DD&sort=date_asc`
- `GET /api/events/:id`
- `POST /api/events/:id/register` (student access token required)
- `GET /api/my-registrations` (access token required)
- `DELETE /api/registrations/:id` (access token required)

## Alumni portal

Alumni registration collects graduation year and degree, plus optional company,
designation, and LinkedIn details. Alumni can update their profile, upload a
JPEG/PNG/WebP profile image (2 MB maximum), browse the verified alumni
directory, post jobs, comment on college news, and manage connection requests.
Only admin-approved, active alumni are listed publicly or can post jobs.

## Admin portal

Admins can view portal statistics, manage events and banner uploads, search and
suspend user accounts, approve alumni profiles, export event registrations as
CSV, send messages to an event's registrants, and publish announcements.
Every admin API checks the current database role; changing or suspending an
account takes effect immediately for subsequent API requests.

The demo admin account is `user5@example.test` with the local-only password
`EventDemo1`. For a real deployment, bootstrap the first administrator through
an authenticated, access-controlled database operation; never expose admin
role assignment through public registration.

Run `npm run migration:run` in the server folder before starting the backend.
The additive migration creates the alumni approval/work-history fields,
account active flag, news/comments, and connection tables.

The API also applies Helmet security headers, strict configured-origin CORS,
request-body validation, a five-attempt-per-15-minute login limiter, structured
error responses, and secure upload size/type restrictions.

The database migration is safe to rerun. The seed command inserts demo records
without deleting or modifying existing records. Demo accounts are verified
and share the local-only password `EventDemo1`; the primary student account is
`user1@example.test`. Change or remove these accounts before deploying the
application publicly.

## Checks

```powershell
cd client
npm run build
npm run lint
cd ..\server
npx --no-install tsc --noEmit -p tsconfig.json
```
