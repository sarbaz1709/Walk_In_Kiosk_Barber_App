# Bookd — Build Spec & Iteration Plan

Dec 5, 2026 · @Sarbaz · v2

The product is called **Bookd** (it was "Booking App" while it had no name). Every browser tab and the home-screen icon say "Bookd"; the business's own name shows on the pages themselves.

## How to use this document

This is v2 of the spec. v1 was a today-only walk-in kiosk for one barbershop, backed by Setmore. That version is finished and lives in git history (last v1 commit: `970327e`). v2 turns it into a general booking app that any small business can run, and replaces Setmore with its own database.

1. This file is the source of truth, not the chat history. When a decision changes, update the spec first, then the code.
2. `CLAUDE.md` holds the **Master context prompt** (Appendix A). Claude Code reads it at the start of every session.
3. Send the prompts in the Build plan (section 13) one at a time. Test and commit between prompts.
4. Check each Part's **Done when** list yourself before moving on.
5. If the agent wants to add a package, a table or a screen that isn't in this spec, say no, or update the spec first.

Sections 1–12 describe **what** to build. Section 13 says **in what order**. Anything marked **VERIFY** is a fact to confirm against official docs before relying on it.

| Part | What you build |
| --- | --- |
| 1 | Remove the kiosk and Setmore code, add the database |
| 2 | Slot engine v2 (staff, hours, time off, buffers), tests first |
| 3 | Public booking page, booking API, manage/cancel page |
| 4 | Owner admin: login, settings, services, staff, hours, bookings, time off |
| 5 | Polish, hardening, README, deploy |
| 6+ | Backlog of optional features |

## 1. Overview

A small business (a barbershop, a salon, a physio clinic, a tutor, a repair shop) sets up its staff, services and opening hours, and gets a public booking page. Customers open the page on their phone, pick a service, a person (or "Anyone") and an open time, enter their name and phone number, and they're booked. The owner sees every booking in a simple day view, checks customers in when they arrive, and can add, cancel or block time.

**One business per install.** Each business gets its own deployed copy of the app with its own database and one owner password. A second business means a second deploy, not more code. (Many businesses on one site is a backlog item.)

**In scope (v2)**

- Public booking page: service → staff (or "Anyone") → day and time → name and phone → done
- A manage link for each booking, where the customer can cancel, plus "Add to calendar"
- Owner admin behind a password:
  - **Bookings:** a day view per staff member; mark a customer as arrived (check-in), cancel, add a booking for a phone-in customer
  - **Services:** name, length, price, clean-up time, who does it, order, show/hide
  - **Staff:** name, the services they do, weekly hours (more than one range per day, so breaks are just gaps)
  - **Time off:** for one person or for everyone (holidays, closures)
  - **Settings:** business name, time zone, contact phone, booking on/off, minimum notice, how far ahead, time step, a printable QR code of the booking page
- Our own Postgres database; double bookings are blocked by the database itself
- Demo data the owner can load with one tap on an empty install

**Out of scope (v2)**

- Email or text confirmations and reminders (the customer gets an on-screen confirmation, a manage link and a calendar file)
- Payments and deposits, customer accounts, rescheduling (cancel and book again instead)
- Staff logins (only the owner logs in), many businesses per install
- Group bookings or classes, recurring appointments, other languages, phone numbers outside North America
- The v1 iPad kiosk (it's in the backlog as an optional "walk-in mode")

**Design principles**

1. **Fewest screens, fewest fields.** Each screen does one thing. A new field or screen needs a strong reason.
2. **The database is the single source of truth.** No second calendar to sync.
3. **The database prevents double booking.** App checks are for nice messages; a database constraint is the guarantee.
4. **Calm over clever.** Black, white, big type, no animation beyond a short fade.
5. **Settings over code.** Everything business-specific is edited in the admin, never in code.

## 2. User flows

Two kinds of people use the app: **customers** on the public booking page (`/`) and the **owner** in the admin (`/admin`).

**Customer: happy path**

1. **Service** → tap a service, e.g. "Skin fade · 45 min · $45".
2. **Staff** → tap "Anyone" or a person. Skipped automatically when only one person does that service.
3. **Time** → a row of days that have open times, the first one selected, and a grid of that day's times. Tap a time.
4. **Details** → a summary at the top, then name and phone number. Tap "Book 2:15 PM".
5. The server checks the time is still free, picks a staff member if "Anyone" was chosen, and saves the booking.
6. **Done** → "You're booked, Carlos." with the details, "Add to calendar" and a link to manage the booking.

The browser's back button and the on-screen back arrow both go back one step.

**Customer: cancel**

1. Open the manage link (`/b/<token>`) from the Done screen or the calendar entry.
2. Tap "Cancel booking", then "Yes, cancel". The time is free again straight away.

**Owner**

- Logs in at `/admin` with the owner password.
- First run: loads demo data or sets up settings, services, staff and hours by hand.
- Day to day: opens Bookings, sees today per staff member, taps "Arrived" when a customer checks in, adds phone-in bookings, cancels when asked, adds time off.

**When things go wrong (customer)**

| Situation | What the booking page does |
| --- | --- |
| Booking turned off in Settings | Service step shows "Online booking is paused." plus the contact line |
| No active services, or nobody offers any | Service step shows "Online booking isn't set up yet." plus the contact line |
| No open times in the whole booking window | Time step shows "No open times in the next 30 days." (uses the setting) plus the contact line |
| The time is taken between choosing and booking | Back to Time with fresh times and "That time was just taken. Please pick another." |
| This phone already has 3 upcoming bookings | Error under the phone field: "You already have 3 upcoming bookings. Please contact us to book more." |
| Too many attempts from one device | Error screen: "Too many attempts. Please try again in a few minutes." |
| Double tap on Book | The button disables after the first tap. The server treats the same phone, service and start as one booking. |
| No connection, database down or any server error | Error screen: "Something went wrong. Please try again." with "Start over" |
| Customer leaves mid-flow | Nothing is saved |
| Manage link for a cancelled, past or unknown booking | "This booking was cancelled.", "This booking has already passed." or "We couldn't find this booking." |

The **contact line** is "Questions? Call (403) 555-0123." when a contact phone is set in Settings, and "Please contact us." otherwise.

## 3. Screens and copy

The wording below is final copy: use it as written. **Copy rules:** sentence case, times as "2:15 PM", days as "Tue, Dec 8" (short) or "Tuesday, December 8" (long), prices as "$45" or "$12.50" (cents only when not whole), no exclamation marks, no jargon.

### 3.1 Public booking page (`/`)

Mobile-first, one column, centered with a max width on larger screens.

**On every step**

- The business name at the top (Small, `muted`).
- A back arrow at the top left on Staff, Time and Details.
- The contact line at the bottom (Small, `muted`).

**Service**

```
Northside Studio

Choose a service

┌──────────────────────────────────┐
│ Haircut                          │
│ 30 min · $35                     │
└──────────────────────────────────┘
┌──────────────────────────────────┐
│ Skin fade                        │
│ 45 min · $45                     │
└──────────────────────────────────┘
┌──────────────────────────────────┐
│ Consultation                     │
│ 15 min                           │
└──────────────────────────────────┘

Questions? Call (403) 555-0123.
```

- One full-width tile per active service that at least one active staff member offers, in the owner's order.
- No price set → show only the length. Lengths: "45 min", "1 hr", "1 hr 30 min".

**Staff** ("Who would you like?")

```
← Back

Who would you like?

┌──────────────────────────────────┐
│ Anyone                           │
│ First available                  │
└──────────────────────────────────┘
┌──────────────────────────────────┐
│ Alex                             │
└──────────────────────────────────┘
┌──────────────────────────────────┐
│ Sam                              │
└──────────────────────────────────┘
```

- Only active staff who offer the chosen service, in the owner's order. "Anyone" is always first.
- If exactly one person offers the service, skip this step (and skip it again on the way back).

**Time** ("Pick a time")

```
← Back

Pick a time

┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐ →
│ Today │ │  Tue  │ │  Wed  │ │  Fri  │
│ Dec 5 │ │ Dec 8 │ │ Dec 9 │ │ Dec 11│
└───────┘ └───────┘ └───────┘ └───────┘

┌──────────┐ ┌──────────┐ ┌──────────┐
│ 10:00 AM │ │ 10:15 AM │ │ 10:30 AM │
└──────────┘ └──────────┘ └──────────┘
┌──────────┐ ┌──────────┐ ┌──────────┐
│ 11:45 AM │ │ 12:00 PM │ │ 12:15 PM │
└──────────┘ └──────────┘ └──────────┘
```

- The day row scrolls sideways and shows only days with at least one open time. The first is selected (filled `ink`). Labels "Today", "Tomorrow", then the short weekday; the date underneath.
- The time grid shows every open time for the selected day, outlined tiles, 3 columns (4 on wide screens).
- Loading: six `surface` placeholder tiles and "Checking open times…".
- No days at all: "No open times in the next 30 days." plus the contact line.
- After a `SLOT_TAKEN`: the note "That time was just taken. Please pick another." above the grid.

**Details**

```
← Back

Skin fade with Alex
Tue, Dec 8 · 2:15 PM

Your name
┌──────────────────────────────┐
│ Carlos Mendes                │
└──────────────────────────────┘
Phone number
┌──────────────────────────────┐
│ (403) 555-0123               │
└──────────────────────────────┘
So we can reach you about your booking.

┌──────────────────────────────┐
│          Book 2:15 PM        │
└──────────────────────────────┘
```

- With "Anyone": the summary reads "Skin fade with anyone available".
- **Name:** 1–60 characters: letters (any language), spaces, hyphens, apostrophes, periods. `autoComplete="name"`.
- **Phone:** 10 digits, formatted as typed: (403) 555-0123. `inputMode="tel"`, `autoComplete="tel-national"`.
- Book stays disabled until both fields are valid. While booking it reads "Booking…" and can't be tapped again.

**Done**

```
✓

You're booked, Carlos.

Skin fade with Alex
Tuesday, December 8 at 2:15 PM

┌──────────────────────────────┐
│        Add to calendar       │
└──────────────────────────────┘
Manage or cancel this booking

Save this page or add it to your calendar
to find your booking later.
```

- The greeting uses the first word of the name.
- "Add to calendar" (secondary button) downloads `/b/<token>/calendar.ics`.
- "Manage or cancel this booking" links to `/b/<token>`.
- No automatic reset: this is the customer's own phone.

**Error**

```
Something went wrong.
Please try again.

[ Start over ]
```

For the rate limit, the second line is "Too many attempts. Please try again in a few minutes."

**Manage booking (`/b/<token>`)**

```
Northside Studio

Your booking

Skin fade with Alex
Tuesday, December 8 at 2:15 PM
Booked for Carlos

┌──────────────────────────────┐
│        Add to calendar       │
└──────────────────────────────┘
┌──────────────────────────────┐
│        Cancel booking        │
└──────────────────────────────┘
```

- "Cancel booking" (secondary) asks inline: "Cancel this booking?" with "Yes, cancel" (primary) and "Keep it" (ghost).
- After cancelling: "Your booking is cancelled." plus a "Book again" link to `/`.
- Cancelled: "This booking was cancelled." Past (start time has passed): "This booking has already passed." Unknown token: "We couldn't find this booking." Each with the contact line.
- The page shows only the first name and never the phone number.

### 3.2 Owner admin (`/admin`)

Works on a phone and a laptop. A top bar with the business name and the tabs **Bookings · Services · Staff · Time off · Settings**, and "Log out" on the right. On a phone the tabs scroll sideways.

**Login (`/admin/login`)**

```
Owner login

Password
┌──────────────────────────────┐
│ ••••••••                     │
└──────────────────────────────┘
[ Log in ]
```

Wrong password: "Wrong password." Too many tries: "Too many tries. Please wait 15 minutes." `ADMIN_PASSWORD` or `SESSION_SECRET` missing or too short: "Login isn't set up yet." (and the server log says which variables are needed).

**Bookings (`/admin`, the default tab)**

```
‹  Today, Sat Dec 5  ›     [Today]        [+ New booking]

[All] [Alex] [Sam] [Jordan]

10:00 AM – 10:30 AM · Haircut · Alex
Carlos Mendes · (403) 555-0123          [Arrived] [Cancel]

11:00 AM – 11:45 AM · Skin fade · Sam
Priya S. · (587) 555-0199               ✓ Arrived

1:00 PM – 1:30 PM · Haircut · Alex      Cancelled
Ana · (403) 555-0111
```

- `?date=YYYY-MM-DD&staff=<id>` in the URL, so the page can be bookmarked and refreshed. Default: today, all staff.
- Sorted by start time. Cancelled bookings stay in the list, in `muted`, with "Cancelled" in place of the buttons.
- The phone number is a `tel:` link.
- "Arrived" marks the customer as checked in and shows "✓ Arrived". "Cancel" asks "Cancel Carlos's booking?" with "Yes, cancel" / "Keep it".
- Empty day: "No bookings on this day."
- Title: "Today, Sat Dec 5", "Tomorrow, Sun Dec 6", "Yesterday, Fri Dec 4", otherwise "Tue Dec 8". The "Today" link shows only on other days. ‹ › are labelled "Previous day" / "Next day". A bad `date` in the URL falls back to today.
- Only "booked" rows have Arrived and Cancel; an arrived booking can't be cancelled.

**New booking (`/admin/bookings/new`)**

One form: Service (select), Staff (select, includes "Anyone"), Day (date input), Time (select, filled from the same availability as the public page once the first three are set), Name, Phone. Button "Book". On success, back to Bookings on that date. The owner skips the minimum-notice and how-far-ahead limits but still can't book outside hours or over another booking.

Copy: selects start on "Pick a service" / "Pick a time"; under Time: "Pick a service and a day first.", "Checking open times…" or "No open times on this day."; the Day input allows today to a year ahead. Book reads "Booking…" while saving. Errors: "Pick a service.", "Pick who.", "Pick a time.", "Enter a name using letters, spaces, hyphens, apostrophes or periods.", "Enter 10 digits.", and under the button "That time was just taken. Please pick another." (the time list refreshes). With no bookable services: "Add a service and the staff who do it first."

**Services (`/admin/services`)**

A list in display order: name, "45 min · $45", "Hidden" when not active, and the staff who do it ("No staff" when nobody). Each row has ↑ ↓ to reorder and links to edit. "+ Add service" at the top. Empty: "No services yet."

**Edit service (`/admin/services/[id]`, or `/new`)**

| Field | Rules |
| --- | --- |
| Name | 1–60 characters |
| Length (minutes) | 5–480, whole minutes |
| Price ($) | Optional, 0–10,000, up to 2 decimals. Empty = not shown. |
| Clean-up time after (minutes) | 0–120, default 0. Blocks time after each booking; not shown to customers. |
| Who does it | Checkboxes of all staff |
| Show on booking page | Checkbox, default on |

Buttons: "Save" and, for an existing service, "Delete service" with "Delete Skin fade? Past bookings keep their details." Deleting is always allowed: bookings keep a copy of the service name and price.

Page title "New service" or "Edit service". Hints: Price "Optional. Leave it empty to show no price."; Clean-up time "Blocks time after each booking. Customers don't see it." With no staff yet: "Add staff first, then choose who does it." Inactive staff show "· Hidden" after their name. Saving goes back to the list. Field errors: Name "Enter a name of up to 60 characters.", Length "Enter a whole number of minutes from 5 to 480.", Price "Enter an amount from 0 to 10,000, or leave it empty.", Clean-up "Enter a whole number of minutes from 0 to 120.", and "Please fix the fields above." under Save. An unknown id shows the not-found page.

**Delete confirm (services and staff):** the question, then "Yes, delete" (danger) and "Keep it" (ghost).

**Staff (`/admin/staff`)**

A list in display order: name, "Hidden" when not active, the number of services ("No services", "1 service", "3 services"). ↑ ↓ to reorder, link to edit, "+ Add staff member". Empty: "No staff yet."

**Edit staff member (`/admin/staff/[id]`, or `/new`)**

- Name (1–40 characters), "Takes bookings" checkbox (active), services checkboxes.
- **Weekly hours:** one row per weekday, Monday first. Each day is "Closed" or one or more ranges, e.g. "10:00 – 13:00" and "14:00 – 18:00" (time inputs, 5-minute steps). "+ Add hours" adds a range; "×" removes one. Ranges on a day can't overlap and each must start before it ends.
- "Delete staff member" with "Delete Alex? This can't be undone." Blocked while they have upcoming bookings: "Alex has upcoming bookings. Cancel them first."
- Page title "New staff member" or "Edit staff member". "+ Add hours" on a closed day adds 09:00 – 17:00; on a day with hours it adds a range starting an hour after the last one ends. Errors under the day: "Each range must start before it ends.", "Ranges on the same day can't overlap.", "Enter times like 09:00."; name: "Enter a name of up to 40 characters." With no services yet: "No services yet." Saving goes back to the list.

**Time off (`/admin/time-off`)**

- A list of upcoming and current time off: who ("Everyone" or a name), from, to, note, and "Remove".
- "+ Add time off": Who (Everyone or a staff member), From (date + time), To (date + time), Note (optional, 60 characters). To must be after From.
- Existing bookings inside new time off are not cancelled. The form shows "Alex has 2 bookings during this time." so the owner can cancel them by hand. For Everyone: "There are 2 bookings during this time." ("There is 1 booking…"). It updates as the form changes.
- Copy: list rows "Alex · Tue, Dec 8 · 12:00 PM – 2:00 PM" (both dates when it spans days), the note under it; empty: "No upcoming time off." Form defaults: Everyone, today 09:00 to today 17:00. Field "Note (optional)". Button "Add time off", then "Added." Errors: "To must be after From.", "Keep the note to 60 characters.", "Pick a start date." / "Pick a start time." / "Pick an end date." / "Pick an end time.", "Pick who from the list."

**Settings (`/admin/settings`)**

| Field | Default | Rules |
| --- | --- | --- |
| Business name | "My Business" | 1–60 characters |
| Time zone | `America/Edmonton` | Select from `Intl.supportedValuesOf("timeZone")` |
| Contact phone | empty | Optional, 10 digits |
| Take online bookings | on | Off = the paused message on the booking page |
| Minimum notice (minutes) | 60 | 0–10,080 |
| Book up to (days ahead) | 30 | 1–365 |
| Time step (minutes) | 15 | 5, 10, 15, 20, 30 or 60 |

- Under Time zone: "Changing this moves your weekly hours to the new zone. Existing bookings keep their times."
- Under Contact phone: "Optional. Shown to customers on the booking page."
- **Save** (primary). Under it: "Saved." on success, "Please fix the fields above." when refused. Field errors:

  | Field | Error |
  | --- | --- |
  | Business name | "Enter a name of up to 60 characters." |
  | Time zone | "Pick a time zone from the list." |
  | Contact phone | "Enter 10 digits, or leave it empty." |
  | Minimum notice | "Enter a whole number from 0 to 10,080." |
  | Book up to | "Enter a whole number from 1 to 365." |
  | Time step | "Pick one of the options." |

- **Your booking page:** the full URL of `/`, a "Copy link" button (reads "Copied" for 2 seconds after a tap) and a QR code (react-qr-code) with "Print this and put it by your door or counter."
- **Demo data:** only shown when there are no services and no staff. Text: "Fills in a sample business with three staff, six services and weekly hours, so you can try the booking page straight away." and the "Load demo data" button, which fills in the sample business (see section 7). Hidden again once anything exists.

## 4. Design system

Black on white, one typeface, generous touch targets and almost no decoration. Built for a phone in one hand first; the admin also has to work on a laptop.

**Colour tokens** (unchanged from v1)

| Token | Hex | Use |
| --- | --- | --- |
| `bg` | #FFFFFF | Page background |
| `surface` | #F5F5F4 | Option tiles, input fields, loading placeholders |
| `line` | #E7E5E4 | Borders of tiles and outlined buttons, dividers |
| `ink` | #0C0A09 | Text, primary button fill, selected tile, focus ring |
| `muted` | #57534E | Secondary text (prices, hints, cancelled bookings), and the border of every input and select |
| `danger` | #B91C1C | Field errors and the "Delete" buttons only |

**Type:** Inter, loaded with `next/font`, falling back to `system-ui`.

| Style | Size / line height | Weight | Use |
| --- | --- | --- | --- |
| Display | 32 / 40 | 600 | Done headline |
| Title | 26 / 32 | 600 | Step and page titles |
| Large | 20 / 28 | 500 | Buttons, tile labels |
| Body | 18 / 28 | 400 | Body text, inputs |
| Small | 16 / 24 | 400 | Hints, business name, contact line (the minimum size) |

Inputs are never below 16 px, so iOS doesn't zoom in when they get focus.

**Contrast (checked in Part 5.1):** every text colour passes WCAG AA (muted on white 7.6:1, muted on surface 7.0:1, danger 6.5:1). A `line` border is only 1.3:1 against the page, which is fine for tiles and buttons (their text identifies them) but not for an empty input, which needs 3:1 to be seen. So inputs and selects use a `muted` border (7.6:1).

**Spacing and shape:** 8 px grid (8, 16, 24, 32, 48). Page padding 20 px on phones, 32 px from 640 px wide. 12 px between tiles. Buttons and tiles use 16 px corners, inputs 12 px. Public pages are at most 560 px wide, centered; admin pages at most 960 px.

**Touch targets**

- Primary button: full width, 56 px tall.
- Service and staff tiles: full width, at least 72 px tall.
- Day chips: at least 64 × 72 px.
- Time tiles: 3 columns (4 from 640 px), at least 52 px tall. A time never wraps: in the 3-column phone grid its label uses 18 px (weight 500), which fits "10:00 AM" on a 360 px phone; from 640 px it uses Large.
- Inputs: 56 px tall.
- Back arrow and admin icon buttons: 48 × 48 px hit area.

**Components** (in `components/ui`, reused everywhere):

- `Button`: `primary` (filled ink), `secondary` (outlined), `ghost` (back arrow, text actions), `danger` (outlined, danger text).
- `OptionTile`: a service, staff, day or time choice; `selected` = filled ink.
- `TextField`: label above, hint or error below. Also used for number, date and time inputs.
- `Screen`: the public page wrapper (business name, back slot, title, contact line).
- `QrBlock`: QR code plus a caption (admin Settings).

The admin uses plain HTML elements (`select`, checkbox, table) styled with the same tokens. No component kit.

**Motion:** a 150 ms opacity fade between booking steps and a 0.98 scale on press. Nothing else. Respect `prefers-reduced-motion`.

**Icons:** back arrow, check mark, chevrons (‹ ›), up/down arrows and ×, drawn as inline SVG. No icon library.

**Not in v2:** dark mode, a brand colour or logo (backlog), other languages.

`app/globals.css` (Tailwind v4):

```css
@import "tailwindcss";

@theme {
  --color-bg: #ffffff;
  --color-surface: #f5f5f4;
  --color-line: #e7e5e4;
  --color-ink: #0c0a09;
  --color-muted: #57534e;
  --color-danger: #b91c1c;
  --radius-tile: 16px;
  --radius-field: 12px;
  --font-sans: var(--font-inter), system-ui, sans-serif;
}

html, body { background: var(--color-bg); color: var(--color-ink); }
```

The v1 kiosk rules (no text selection, no callouts, no pinch zoom) are removed: this is a normal web page and people must be able to zoom.

## 5. Architecture

One Next.js app on Vercel and one Neon Postgres database. The browser never talks to the database: the public page calls our API routes, and the admin uses server components and server actions.

```
Customer's phone ──► /  (client page) ──► /api/catalog, /api/availability, /api/book ─┐
                     /b/<token> (server page + server action) ───────────────────────┤
Owner's browser ───► /admin/* (server pages + server actions, password cookie) ──────┤
                                                                                      ▼
                                                       lib/booking.ts, lib/availability.ts
                                                       lib/slots/engine.ts (pure)
                                                                                      ▼
                                                       lib/db (Drizzle) ──► Neon Postgres
```

**Where state lives:** everything lasting (settings, staff, services, hours, time off, bookings) is in Postgres. Secrets are in environment variables. The public page only holds which step is showing and what was picked.

**One booking, step by step**

1. The page loads `GET /api/catalog`: business name, contact phone, booking on/off, services and staff.
2. The customer picks a service and staff: `GET /api/availability?service=…&staff=…`. The server loads the booking window's hours, time off and bookings in one go, runs the slot engine per day and returns the days that have open times, each with its times.
3. The customer enters details and taps Book: `POST /api/book`.
4. The server validates the input, checks the limits, reloads that day and checks the time still fits, picks a staff member for "Anyone" and inserts the booking. The database's exclusion constraint rejects the insert if anything overlaps, even when two customers tap at the same moment.
5. The server returns the booking summary and its manage token, and the page shows Done.

## 6. Tech stack

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | Pages, API routes and server actions in one project |
| Runtime | Current Node.js LTS | Required by Next.js |
| Styling | Tailwind CSS v4 | All design tokens in one file |
| Database | Neon Postgres (free tier to start) | Hosted Postgres that connects to Vercel in a few clicks; branches give a separate dev database |
| Database driver | `pg` (node-postgres) with `attachDatabasePool` from `@vercel/functions` | What Neon's agent skill recommends on Vercel (Fluid compute reuses the pool across requests); real transactions |
| Database access | Drizzle ORM (`drizzle-orm/node-postgres`), `drizzle-kit` for migrations | Small, typed queries; schema and migrations in plain TypeScript and SQL |
| Neon tooling | `neon.ts` (`@neon/config`) and `@neon/env` | Written by `neon init`; `parseEnv` validates `DATABASE_URL` |
| Dates and time zones | Luxon | Every time handled in the business's time zone explicitly |
| Validation | Zod | Checks API input, form input and settings |
| Tests | Vitest | Unit tests for the slot engine and the other pure logic |
| QR code | `react-qr-code` | The printable booking-page QR in Settings |
| Hosting | Vercel | Deploys on every `git push`, stores secrets, shows logs |
| Uptime check | UptimeRobot or Better Stack (free) | Pings `/api/health` |

New packages in v2: `pg`, `@vercel/functions`, `@neon/config`, `@neon/env`, `@types/pg` (dev) — installed during Neon setup — and, in Part 1.2, `drizzle-orm` and `drizzle-kit` (dev). Nothing else without updating this table.

**Deliberately not used:** an auth library (one owner password is enough), a state-management library, a UI kit, an icon library, a date-picker library, an email or SMS provider (backlog).

**Hosting:** Vercel's free Hobby plan is for personal, non-commercial use, so it's fine for building and a portfolio demo. A business using it for real needs Vercel Pro (about $20 per seat per month; **VERIFY** current price) and probably a paid Neon plan once it outgrows the free tier.

## 7. Data model

All tables live in `lib/db/schema.ts` (Drizzle). Ids are UUIDs (`defaultRandom()`). Every moment in time is a `timestamptz` (stored as UTC). Weekly hours are wall-clock `"HH:mm"` strings, read in the business's time zone.

**`settings`** (exactly one row, `id = 1`, created by the first migration)

| Column | Type | Default |
| --- | --- | --- |
| `id` | integer, primary key, check `id = 1` | 1 |
| `business_name` | text | 'My Business' |
| `timezone` | text | 'America/Edmonton' |
| `contact_phone` | text, null | null (stored as `+1XXXXXXXXXX`) |
| `booking_open` | boolean | true |
| `min_notice_min` | integer | 60 |
| `max_days_ahead` | integer | 30 |
| `step_min` | integer | 15 |

**`staff`**: `id`, `name` text, `active` boolean default true, `sort_order` integer, `created_at` timestamptz default now.

**`services`**: `id`, `name` text, `duration_min` integer, `price_cents` integer null, `buffer_min` integer default 0, `active` boolean default true, `sort_order` integer, `created_at`.

**`staff_services`**: `staff_id` → staff (on delete cascade), `service_id` → services (on delete cascade), primary key on both.

**`weekly_hours`**: `id`, `staff_id` → staff (cascade), `weekday` integer 1–7 (1 = Monday, as in Luxon), `start_time` text "HH:mm", `end_time` text "HH:mm". Check `start_time < end_time`. Several rows per day are allowed (split shifts).

**`time_off`**: `id`, `staff_id` → staff (cascade), **null = everyone**, `start_at` timestamptz, `end_at` timestamptz, `note` text null. Check `start_at < end_at`.

**`appointments`**

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid | |
| `token` | text, unique | 32 random bytes, base64url. The manage link. |
| `staff_id` | uuid → staff, null, on delete set null | |
| `service_id` | uuid → services, null, on delete set null | |
| `staff_name` | text | Copy at booking time |
| `service_name` | text | Copy at booking time |
| `price_cents` | integer, null | Copy at booking time |
| `start_at` | timestamptz | |
| `end_at` | timestamptz | `start_at + duration` |
| `block_end_at` | timestamptz | `end_at + buffer`: the time is blocked until here |
| `customer_name` | text | |
| `customer_phone` | text | `+1XXXXXXXXXX` |
| `status` | text | `booked`, `arrived` or `cancelled` |
| `source` | text | `online` or `admin` |
| `created_at` | timestamptz | default now |
| `cancelled_at` | timestamptz, null | |

Indexes: `(start_at)`, `(customer_phone)`. Checks: `status` and `source` only allow the values above (and `weekly_hours.weekday` only 1–7), so a typo can't slip past the exclusion constraint's `status <> 'cancelled'`.

**The double-booking guarantee** (a custom SQL migration, since Drizzle can't express it):

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    staff_id WITH =,
    tstzrange(start_at, block_end_at, '[)') WITH &&
  ) WHERE (status <> 'cancelled');
```

An insert that overlaps another non-cancelled booking for the same staff member fails with Postgres error code `23P01` (`exclusion_violation`). `lib/booking.ts` catches that code and treats it as "slot taken". Checked in Part 1: Neon has `btree_gist` (1.8), and a raw overlapping insert fails with `23P01`. Checked in Part 3: through Drizzle the error is a `DrizzleQueryError` with no `code` of its own; `error.cause` is the driver's `DatabaseError` with `code: "23P01"` and `constraint: "appointments_no_overlap"`. **The `DrizzleQueryError` message contains the query parameters (customer name and phone), so never log `error.message`**; `serverError()` in `lib/api.ts` logs only the class and the Postgres code.

**Demo data** (`lib/demo-data.ts`, loaded from Settings on an empty install)

- Business name "Northside Studio", contact phone (403) 555-0100, time zone left as it is.
- Staff: Alex (Mon–Fri 9:00–12:00 and 13:00–17:00), Sam (Tue–Sat 10:00–18:00), Jordan (Thu–Sun 11:00–19:00).
- Services: Haircut 30 min $35 (all three), Skin fade 45 min $45 (Alex, Sam), Beard trim 15 min $20 (all three), Colour 90 min $120 with 15 min clean-up (Sam), Kids cut 20 min $25 (Alex, Jordan), Consultation 15 min, no price (Jordan).
- No bookings, no time off.

## 8. Slot engine

The slot engine is pure: it takes one day's working windows and busy times for each candidate staff member, the service length and buffer, the current time and the settings, and returns every start time that fits, with the staff members who are free at that time. It never touches the database, which makes it easy to test.

```ts
// lib/slots/engine.ts
import type { DateTime } from "luxon";

export type Range = { start: DateTime; end: DateTime };   // half-open [start, end)

export type StaffDay = {
  staffId: string;
  windows: Range[];   // working hours for that date, already in the business zone
  busy: Range[];      // bookings as [start_at, block_end_at) and time off as [start_at, end_at)
};

export type SlotOptions = {
  now: DateTime;
  durationMin: number;
  bufferMin: number;     // the service's clean-up time
  stepMin: number;       // settings.step_min
  noticeMin: number;     // settings.min_notice_min (0 for the owner)
  staff: StaffDay[];     // one entry per candidate staff member
};

export type Slot = { start: DateTime; staffIds: string[] };

export function fits(start: DateTime, day: StaffDay, o: SlotOptions): boolean;
export function findSlots(o: SlotOptions): Slot[];
export function pickStaff(staffIds: string[], bookingsToday: Record<string, number>, order: string[]): string;
```

**Rules**

1. **A start time fits a staff member** when all of these hold:
   - `start >= now + noticeMin`
   - some window `w` has `start >= w.start` and `start + durationMin <= w.end` (the booking ends inside the window; the clean-up time may run past it)
   - the blocked range `[start, start + durationMin + bufferMin)` overlaps no `busy` range (half-open: touching ends don't overlap)
2. **Candidates** for each staff member, for each window:
   - every multiple of `stepMin` from midnight that falls inside the window (10:00, 10:15, …)
   - the window's own start (catches windows like 10:10)
   - the end of every busy range, rounded up to the next 5 minutes (an appointment blocked until 11:52 makes 11:55 a candidate). These fill gaps the grid would miss.
3. Keep the candidates that fit, merge all staff members' results by start time, and return them sorted, each with the ids of every staff member it fits (in `StaffDay` order).
4. **`pickStaff`** (used for "Anyone"): the staff member with the fewest bookings that day; on a tie, the one who comes first in the owner's staff order.

**Building a `StaffDay`** (`lib/availability.ts`, not pure, but its helpers are):

- `windowsFor(date, weeklyHours, zone)`: the weekday's ranges turned into `DateTime`s on that date in the business zone. On a daylight-saving day this uses Luxon (`DateTime.fromISO(\`${date}T${time}\`, { zone })`), never millisecond maths.
- Busy = that staff member's non-cancelled appointments overlapping the day, as `[start_at, block_end_at)`, plus time off for them **and** for everyone, as `[start_at, end_at)`.
- The booking window for customers: from today through today + `max_days_ahead - 1` (in the business zone). The owner's new-booking form uses any date from today through one year ahead.

**Do all time maths with Luxon in the business zone** (`plus`, `startOf`, `fromISO` with `zone`), never with raw milliseconds or `new Date()` strings.

**Unit tests** (`lib/slots/engine.test.ts`): zone `America/Edmonton`, date Tue 2026-12-08, step 15, notice 60, buffer 0, one staff member "A" working 10:00–18:00, `now` = the day before, unless a row says otherwise.

| # | Setup | Expected |
| --- | --- | --- |
| 1 | Empty day, 30 min | 10:00, 10:15, … 17:30 (31 slots) |
| 2 | Busy 11:00–11:45, 30 min | …10:30 fits (ends 11:00), 10:45 and 11:00–11:30 excluded, next 11:45 |
| 3 | Busy 11:00–11:45, 30 min, service buffer 10 | 10:15 fits (blocked to 10:55), 10:30 excluded (blocked to 11:10) |
| 4 | Busy 11:00–11:52, 30 min | 11:55 is a slot (right-after time), then 12:00 |
| 5 | `now` = 10:20 that day, 30 min | First slot 11:30 (11:20 is the earliest allowed start, 11:30 the first candidate after it) |
| 6 | Empty day, 45 min | Last slot 17:15 (17:30 would end after 18:00) |
| 7 | Windows 10:00–13:00 and 14:00–18:00, 30 min | 12:30 fits, 12:45 and 13:00–13:45 excluded, 14:00 fits |
| 8 | Time off 15:00–16:00 as busy, 30 min | No slot from 14:35 to 15:59; 14:30 and 16:00 fit |
| 9 | No windows (day off) | `[]` |
| 10 | Staff A busy 10:00–12:00, staff B free all day (same hours), 30 min | 10:00 has `staffIds ["B"]`; 12:00 has `["A", "B"]` |
| 11 | Window starts 10:10, 30 min | First slot 10:10, then 10:15 |
| 12 | Zone `America/Toronto`, daylight-saving day Sun 2027-03-14, empty, 30 min | Same local times as test 1 (10:00 … 17:30, 31 slots) |
| 13 | Zone `America/Toronto`, daylight-saving day Sun 2027-11-07, empty, 30 min | Same local times as test 1 |
| 14 | `pickStaff(["A","B"], { A: 3, B: 1 }, ["A","B"])` | "B" |
| 15 | `pickStaff(["A","B"], { A: 1, B: 1 }, ["B","A"])` | "B" (tie → staff order) |

Also test `windowsFor` in `America/Toronto` on 2027-03-14 with hours 01:00–04:00 (the skipped 2:00–3:00 hour): one window, and its length in minutes is 120.

**Why Toronto for the daylight-saving tests:** Alberta (and B.C.) stopped changing clocks in November 2026, so `America/Edmonton` is UTC−6 all year from then on (time zone data 2026e). Edmonton dates in tests use `-06:00`. The server must have time zone data at least that new: Node.js ships it, so keep Node up to date on your computer and on Vercel, or Edmonton times will be an hour off.

## 9. API routes and server actions

### 9.1 Public API routes

Every response sends `Cache-Control: no-store`. No login needed.

| Route | Purpose | Success response |
| --- | --- | --- |
| `GET /api/catalog` | Everything the first steps need | `{ "business": { "name": "Northside Studio", "contactPhoneLabel": "(403) 555-0100", "bookingOpen": true, "maxDaysAhead": 30 }, "services": [{ "id": "…", "name": "Skin fade", "durationLabel": "45 min", "priceLabel": "$45", "staffIds": ["…"] }], "staff": [{ "id": "…", "name": "Alex" }] }` |
| `GET /api/availability?service=<id>&staff=<id or any>` | Open times for the whole booking window | `{ "days": [{ "date": "2026-12-08", "label": "Tue", "dateLabel": "Dec 8", "longLabel": "Tuesday, December 8", "slots": [{ "start": "2026-12-08T14:15:00-06:00", "label": "2:15 PM" }] }] }` (only days with slots; "Today"/"Tomorrow" as `label` where they apply) |
| `POST /api/book` | Create a booking | `201 { "token": "…", "firstName": "Carlos", "serviceName": "Skin fade", "staffName": "Alex", "longDateLabel": "Tuesday, December 8", "timeLabel": "2:15 PM" }` |
| `GET /api/health` | Uptime check | `{ "ok": true, "db": "ok" }`, or `503 { "ok": false, "db": "down" }` |

`/api/catalog` lists only active services with at least one active staff member, and only active staff; `staffIds` per service lists only active staff. Prices and lengths are formatted on the server (`priceLabel` is `null` when there's no price).

**`POST /api/book` request body**

```json
{
  "service": "<service id>",
  "staff": "any",
  "start": "2026-12-08T14:15:00-06:00",
  "name": "Carlos Mendes",
  "phone": "4035550123"
}
```

**What `/api/book` does, in order** (the core lives in `lib/booking.ts`, shared with the admin form)

1. Rate limit: at most 5 attempts per IP per 10 minutes (in memory). Over → `429 RATE_LIMITED`.
2. Validate with Zod: the service exists and is active; `staff` is `"any"` or an active staff member who offers it; `start` is ISO with an offset; name and phone follow section 3.
3. `settings.booking_open` must be true, else `423 BOOKING_CLOSED`.
4. Duplicate check: a `booked` appointment with this phone, service and start already exists → return it as a `201` success (this makes a double tap harmless).
5. Phone limit: 3 or more upcoming `booked` appointments for this phone → `409 PHONE_LIMIT`.
6. Load that day for the candidate staff and run the engine. The start must be one of that day's offered times (so `fits()` holds and it's on the grid or a right-after time) and inside the booking window. If not → `409 SLOT_TAKEN` with fresh `days`.
7. Pick the staff member (`pickStaff` for "Anyone"), insert with a new token. On error `23P01`: first repeat the duplicate check (a double tap racing itself counts as success); then, for "Anyone", try the next free staff member once; otherwise `409 SLOT_TAKEN` with fresh `days`.
8. Return the success body.

**Errors:** every error is `{ "error": "<CODE>", "message": "<for logs, never shown to customers>" }`.

| Status | Code | Booking page shows |
| --- | --- | --- |
| 400 | `INVALID_INPUT` (+ `fields`) | Field errors on Details; anything else → Error screen |
| 409 | `SLOT_TAKEN` (+ `days`) | Time step with the fresh days and the "just taken" note |
| 409 | `PHONE_LIMIT` | The phone-limit error under the phone field |
| 423 | `BOOKING_CLOSED` | Service step in its paused state |
| 429 | `RATE_LIMITED` | Error screen, rate-limit wording |
| 500 | `SERVER` | Error screen |

### 9.2 Pages with server logic

| Route | What it does |
| --- | --- |
| `/b/[token]` | Server page: loads the appointment by token and shows the manage screen. Server action `cancelBooking(token)`: sets `cancelled` and `cancelled_at` if the booking is `booked` and hasn't started. |
| `/b/[token]/calendar.ics` | Route handler: a one-event iCalendar file (`text/calendar`), built by a pure function in `lib/ics.ts`. Summary "Skin fade with Alex", the business name as location, the manage link in the description, times in UTC. |

### 9.3 Admin server actions

Every admin page and **every** server action calls `requireAdmin()` first (a layout doesn't protect actions). Each action validates its input with Zod and calls `revalidatePath` for the page it changes.

| Page | Actions |
| --- | --- |
| Login | `login(password)`, `logout()` |
| Bookings | `markArrived(id)`, `cancelAppointment(id)` |
| New booking | `adminCreateBooking(input)`: `lib/booking.ts` with `source: "admin"`, notice 0, window up to 365 days, no rate or phone limit |
| Services | `saveService(input)`, `deleteService(id)`, `moveService(id, "up" or "down")` |
| Staff | `saveStaff(input)` (name, active, services and weekly hours together, in one `db.transaction`), `deleteStaff(id)`, `moveStaff(id, "up" or "down")` |
| Time off | `addTimeOff(input)`, `removeTimeOff(id)` |
| Settings | `saveSettings(input)`, `loadDemoData()` (refuses unless there are no services and no staff) |

The new-booking form gets its time options from a server action `adminAvailability(service, staff, date)` that runs the same engine with notice 0.

## 10. Settings and environment variables

Everything business-specific lives in the `settings` table and is edited in the admin. Only secrets and the database address are environment variables.

| Name | Example | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://…-pooler….neon.tech/neondb?sslmode=require` | Neon **pooled** connection string, used by the app. Written to `.env.local` by `neon deploy` / `neon env pull`. |
| `DATABASE_URL_UNPOOLED` | `postgresql://…neon.tech/neondb?sslmode=require` | Neon **direct** connection string, used only by `drizzle-kit` for migrations. |
| `ADMIN_PASSWORD` | a long passphrase | The owner's login. At least 12 characters; the app refuses to start the login otherwise. |
| `SESSION_SECRET` | 64 random hex characters | Signs the admin cookie. Changing it logs everyone out. Generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. |

`neon env pull` also writes `NEON_BRANCH`, `NEON_BRANCH_ID` and `NEON_FUNCTION_HOST_SUFFIX`, and `vercel link` writes `VERCEL_OIDC_TOKEN`. The app doesn't use them.

Commit `.env.example` with blank values. Never commit `.env.local`. Never give a variable the `NEXT_PUBLIC_` prefix.

## 11. Project structure

```
(repo root)
├─ app/
│  ├─ layout.tsx              # Inter, globals, normal viewport; every tab's title is "Bookd"
│  ├─ globals.css             # Tailwind theme from section 4
│  ├─ page.tsx                # the public booking page (renders BookingFlow)
│  ├─ error.tsx               # error boundary: "Something went wrong."
│  ├─ manifest.ts             # home-screen name "Bookd"
│  ├─ b/[token]/
│  │  ├─ page.tsx             # manage booking
│  │  ├─ actions.ts           # cancelBooking
│  │  └─ calendar.ics/route.ts
│  ├─ admin/
│  │  ├─ login/page.tsx
│  │  ├─ actions.ts           # login, logout
│  │  └─ (app)/               # everything behind requireAdmin()
│  │     ├─ layout.tsx        # top bar and tabs
│  │     ├─ page.tsx          # Bookings day view
│  │     ├─ bookings/         # new/page.tsx, actions.ts (arrived, cancel, owner booking)
│  │     ├─ services/         # page.tsx, [id]/page.tsx, actions.ts
│  │     ├─ staff/            # page.tsx, [id]/page.tsx, actions.ts
│  │     ├─ time-off/         # page.tsx, actions.ts
│  │     └─ settings/         # page.tsx, actions.ts
│  └─ api/
│     ├─ catalog/route.ts
│     ├─ availability/route.ts
│     ├─ book/route.ts
│     └─ health/route.ts
├─ components/
│  ├─ ui/                     # Button, OptionTile, TextField, Screen, QrBlock
│  ├─ booking/                # BookingFlow (the step state machine), the six steps, ManageBooking, client.ts (API calls), types.ts
│  └─ admin/                  # forms, rows and small pieces used by admin pages
├─ lib/
│  ├─ db/
│  │  ├─ schema.ts            # section 7
│  │  └─ index.ts             # the pg Pool (attachDatabasePool), the Drizzle client, databaseIsUp()
│  ├─ slots/engine.ts, engine.test.ts      # section 8
│  ├─ availability.ts         # builds StaffDays from the database, the booking window
│  ├─ booking.ts              # createBooking core (section 9.1)
│  ├─ catalog.ts              # GET /api/catalog
│  ├─ manage.ts               # the manage link: find, show, cancel
│  ├─ admin-catalog.ts        # admin: services and staff
│  ├─ admin-bookings.ts       # admin: day view, check-in, cancel, time off
│  ├─ settings.ts             # getSettings()
│  ├─ time.ts                 # zone-aware helpers and labels
│  ├─ format.ts               # price, length and phone labels
│  ├─ validation.ts           # Zod schemas (public + admin)
│  ├─ rate-limit.ts           # in-memory limiter
│  ├─ reorder.ts              # ↑ ↓ ordering
│  ├─ admin-auth.ts           # password check, session cookie, requireAdmin()
│  ├─ ics.ts                  # iCalendar text
│  ├─ demo-data.ts
│  └─ api.ts                  # json(), apiError(), serverError() helpers
├─ drizzle/                   # generated SQL migrations (committed)
├─ drizzle.config.ts
├─ neon.ts                    # Neon project policy (from neon init); .neon links the project (git-ignored)
├─ docs/SPEC.md
├─ .env.example
└─ vitest.config.mts
```

**Booking flow state machine** (`components/booking/BookingFlow.tsx`, rendered by `app/page.tsx`):

```ts
type Step =
  | { step: "service" }
  | { step: "staff"; serviceId: string }
  | { step: "time"; serviceId: string; staffId: string | "any"; notice?: "taken" }
  | { step: "details"; serviceId: string; staffId: string | "any"; slot: SlotDTO; dayLongLabel: string }
  | { step: "done"; result: BookingResult }
  | { step: "error"; kind: "server" | "rate" };
```

Each forward move calls `history.pushState`, and a `popstate` listener goes back one step, so the phone's back button works. Done and Error replace the history entry instead, so Back from Done doesn't reopen a used Details step.

**`lib/time.ts`** takes the zone as an argument (`nowIn(zone)`, `atTime(date, "HH:mm", zone)`, `parseIn(iso, zone)`, `timeLabel`, `dayLabels`). Nothing outside it creates zoned `DateTime`s.

**npm scripts:** `dev`, `build`, `start`, `lint`, `test`, plus `db:generate` (`drizzle-kit generate`), `db:migrate` (`drizzle-kit migrate`) and `vercel-build` (`drizzle-kit migrate && next build`), so every Vercel deploy applies new migrations to its own database first. `drizzle.config.ts` loads `.env.local` with `process.loadEnvFile` when the file exists and uses `DATABASE_URL_UNPOOLED`, since migrations must not go through the pooler. Checked Dec 5, 2026: Vercel's docs only mention the `build` script, but the build logs show Vercel runs `npm run vercel-build` when that script exists, with no Build Command override set. `build` stays plain `next build`, so a local build never touches the database.

## 12. Security and privacy

Three things must never happen: someone other than the owner sees customer details or changes the schedule, a secret leaks, or two customers get the same time.

**Owner login**

- `ADMIN_PASSWORD` is compared with a timing-safe comparison of SHA-256 hashes, so length doesn't leak.
- At most 5 failed logins per IP per 15 minutes (in memory).
- On success, set an `admin` cookie: `<expiry>.<HMAC-SHA256(expiry, SESSION_SECRET)>`, `httpOnly`, `Secure` whenever the request came over HTTPS (always on Vercel; plain http only in local development, including on a phone over Wi-Fi), `SameSite=Lax`, `Path=/admin`, 30 days. `requireAdmin()` checks the signature (timing-safe) and the expiry and redirects to `/admin/login` otherwise. It calls `connection()` first: with Cache Components the check must run per request, never in a prerender. The parts of admin pages that call it sit inside `<Suspense>`, so a visitor who isn't logged in gets a streamed redirect to the login page (HTTP 200 with a refresh) and none of the page's content. `SESSION_SECRET` must be at least 32 characters.
- Every admin page **and** every admin server action calls `requireAdmin()`. Server actions get Next.js's built-in origin check against cross-site posts.
- To change the password or log out every device: change the env var (and `SESSION_SECRET`) in Vercel and redeploy.

**Public page**

- `/api/book` is rate-limited per IP and capped at 3 upcoming bookings per phone. In-memory limits aren't shared between serverless instances; that's acceptable for v2 (a CAPTCHA is in the backlog).
- Manage tokens are 32 random bytes from `crypto.randomBytes`, unguessable. The manage page shows the first name only, never the phone.
- Public routes never return other customers' details: availability returns times only.

**Personal data**

- The app now **stores** customer names and phone numbers. Collect only those two fields.
- Under the phone field: "So we can reach you about your booking." Before a real business uses it, add a short privacy note (who stores the data, why, how to ask for deletion) and get the owner's OK. In Alberta, private businesses fall under PIPA; elsewhere check the local law.
- Logs record routes, status codes, durations and error types, **never names or phone numbers**. Never log request bodies.
- Deleting old customer data automatically is in the backlog. Until then the owner can ask you to remove a customer's bookings.

**Secrets and dependencies**

- `.env.local` is in `.gitignore`. If a secret is ever committed, rotate it straight away (new Neon password, new `ADMIN_PASSWORD`, new `SESSION_SECRET`).
- Keep dependencies few. Run `npm audit` and update packages once a month.

## 13. Build plan

Each Part ends with something that works. Send the prompts in order, one at a time; test and commit between prompts. `CLAUDE.md` already gives the agent the master context.

### Part 1: Reset and database

**Goal:** the kiosk and Setmore code is gone, the database exists with every table, and the app builds and deploys again.

**Before you start:** "Database setup" in section 14 is done (Dec 5, 2026): the project is linked to Neon, `.env.local` has the connection strings, and `lib/db/index.ts` plus the database check in `/api/health` already exist.

**Prompt 1.1: remove the kiosk**

```
Read docs/SPEC.md sections 1, 4, 6 and 11. Part 1, prompt 1.1 only.
We're turning the v1 Setmore walk-in kiosk into the v2 general booking app. Remove what no longer applies:
- Delete lib/setmore/, config/, fixtures/, scripts/ (if empty), proxy.ts, lib/kiosk-auth.ts, lib/hours.ts, lib/health.ts, lib/client.ts, lib/slots/ (engine and today, with their tests; Part 2 rewrites them), components/screens/, components/ui/Banner.tsx, and app/api/status, services, slots and book. Delete the tests of anything you delete.
- Replace app/page.tsx with a placeholder Screen that says "Booking page coming soon."
- Make app/api/health return only { ok, db } (drop the Setmore check, keep databaseIsUp from lib/db).
- Rename lib/speed-bump.ts to lib/rate-limit.ts as a generic limiter: allow(key, limit, windowMs, now?) and a reset for tests. Update its tests.
- Make lib/time.ts take the time zone as an argument (section 11) instead of importing config. Drop the Setmore-specific parts of lib/validation.ts and lib/api.ts (upstreamError); keep what Part 3 can reuse.
- Apply section 4: the new globals.css, a normal viewport (zoom allowed), the new type scale and touch sizes in components/ui, Button gets a danger variant. Update app/layout.tsx and app/manifest.ts names to "Booking App".
- Update .env.example to section 10.
npm test and npm run build must pass. List what you deleted, kept and changed.
```

**Prompt 1.2: the database**

```
Read docs/SPEC.md sections 6, 7, 10 and 11. Part 1, prompt 1.2 only.
1. Install drizzle-orm, and drizzle-kit as a dev dependency. No other packages (pg, @vercel/functions and @neon/env are already installed).
2. Write lib/db/schema.ts with every table, column, default, check, foreign key and index in section 7. In lib/db/index.ts, add a Drizzle client (drizzle-orm/node-postgres) on top of the existing getPool(), created lazily like the pool. Server only.
3. Write drizzle.config.ts (loads .env.local with process.loadEnvFile when it exists, uses DATABASE_URL_UNPOOLED) and the npm scripts db:generate, db:migrate and vercel-build from section 11.
4. Generate the first migration. Then add a custom migration (drizzle-kit generate --custom) with the btree_gist extension, the appointments_no_overlap exclusion constraint from section 7, and the insert of the default settings row.
5. lib/settings.ts: getSettings() reads the single row.
Run npm run db:migrate against the database in .env.local and show me the result. Tell me exactly how to check the tables in the Neon console.
```

**Done when**

- [ ] `npm test` and `npm run build` pass.
- [ ] In the Neon console (Tables, on the branch in .env.local), every table from section 7 exists, `settings` has one row, and the constraint `appointments_no_overlap` is listed on `appointments`.
- [ ] `http://localhost:3000/api/health` shows `{"ok":true,"db":"ok"}`.
- [ ] Vercel env vars are set (section 14), a push deploys, the build log shows "migrations applied successfully", and the live `/api/health` is OK.

### Part 2: Slot engine v2

**Goal:** availability logic for many staff, split hours, time off and buffers, fully unit-tested before any screen uses it.

**Prompt 2.1: engine, tests first**

```
Read docs/SPEC.md section 8. Part 2, prompt 2.1 only.
1. Write lib/slots/engine.test.ts first, with every test in the table in section 8 (Vitest, fixed dates, Luxon in America/Edmonton).
2. Then implement lib/slots/engine.ts (fits, findSlots, pickStaff) exactly per the rules in section 8 until all tests pass.
Pure functions only: no database, no Date.now(), no settings import. Show me the test output.
```

**Prompt 2.2: availability from the database**

```
Read docs/SPEC.md sections 7, 8 and 11. Part 2, prompt 2.2 only.
Write lib/availability.ts:
- pure helpers: windowsFor(date, weeklyHours, zone) and the booking-window date list (today through today + maxDaysAhead - 1, in the zone), with unit tests including the daylight-saving windowsFor test from section 8
- getAvailability({ serviceId, staffId | "any", fromDate, toDate, noticeMin, now }): loads in as few queries as possible the service, the candidate staff (active, offering the service), their weekly hours, time off (theirs and everyone's) and non-cancelled appointments overlapping the range, builds a StaffDay per staff per date, runs findSlots, and returns days with their slots and the per-staff booking counts per day (for pickStaff)
No routes or screens yet. Add a small test-only script or a temporary log that I can remove, so I can see real output against the dev database with some hand-entered rows.
```

**Done when**

- [ ] `npm test` passes: all engine and availability helper tests.
- [ ] With staff, hours and a booking entered by hand in the Neon console (dev), `getAvailability` skips the booked time and respects the hours.

### Part 3: Public booking page

**Goal:** a customer can book, see Done, add it to their calendar and cancel it, against the dev database.

**Before you start:** enter one service, one staff member and their weekly hours by hand in the Neon console (or wait for demo data in Part 4.1 and do Part 3 after it; your choice).

**Prompt 3.1: API**

```
Read docs/SPEC.md sections 2, 3.1, 7, 8, 9.1 and 12. Part 3, prompt 3.1 only.
1. lib/format.ts: price, length and phone labels per the copy rules, with tests.
2. lib/validation.ts: the public booking schema (section 3.1 name and phone rules), with tests.
3. lib/booking.ts: createBooking per steps 2–8 in section 9.1, used later by the admin too (options: source, noticeMin, window, whether limits apply). Catch the 23P01 exclusion error (check error.code, then error.cause?.code) and tell me what the error actually looks like.
4. The routes: GET /api/catalog, GET /api/availability, POST /api/book (with the rate limit in step 1). Every error uses the codes in section 9.1. Never log names, phones or request bodies.
Then give me PowerShell commands (Invoke-RestMethod) to try each route, including a double booking of the same time.
```

**Prompt 3.2: booking screens**

```
Read docs/SPEC.md sections 3.1, 4 and 11. Part 3, prompt 3.2 only.
Build the booking flow in app/page.tsx as the state machine in section 11, with step components in components/booking, wired to the Part 3.1 routes:
- Service, Staff (skipped when only one person offers the service), Time (day row + time grid, loading and empty states), Details, Done, Error, exactly as the wireframes and copy in section 3.1
- the phone back button via pushState/popstate as described in section 11
- the SLOT_TAKEN, PHONE_LIMIT, BOOKING_CLOSED and RATE_LIMITED handling from section 9.1
- every client fetch times out after 10 s and goes to the Error step
- a 150 ms fade between steps, off under prefers-reduced-motion
Design for a phone (390x844) first and check it at 1280 wide. No new packages.
```

**Prompt 3.3: manage and calendar**

```
Read docs/SPEC.md sections 3.1 (Manage booking) and 9.2. Part 3, prompt 3.3 only.
1. lib/ics.ts: a pure function that builds the iCalendar text for one booking (UTC times, CRLF line endings, escaped text), with tests.
2. app/b/[token]/calendar.ics/route.ts serving it as text/calendar with a sensible filename.
3. app/b/[token]/page.tsx and the cancelBooking server action, with every state and the inline confirm from section 3.1.
4. Link Done's buttons to both.
```

**Done when**

- [ ] On your phone (`npm run dev -- -H 0.0.0.0`, then `http://<computer-ip>:3000`), the full flow works from Service to Done.
- [ ] A booked time disappears for the next customer, for that staff member only.
- [ ] "Anyone" spreads bookings between staff, and Done names the person.
- [ ] Booking the same time from two browser tabs: one succeeds, the other shows "That time was just taken."
- [ ] Add to calendar works on iPhone and on a laptop. Cancelling frees the time.
- [ ] Phone back button goes back one step.

### Part 4: Owner admin

**Goal:** the owner can run the business from `/admin` without touching code or the database console.

**Prompt 4.1: login, layout and settings**

```
Read docs/SPEC.md sections 3.2 (Login, Settings), 9.3, 10 and 12. Part 4, prompt 4.1 only.
1. lib/admin-auth.ts: password check, signed session cookie and requireAdmin() exactly as in section 12, with tests for signing, verifying, expiry and tampering.
2. /admin/login with the login and logout actions and the failed-login limit.
3. app/admin/(app)/layout.tsx: the top bar and tabs from section 3.2 (pages that don't exist yet can show "Coming soon").
4. The Settings page and saveSettings, including the time zone select and note, the booking page link with Copy link and the QR code (QrBlock), and Load demo data (lib/demo-data.ts from section 7) shown only on an empty install.
Every admin page and action calls requireAdmin() first.
```

**Prompt 4.2: services and staff**

```
Read docs/SPEC.md sections 3.2 (Services, Staff) and 9.3. Part 4, prompt 4.2 only.
Build the Services list and edit pages and the Staff list and edit pages with every field, rule and message in section 3.2: reorder with up/down, show/hide, delete (blocked for staff with upcoming bookings), staff services, and weekly hours with several ranges per day. Save a staff member's details, services and hours together in one db.transaction. Validate every form with Zod on the server and show field errors inline.
```

**Prompt 4.3: bookings and time off**

```
Read docs/SPEC.md sections 3.2 (Bookings, New booking, Time off), 8 and 9.3. Part 4, prompt 4.3 only.
1. The Bookings day view at /admin with the date and staff filters in the URL, Arrived and Cancel with confirm, cancelled rows in muted, and the empty state.
2. New booking: the form, adminAvailability for the time options, and adminCreateBooking through lib/booking.ts (notice 0, up to 365 days, no rate or phone limit).
3. The Time off page: list, add (for everyone or one person, with the "has N bookings during this time" note) and remove.
```

**Done when**

- [ ] Logging in with a wrong password fails; 6 wrong tries locks you out for 15 minutes; logout works; `/admin` while logged out goes to login.
- [ ] On an empty dev database, Load demo data fills everything and the public page works straight away.
- [ ] Every Settings field changes what the public page shows (try booking off, notice, days ahead, time step).
- [ ] Hidden services and inactive staff disappear from the public page. Weekly hours and time off change the open times.
- [ ] A phone-in booking added in the admin blocks the time on the public page.
- [ ] Arrived and Cancel work, and a cancelled time opens up again.

### Part 5: Polish, hardening and launch

**Goal:** something you'd be happy to show a business owner or put in your portfolio.

**Prompt 5.1: polish pass**

```
Read docs/SPEC.md sections 2, 3 and 4. Part 5, prompt 5.1 only.
Do a polish pass without adding features:
- Compare every public and admin screen with the wireframes, copy and sizes in sections 3 and 4. List the differences, then fix them.
- Go through every row of the failure table in section 2 and tell me how each is handled; fix any gaps.
- Tap targets, colour contrast, labels on every input, aria-labels on icon-only buttons, focus order, usable with VoiceOver.
- Remove unused code, console.log calls and unused dependencies (react-qr-code stays).
- npm run build passes with no type or lint errors.
```

**Prompt 5.2: operations**

```
Read docs/SPEC.md sections 10, 11 and 14. Part 5, prompt 5.2 only.
- Write README.md: what the app is, local setup, Neon setup, env vars, migrations, deploying a new install for a business, the admin, and a link to docs/SPEC.md.
- Check app/manifest.ts and the page metadata (every tab says "Bookd"; changed Dec 6, 2026 from "business name on public pages, Admin on admin pages").
- Make sure .env.example matches section 10 and nothing secret is committed.
```

**Launch checklist (for each business)**

- [ ] New Neon project, Vercel project and env vars (section 14). Vercel Pro if it's for real commercial use.
- [ ] Owner sets Settings, services, staff, hours; makes a test booking and cancels it.
- [ ] Privacy note agreed with the owner (section 12).
- [ ] Optional custom domain, e.g. `book.<their-domain>`.
- [ ] UptimeRobot monitor on `/api/health`: 5-minute checks, email alerts to you.
- [ ] Print the QR code from Settings.

### Part 6+: Backlog

Build these only when there's a real need. Effort: S = one session, M = two or three, L = more.

| Feature | Why it helps | Effort | Notes |
| --- | --- | --- | --- |
| Email confirmations and reminders | Customers don't forget; manage link arrives by email | M | Email provider (e.g. Resend), optional email field, a cron for reminders |
| Text reminders | Fewer no-shows | M | SMS provider, per-text cost, consent wording |
| No-show status and stats | Owner sees who doesn't turn up | S | Extra status; a small weekly count |
| Reschedule from the manage page | Fewer cancel-and-rebook steps | M | Reuse the Time step |
| Walk-in mode (the v1 kiosk) | In-store iPad check-in for today | M | The v1 screens are in git history; book with `source: "kiosk"` |
| Branding: logo and one accent colour | Looks like their business | S | One extra token, an uploaded image |
| Customer list and history by phone | Owner sees regulars | M | Read-only view over appointments |
| Automatic data clean-up | Privacy: delete customer details after N months | S | Vercel Cron; setting for N |
| CAPTCHA on booking | Stops bots | S | Cloudflare Turnstile |
| Staff logins | Each person sees their own day | M | Needs real accounts |
| Many businesses on one site (SaaS) | One deploy for every client | L | Accounts, per-business data isolation, billing |
| Payments and deposits | Fewer no-shows | L | Stripe |
| Google Calendar sync | Owner keeps their calendar | L | OAuth, two-way sync is hard |
| International phone numbers, other languages | More businesses | M | Move all copy into one file first |

For any backlog item, use the same spec-first prompt:

```
Read docs/SPEC.md. We are adding the backlog item "<feature name>" from Part 6.
First, update the spec: change or add the relevant sections (screens, copy, data model, API, tests) and show me the changes. Wait for my OK.
Then implement it with tests, without changing unrelated code.
```

## 14. Setup, deployment and runbook

### Database setup (done for your install on Dec 5, 2026)

Your install is linked to the Neon project **Bookd** (`still-night-49826428`), branch `production`, in AWS US West 2. This is how it was done, and how to repeat it for another business:

1. Install the Neon CLI once: `npm i -g neon@latest`.
2. Create the project in the Neon console (or let `neon init` create one), then in the project folder run:

   ```powershell
   neon init -y --org-id <org id> --project-id <project id> --branch production --services postgres
   neon deploy
   ```

   `neon init` signs you in through the browser, links the folder (the git-ignored `.neon` file), writes `neon.ts` and installs `@neon/config` and `@neon/env`. It also installs Neon's plugin and skills for your coding agents. `neon deploy` applies `neon.ts` and writes `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and the `NEON_*` variables into `.env.local`.
3. Add the rest to `.env.local` by hand (from Part 4):

   ```
   ADMIN_PASSWORD=<a long passphrase>
   SESSION_SECRET=<64 hex characters>
   ```

   Make the secret in PowerShell with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

**A separate dev database.** Right now `.env.local` points at the `production` branch. That's fine while there's no real data. Before a real business uses the install, run `neon checkout dev --create` and use that branch's strings locally and on Vercel previews. Note: the branch policy in `neon.ts` gives new branches a 7-day expiry (`ttl: "7d"`); remove or raise it if you want a long-lived `dev` branch.

### Vercel environment variables

In Vercel: your project → **Settings** → **Environment Variables**. Add each variable, ticking the environments shown:

| Name | Production | Preview and Development |
| --- | --- | --- |
| `DATABASE_URL` | `production` branch, pooled | dev branch, pooled (until then, the same as Production) |
| `DATABASE_URL_UNPOOLED` | `production` branch, direct | dev branch, direct (until then, the same as Production) |
| `ADMIN_PASSWORD` | the owner's password | your own test password |
| `SESSION_SECRET` | a new random value | a different random value |

Then redeploy (Deployments → the latest → ⋯ → **Redeploy**). Delete the old v1 variables (`SETMORE_*`, `KIOSK_SECRET`, `MOCK_FAIL`).

**Migrations on deploy:** leave the Build Command at its default. Vercel runs the `vercel-build` script when it exists (the build log shows `Running "npm run vercel-build"`), so every deploy applies new migrations to the database of its own environment before building. If migrations fail, the deploy fails and the previous version stays live.

### Runbook

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Every page shows "Something went wrong" | Database down or `DATABASE_URL` wrong | Check `/api/health`, the Vercel logs and Neon's status page |
| Deploy fails at "drizzle-kit migrate" | A migration doesn't apply to that database | Read the build log; fix the migration locally against the dev branch, push again |
| Times are off by an hour or more | Wrong time zone in Settings, a time made outside `lib/time.ts`, or old time zone data on the server (e.g. Alberta's 2026 change) | Check Settings; check the Node.js version in Vercel (Settings → Build and Deployment); rerun the time tests |
| A time is offered during a break | The break isn't a gap in weekly hours or time off | Split the day's hours, or add time off |
| Owner can't log in | Wrong password, or locked out after 5 tries | Wait 15 minutes; if forgotten, set a new `ADMIN_PASSWORD` in Vercel and redeploy |
| Customer lost their manage link | No email in v2 | The owner cancels it from Bookings |
| Two bookings at the same time | Should be impossible: the constraint blocks it | Check the two rows' `staff_id` and `status`, and that the constraint exists in that database |

**Monthly maintenance**

- [ ] Read the Vercel logs and uptime alerts for errors.
- [ ] Check Neon usage against the free-tier limits.
- [ ] Run `npm audit`, update minor package versions, run the tests and deploy.

## Appendix

### A. Master context prompt

This is the content of `CLAUDE.md`:

```
You are helping me build "Bookd", a minimalist web app that any small business can run to take bookings. The owner sets up staff, services and weekly hours in a password-protected admin, and customers book open times from a public booking page on their phone. One business per install. The full spec is in docs/SPEC.md. Read it before doing anything and treat it as the source of truth.

Rules for every session:
- Build only the Part and prompt I name. Don't start the next one.
- Stack: Next.js App Router + TypeScript, Tailwind CSS v4, Luxon, Zod, Vitest, react-qr-code, Drizzle ORM with Neon Postgres. Don't add packages, tables, columns or new screens without my OK. If the spec looks wrong or is missing something, stop and tell me.
- Times are stored as UTC timestamptz. All date maths and labels use the business time zone from settings, through lib/time.ts. The browser never talks to the database.
- The database constraint is what prevents double booking; app checks are for friendly messages.
- Every admin page and every admin server action calls requireAdmin() first.
- Minimalism: fewest screens, fewest fields, small readable components, no clever abstractions. Use only the design tokens in section 4 and the copy in section 3.
- Never log names or phone numbers. Never commit secrets.
- After each change: run npm test and npm run build and fix any errors. Then summarize what changed and what I should test by hand.
```

### B. Glossary

| Term | Meaning here |
| --- | --- |
| Install | One deployed copy of the app (one Vercel project + one Neon database) for one business |
| Window | A stretch of working hours for one staff member on one date |
| Busy range | Time a staff member can't take a booking: a booking (including its clean-up time) or time off |
| Slot | A start time the engine says fits for at least one staff member |
| Buffer / clean-up time | Minutes blocked after a service, not shown to customers |
| Minimum notice | How soon from now the earliest bookable time is |
| Manage token | The random part of `/b/<token>`: the customer's private link to their booking |
| Exclusion constraint | A Postgres rule that rejects two overlapping, non-cancelled bookings for the same staff member |
| Migration | A versioned SQL file in `drizzle/` that changes the database schema |
| Neon branch | A copy of the database for development, separate from production |
