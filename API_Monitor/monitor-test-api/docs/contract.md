# Practice API contract

Standalone, local-only server, default http://127.0.0.1:4100. No database. Responses are JSON except the human-readable home page and form redirects. JSON has `Cache-Control: no-store`. No public provider is called. Deterministic endpoints do not change each other's behavior.

| Method | Path | Status | Behavior |
| --- | --- | --- | --- |
| GET | / | 200 | Instructions and state controls in a browser |
| GET | /api/healthy | 200 | Fast, body includes `"status":"ok"` |
| GET | /api/slow | 200 | Waits 2 seconds, body includes `"status":"ok"` |
| GET | /api/down | 503 | Always unavailable |
| GET | /api/wrong-body | 200 | Body includes `"status":"maintenance"`, never the healthy marker |
| GET | /api/timeout | 200 | Waits 15 seconds, exceeding a monitor timeout of 5 seconds |
| POST | /api/echo | 200 | Echoes a JSON object or array of up to 16 KiB as `received` |
| GET | /api/switchable | 200/503 | Healthy/slow/down, changed explicitly from the home page |
| GET | /api/protected | 200/401/503 | Requires Bearer DEMO_API_KEY; disabled (503) when unset |
| GET | /control/state | 200 | `{ "mode": "healthy" }` (or slow/down) |
| POST | /control/state | 200/303 | JSON `{ "mode": "healthy\|slow\|down" }` or browser form; invalid mode 400, unsupported media 415 |

Unknown paths: 404. Known path with wrong method: 405 + Allow. Invalid JSON/body shape: 400. Unsupported media: 415. Payload over 16 KiB: 413. State is in memory, starts healthy, and resets on restart. The first five GET API paths and switchable/protected also support HEAD (same status/timing, no body). Slow/timeout timers are canceled when the caller disconnects.

The optional credential is read only from `.env`/process environment, compared without early-exit timing, and never returned. Control POSTs reject browser origins other than the current local origin. No webhooks, external notifications, external APIs, or persistent records are involved.
