# Booking App

A small, complete booking system for one business: a barbershop, a salon, a clinic, a tutor.
The owner sets up staff, services and weekly hours in a password-protected admin, and
customers book open times from a public booking page on their phone. One business per install.

The full spec, the source of truth for every decision, is in [docs/SPEC.md](docs/SPEC.md).

## What it does

**Customers** (`/`)

- Pick a service, then a person or "Anyone", then a day and time, then enter a name and phone number.
- Get a confirmation with **Add to calendar** and a private manage link (`/b/<token>`) to cancel.
- Only times that really fit are offered: working hours, breaks, time off, other bookings and
  clean-up time are all taken into account. Two people can never get the same time: a
  Postgres exclusion constraint rejects overlapping bookings, even when they arrive at once.

**The owner** (`/admin`)

- **Bookings:** a day view per staff member; mark arrivals, cancel, add phone-in bookings.
- **Services:** name, length, price, clean-up time, who does it, order, show or hide.
- **Staff:** services and weekly hours, with several ranges per day (so breaks are just gaps).
- **Time off:** for one person or everyone, with a warning about bookings it overlaps.
- **Settings:** business name, time zone, contact phone, booking on/off, minimum notice,
  how far ahead, time step, the booking page link with a printable QR code, and
  **Load demo data** on an empty install.

## Stack

Next.js 16 (App Router, Cache Components) and TypeScript, Tailwind CSS v4, Postgres on
[Neon](https://neon.com) through Drizzle ORM and node-postgres, Luxon for time zones, Zod for
validation, Vitest for tests, react-qr-code. Hosted on [Vercel](https://vercel.com).

## Run it on your computer

You need Node.js (current LTS or newer), Git and a free Neon account.

```powershell
git clone https://github.com/sarbaz1709/Walk_In_Kiosk_Barber_App.git
cd Walk_In_Kiosk_Barber_App
npm install
```

1. **Create the database** (see [Neon setup](#neon-setup) below). This puts `DATABASE_URL` and
   `DATABASE_URL_UNPOOLED` in `.env.local`.
2. **Add the owner login** to `.env.local`:

   ```
   ADMIN_PASSWORD=<a passphrase of at least 12 characters>
   SESSION_SECRET=<64 random hex characters>
   ```

   Make the secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
3. **Create the tables:** `npm run db:migrate`
4. **Start it:** `npm run dev`, then open http://localhost:3000/admin, log in, and tap
   **Load demo data** in Settings. The booking page at http://localhost:3000 now works.

To try it on your phone, run `npm run dev -- -H 0.0.0.0` and open `http://<your computer's IP>:3000`
on the same Wi-Fi.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app at http://localhost:3000 |
| `npm test` | Runs the unit tests (slot engine, availability, validation, auth, calendar file, …) |
| `npm run build` | Production build (type check included). Doesn't touch the database. |
| `npm run lint` | ESLint |
| `npm run db:generate` | Writes a new SQL migration after a change to `lib/db/schema.ts` |
| `npm run db:migrate` | Applies new migrations to the database in `.env.local` |

## Neon setup

With the [Neon CLI](https://neon.com/docs/reference/neon-cli) (`npm i -g neon@latest`), in the
project folder:

```powershell
neon init -y --org-id <your org id> --project-id <your project id> --branch production --services postgres
neon deploy
```

`neon init` signs you in, links the folder (a git-ignored `.neon` file) and writes `neon.ts`.
`neon deploy` writes the connection strings into `.env.local`.

Without the CLI: create a project in the Neon console, click **Connect**, and copy the pooled
and the direct connection strings into `.env.local` as `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.

Keep real customer data off your development database: once a business uses an install, give
local development its own Neon branch (`neon checkout dev --create`).

## Environment variables

| Name | What it is |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string, used by the app |
| `DATABASE_URL_UNPOOLED` | Neon **direct** connection string, used only for migrations |
| `ADMIN_PASSWORD` | The owner's login password (12+ characters) |
| `SESSION_SECRET` | Signs the login cookie (32+ characters). Changing it logs everyone out. |

`.env.example` lists them with blank values. `.env.local` is git-ignored: never commit it.
Everything else (business name, hours, services…) lives in the database and is edited in the admin.

## Database migrations

The schema is in `lib/db/schema.ts`; the SQL migrations in `drizzle/` are committed. After
changing the schema, run `npm run db:generate`, check the new SQL file, and run `npm run db:migrate`.
The double-booking constraint is a hand-written migration (`drizzle/0001_…`), because Drizzle
can't express it.

On Vercel, migrations run automatically: Vercel runs the `vercel-build` script
(`drizzle-kit migrate && next build`), so every deploy updates its own database before
building. If a migration fails, the deploy fails and the previous version stays live.

## Deploy a new install for a business

1. **Database:** a new Neon project for the business (see [Neon setup](#neon-setup)).
2. **Hosting:** in Vercel, **Add New → Project**, import this GitHub repo, leave the build
   settings at their defaults.
3. **Environment variables:** Project → Settings → Environment Variables. Add the four
   variables above for Production (mark them Sensitive). Use a new `SESSION_SECRET` for each
   install, and give the owner their own `ADMIN_PASSWORD`.
4. **Deploy**, then open `https://<your-domain>/admin`, log in, and set up Settings,
   services, staff and hours (or load demo data to show it off).
5. **Share the booking page:** the link and a printable QR code are in Settings.
6. Optional: a custom domain (Vercel → Domains) and an uptime monitor on `/api/health`.

Vercel's free Hobby plan is for personal, non-commercial use: fine for a demo, but a business
using it for real needs Vercel Pro.

## The admin

Log in at `/admin` with `ADMIN_PASSWORD`. After 5 wrong passwords from one IP, login is
locked for 15 minutes. The session lasts 30 days; **Log out** is in the top bar. To change the
password, change `ADMIN_PASSWORD` (and `SESSION_SECRET` to log out every device) and redeploy.

## Project layout

```
app/          pages and API routes (public booking page, /b/<token>, /admin, /api)
components/   ui/ (shared), booking/ (customer steps), admin/ (forms and lists)
lib/          slot engine, availability, booking, database, validation, time zones
drizzle/      SQL migrations
docs/SPEC.md  the spec
```

See section 11 of the spec for the full tree, and section 14 for the runbook.

## Good to know

- **Time zones:** times are stored in UTC and shown in the business's time zone (Settings).
  Alberta and B.C. stopped changing clocks in November 2026, so keep Node.js up to date: its
  time zone data must be new enough (2026e or later), or Edmonton times will be an hour off.
- **Privacy:** the app stores customers' names and phone numbers. Logs never contain them.
  Before a real business uses it, agree a short privacy note with the owner (spec section 12).
