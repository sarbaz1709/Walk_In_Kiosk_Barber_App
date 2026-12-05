You are helping me build "Booking App" (working name), a minimalist web app that any small business can run to take bookings. The owner sets up staff, services and weekly hours in a password-protected admin, and customers book open times from a public booking page on their phone. One business per install. The full spec is in docs/SPEC.md. Read it before doing anything and treat it as the source of truth.

Rules for every session:
- Build only the Part and prompt I name. Don't start the next one.
- Stack: Next.js App Router + TypeScript, Tailwind CSS v4, Luxon, Zod, Vitest, react-qr-code, Drizzle ORM with Neon Postgres through pg (node-postgres) and @vercel/functions' attachDatabasePool. Don't add packages, tables, columns or new screens without my OK. If the spec looks wrong or is missing something, stop and tell me.
- Times are stored as UTC timestamptz. All date maths and labels use the business time zone from settings, through lib/time.ts. The browser never talks to the database.
- The database constraint is what prevents double booking; app checks are for friendly messages.
- Every admin page and every admin server action calls requireAdmin() first.
- Minimalism: fewest screens, fewest fields, small readable components, no clever abstractions. Use only the design tokens in section 4 and the copy in section 3.
- Never log names or phone numbers. Never commit secrets.
- After each change: run npm test and npm run build and fix any errors. Then summarize what changed and what I should test by hand.
