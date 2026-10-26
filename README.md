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
transport.

API routes:

- `GET /api/events?page=1&category=...&date=YYYY-MM-DD&sort=date_asc`
- `GET /api/events/:id`
- `POST /api/events/:id/register` (student access token required)
- `GET /api/my-registrations` (access token required)
- `DELETE /api/registrations/:id` (access token required)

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
