# Bookd

**A complete online booking system for small businesses**: barbershops, salons, clinics, tutors.
Customers book open times from their phone; the owner runs everything from a simple admin.

**Live demo:** [bookdsite.vercel.app](https://bookdsite.vercel.app) · 
**Live demo admin site:** [bookdsite.vercel.app/admin](https://bookdsite.vercel.app/admin) · 
**Password is 123456789123** .
**Spec:** [docs/SPEC.md](docs/SPEC.md)

<p align="center">
  <img src="docs/screenshots/booking-services.png" alt="Booking page on a phone: choose a service" width="260">
  &nbsp;&nbsp;
  <img src="docs/screenshots/booking-times.png" alt="Booking page on a phone: pick a day and time" width="260">
</p>
<p align="center"><em>The booking page on a phone: choose a service, then a day and an open time.</em></p>

<p align="center">
  <img src="docs/screenshots/admin-bookings.png" alt="Admin day view with bookings for two staff members" width="820">
</p>
<p align="center"><em>The owner's day view: bookings per staff member, check-in and cancel.</em></p>

---

## Why I built it

I started this project for a real client: a one-barber shop that needed a faster way for walk-ins
to book than its existing booking site. The first version was an iPad kiosk that wrote bookings into
the shop's existing scheduling service (Setmore) through its API.

When it turned out that API access required a paid plan the shop wasn't on, I rethought the product.
Instead of a thin layer on top of someone else's platform, I built **Bookd**: a standalone booking
system with its own database, its own availability engine and its own admin, general enough for any
small business. It's one business per install, and deliberately small: everything a real shop needs
to take bookings, and nothing it doesn't.

## What it does

### For customers

- **Book in four taps:** service → staff member (or "Anyone") → day and time → name and phone.
- **Only real availability is shown.** Times respect each person's weekly hours (with breaks), time
  off, existing bookings, the service's length, clean-up time between appointments, minimum notice
  and how far ahead booking is open.
- **"Anyone" picks fairly:** whoever has the fewest bookings that day gets it.
- **Confirmation with "Add to calendar"** (an `.ics` file) and a private link to view or cancel the
  booking later.
- **Mobile-first and accessible:** large touch targets, WCAG-checked contrast, labelled inputs, focus
  management between steps, and the phone's back button works between steps.

### For the owner (`/admin`, password-protected)

- **Bookings:** a day view per staff member. Check customers in, cancel, and add phone-in bookings.
- **Services:** name, length, price, clean-up time, who offers it, display order, show or hide.
- **Staff:** the services they offer and weekly hours, with several time ranges per day.
- **Time off:** for one person or the whole business. It warns how many existing bookings overlap.
- **Settings:** business name, time zone, contact phone, booking on/off, notice period, booking window,
  time grid, and a printable **QR code** of the booking page.
- **Demo data:** one tap fills an empty install with a sample business.

## Tech stack

| Area | Technology |
| --- | --- |
| Framework | **Next.js 16** (App Router, Server Actions, Cache Components), **React 19**, **TypeScript** |
| Styling | **Tailwind CSS v4**, a small custom design system (6 colour tokens, 5 type styles) |
| Database | **PostgreSQL** on **Neon** (serverless), **Drizzle ORM** with node-postgres, SQL migrations |
| Dates and time zones | **Luxon** |
| Validation | **Zod**: every API request, form and server action |
| Testing | **Vitest**: about 200 unit tests |
| Hosting | **Vercel**, deploying on every push, with database migrations applied as part of each deploy |
| Other | `react-qr-code`, iCalendar (`.ics`) generation, no UI or auth libraries |

## Engineering highlights

**Double booking is impossible, not just unlikely.** The app checks availability before booking, but
two customers can still tap the same time at the same moment. The real guarantee is a **PostgreSQL
exclusion constraint** (`btree_gist`) that rejects any two overlapping, non-cancelled bookings for the
same staff member, including clean-up time. When a customer chose "Anyone", the server catches the
violation and retries with the next free person. I tested this with simultaneous requests: three
customers booking the same time at once end up with two bookings (one per staff member) and one
"That time was just taken."

**A pure, tested availability engine.** Finding open times is a pure function (`lib/slots/engine.ts`)
with no database or clock access, written test-first. It merges several staff members' schedules,
handles split shifts, time off, buffers and minimum notice, and builds the time grid by the **wall
clock**, so daylight-saving days don't shift every slot by an hour.

**Security without an auth library.** The owner logs in with a password compared using constant-time
SHA-256 hashes. The session is an **HMAC-signed, httpOnly cookie** with an expiry. Failed logins are
rate-limited per IP. Every admin page *and* every server action re-checks the session. Customers' manage
links use 256-bit random tokens. Logs never contain names or phone numbers, which mattered more than
expected: ORM error messages include the query parameters, so the error handler deliberately logs only
the error class and database code.

**Built for the current Next.js model.** With Cache Components, anything that reads cookies, the
database or the clock has to stream behind a `<Suspense>` boundary or be explicitly cached, so pages
keep a fast static shell. The public booking flow is a client-side state machine that talks to three
JSON API routes. The admin uses server components and server actions.

## What I learned

- **Rethink the product when a dependency fails.** Losing the planned integration turned a thin
  integration into a more interesting, self-contained product. Writing a [spec](docs/SPEC.md) first,
  and updating it whenever a decision changed, made that pivot manageable.
- **Time is harder than it looks.** My tests caught that Alberta had stopped changing its clocks in
  November 2026, which updated time zone data reflects. I learned to keep every date calculation in
  one time-zone-aware module, store everything in UTC, and test daylight-saving days explicitly.
- **Let the database enforce the rules that matter.** Application checks give friendly messages.
  Constraints give guarantees. Race conditions only show up under concurrency, so test that on purpose.
- **Framework rules exist for a reason.** Several bugs (pages redirecting while logged in, build
  errors) came from reading the clock or the URL during prerendering. Reading the framework's own
  docs for the installed version, not memory, fixed each one properly.
- **Deployment is part of the product.** Real lessons from shipping: environment variables live
  separately in each environment (changing `.env.local` doesn't change production); one misspelled
  variable name broke a deploy; and migrations need a direct, not pooled, database connection.
- **Accessibility needs measuring, not guessing.** Calculating contrast ratios showed that input borders
  were only 1.3:1 against the page, well below the 3:1 minimum, even though they looked fine to me.
- **Small, verifiable steps.** The build ran in 12 small parts, each ending with passing tests, a
  production build and checks against the real database, which made every change easy to review and roll back.

## How it was built

I planned the product and wrote the spec ([docs/SPEC.md](docs/SPEC.md)): the screens, the copy, the
data model, the availability rules and the build order. I then built it part by part with an AI coding
assistant (Claude Code) as a pair programmer: reviewing each change, testing it by hand on my phone,
deciding on trade-offs, and deploying it. The spec is the record of every decision, including the
ones that changed along the way.

## Architecture

```
Phone ──► Booking page (client) ──► /api/catalog · /api/availability · /api/book ─┐
          Manage link /b/<token> (server page + server action) ──────────────────┤
Owner ──► /admin/* (server components + server actions, signed session cookie) ──┤
                                                                                  ▼
                        lib/booking.ts · lib/availability.ts · lib/slots/engine.ts (pure)
                                                                                  ▼
                                 Drizzle ORM ──► PostgreSQL (Neon), exclusion constraint
```

```
app/          pages and API routes: booking page, /b/<token>, /admin, /api
components/   ui/ (design system), booking/ (customer steps), admin/ (forms and lists)
lib/          slot engine, availability, booking, auth, validation, time zones, database
drizzle/      SQL migrations, including the hand-written double-booking constraint
docs/SPEC.md  the full spec: screens, copy, data model, rules, build plan, runbook
```

## Run it locally

You need Node.js (current LTS or newer), Git and a free [Neon](https://neon.com) database.

```powershell
git clone https://github.com/sarbaz1709/bookd.git
cd bookd
npm install
```

Create `.env.local` with these four values (see `.env.example`):

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** connection string, used by the app |
| `DATABASE_URL_UNPOOLED` | Neon **direct** connection string, used for migrations |
| `ADMIN_PASSWORD` | The owner's password (12+ characters) |
| `SESSION_SECRET` | 32+ random characters that sign the login cookie |

Then:

```powershell
npm run db:migrate   # create the tables
npm run dev          # http://localhost:3000
```

Open `/admin`, log in, and tap **Load demo data** in Settings. The booking page at `/` now has a
sample business.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run build` | Production build, including the type check |
| `npm run lint` | ESLint |
| `npm run db:generate` | New SQL migration after a schema change |
| `npm run db:migrate` | Apply migrations to the database in `.env.local` |

Deploying an install for a business (Neon, Vercel, environment variables, migrations) is covered
step by step in section 14 of the [spec](docs/SPEC.md).

## Roadmap

Ideas from the backlog, built only when there's a real need: email and text reminders, rescheduling,
a walk-in kiosk mode (the original iPad idea), branding (logo and accent colour), customer history,
automatic clean-up of old personal data, and multi-business hosting.

## Status

Feature-complete v2, deployed as a live demo. It isn't yet used by a business in production. Before
that, it would need a privacy note agreed with the owner and a separate development database (see
the spec).

---

Built by [Sarbaz Khan](https://github.com/sarbaz1709).
