# Walk-in Kiosk

An iPad web app for a one-barber shop. Walk-ins pick a service, see today's open
start times and book one in about 15 seconds. Each booking goes straight into the
shop's Setmore calendar. The app stores nothing itself.

The full spec, which is the source of truth for every decision, is in
[docs/SPEC.md](docs/SPEC.md).

Stack: Next.js (App Router) + TypeScript, Tailwind CSS v4, Luxon, Zod, Vitest,
react-qr-code. Hosted on Vercel.

## Local setup

You need Node.js (LTS) and Git.

```powershell
git clone https://github.com/sarbaz1709/Walk_In_Kiosk_Barber_App.git
cd Walk_In_Kiosk_Barber_App
npm install
copy .env.example .env.local
```

Fill in `.env.local` (see below; for local work `SETMORE_MODE=mock` and a
`KIOSK_SECRET` are enough), then:

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app at http://localhost:3000 |
| `npm test` | Runs the unit tests (slot engine, validation, kiosk auth, speed bump, health) |
| `npm run build` | Production build; must pass before every deploy |
| `npm run lint` | Lint check |

To use the kiosk locally, open `http://localhost:3000/setup?key=<KIOSK_SECRET>`
in Chrome once. Without that you'll see "This page only works on the shop's kiosk."

## Environment variables

Put them in `.env.local` locally and in Vercel under Settings → Environment
Variables. `.env.local` is git-ignored: never commit it. None of these may use the
`NEXT_PUBLIC_` prefix.

| Name | Value | Notes |
| --- | --- | --- |
| `SETMORE_MODE` | `mock` or `live` | `mock` = fake in-memory Setmore. Only `mock` exists until Part 3. |
| `SETMORE_BASE_URL` | `https://developer.setmore.com/api/v2` | Live mode only |
| `SETMORE_REFRESH_TOKEN` | secret, from Setmore | Live mode only. Server only. |
| `SETMORE_ACCOUNT_ID` | `acc_…` | Live mode only |
| `SETMORE_STAFF_KEY` | `staff_…` | Live mode only. The barber's staff id. |
| `KIOSK_SECRET` | 64 random hex characters | Registers the iPad. Generate with `openssl rand -hex 32`. |
| `MOCK_FAIL` | empty, `taken` or `down` | Development only. `taken` = the next booking hits a "slot taken" race; `down` = every Setmore call fails. |

Use different values for development (test Setmore account) and production (the
shop's account).

## Deploying

Vercel builds and deploys on every `git push`:

- A push to `main` updates the live site.
- A push to any other branch creates a preview with its own URL. Use a branch
  once the kiosk is in the shop, so nothing untested reaches the iPad.

```powershell
npm test
npm run build
git add -A
git commit -m "Describe the change"
git push
```

After changing an environment variable in Vercel, redeploy (Deployments → ⋯ →
Redeploy). New values only apply to new deployments.

`GET /api/health` answers `200 { ok: true, mode, setmore: "ok" }`, or `503` with
`setmore: "down"` when Setmore can't be reached. The Setmore check is cached for
5 minutes. Point an uptime monitor (UptimeRobot or Better Stack) at it with
5-minute checks and email alerts.

## Registering the iPad

Only a device that has visited the setup link can use the kiosk. Everyone else
sees "This page only works on the shop's kiosk." Full setup steps are in section
14 of the spec. In short:

1. Settings → Display & Brightness → Auto-Lock → Never. Turn on a Focus mode so
   no notifications pop up.
2. In Safari, open `https://<your-domain>/setup?key=<KIOSK_SECRET>`. The easiest
   way is to email the link to yourself, open it on the iPad, then delete the
   email.
3. Share → Add to Home Screen, named "Walk-ins". From now on open it from that
   icon. It opens full screen, and because the icon keeps the setup address, it
   re-registers every time it opens.
4. Settings → Accessibility → Guided Access → On, with a passcode. Open Walk-ins,
   triple-click the top (or Home) button and tap Start.
5. Make one test booking end to end, then delete it in Setmore.

If the iPad is lost, change `KIOSK_SECRET` in Vercel and redeploy. The old
registration and the old icon stop working at once. On the replacement iPad,
add the icon from the new setup link.

`/setup` is handled in `proxy.ts`: it checks the key, sets the kiosk cookie and
shows the kiosk at that same address (no redirect).

## Troubleshooting

See the runbook in section 14 of the spec for common symptoms and fixes.
