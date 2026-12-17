# Pulse — API Health Monitor

React dashboard + Express API + MongoDB, built from `api-health-monitor-v2.html`.

## Preview the interface

Open `preview.html` directly in a browser. This is a clearly labeled sample workspace with generated history. Create/edit/delete, search, filters, pause/resume, chart ranges, and settings work locally in your browser. Sample checks do not send HTTP requests. Clear browser storage to reset it. Rebuild with `npm run preview:build`.

## Run the full application

Requires Node.js 22.12+ (or 20.19+).

```sh
cd api-health-monitor
npm run setup
npm run dev
```

Open http://localhost:5173. The API listens on http://127.0.0.1:5000. Without `MONGO_URI`, development starts a real local MongoDB automatically; its binary downloads on first startup and its data persists under `.data/mongo`. The workspace starts empty. To use generated sample history in an empty development database, run `DEMO_SEED=true npm run dev`. Subsequent checks are real requests and may change sample statuses.

To use your own MongoDB, set `MONGO_URI` in `server/.env`. The development runner loads this file before choosing the database mode. Use the same file for production connection settings. `server/.env.example` documents supported variables.

```sh
npm run build
npm start
```

Production Express serves the React build on port 5000. `npm start` requires your own running MongoDB. The server binds to loopback by default; this is a personal local tool with no login system. Configure `HOST` and authentication at your reverse proxy if deploying for other users.

## Credentials

`server/.env` is already created with empty placeholders. All `.env` variants are ignored by Git except `.env.example`. **Never put secrets in client env files or `VITE_*` variables.** The frontend receives only variable names, never resolved secret values.

```dotenv
MONGO_URI=mongodb+srv://USER:PASSWORD@CLUSTER/pulse
GITHUB_API_TOKEN=your-token
API_KEY=your-key
ALERT_WEBHOOK_URL=https://your-notification-endpoint
```

In the monitor form, use `Authorization` → `Bearer {{GITHUB_API_TOKEN}}` or `x-api-key` → `{{API_KEY}}`. Sensitive headers reject literal credentials. Request bodies also support `{{ENV_VAR}}` references. MongoDB stores the references; the checker resolves them on the server just before a request. Missing variables name the setting to fill in. Restart after editing `.env`.

In Settings, set **Webhook URL variable** to `{{ALERT_WEBHOOK_URL}}`. Notifications stay off until a URL is configured; the notification URL itself lives only in `.env`. The API validates the resolved public destination. Redirects do not forward sensitive headers to a different origin.

## Features

- Live overview, aggregated uptime/latency, real sparklines, status search/filtering.
- Monitor create/edit/delete, methods, headers, body, intervals, timeouts, status/content/speed rules.
- Ad-hoc test requests and stored manual/scheduled checks, with bounded concurrency.
- Incidents after configurable consecutive failures; recovery on the next reachable check.
- 1h/24h/7d charts, 90-day daily history, p95 latency, recent checks and error breakdowns.
- Persisted defaults, notification preferences, and 30/90-day retention through MongoDB TTL.
- DNS, IP and redirect validation; private destinations blocked by default.
- Mobile navigation, keyboard-accessible dialogs, form validation, empty and error states.

Uptime is the percentage of recorded checks that were reachable; degraded responses count as reachable. No recorded checks means no uptime number. Gaps are not invented. Pausing stops future scheduled requests; already-running requests may finish.

## Verification

```sh
npm test
npm run build
npm run preview:build
```

Tests cover rule priority/boundaries, validation, URL protection, env secret resolution, and Express routing. API routing tests execute the actual Express app without network sockets. They do not verify MongoDB persistence or live upstream behavior. See `docs/api.md` for the API contract and `docs/verification.md` for verification evidence and remaining checks.
