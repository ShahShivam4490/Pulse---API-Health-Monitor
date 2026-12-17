# Pulse API contract

Local, single-user API; all routes are under `/api`. Responses are JSON. Errors use `{ "error": "message", "details": [...] }` with 400 for invalid inputs, 404 for missing resources, 409 for conflicting checks, 429 for rate limits, and 500 for unexpected errors. Monitor IDs are MongoDB ObjectIds. No authentication is included; bind to localhost by default.

| Method | Path | Result |
| --- | --- | --- |
| GET | /health | Database readiness |
| GET | /overview | Counts, actual uptime/latency, deltas and 24h time series |
| GET | /monitors | Monitor DTO array with 24h summary and sparkline |
| POST | /monitors | Create monitor, 201 |
| GET | /monitors/:id | Monitor DTO |
| PUT | /monitors/:id | Replace editable configuration |
| DELETE | /monitors/:id | Cascade delete checks/incidents, 204 |
| PATCH | /monitors/:id/pause | `{ paused: boolean }`, updated DTO |
| POST | /monitors/:id/check | Run and store a real check; paused monitors return 409 |
| GET | /monitors/:id/checks?limit=20 | Latest checks, limit 1–100 |
| GET | /monitors/:id/stats | 24h/7d/30d uptime, p95, check totals, errors, 90-day history |
| GET | /monitors/:id/series?range=24h | Buckets for 1h, 24h or 7d |
| POST | /test-request | Validate and execute configuration without storing a check |
| GET | /incidents?status=open&monitorId=:id | Latest 200 incidents, optional open/resolved filter |
| GET | /settings | Notification and monitor defaults |
| PUT | /settings | Update notification/default settings |

Monitor input: name (1–100 characters), public HTTP(S) URL, method (GET/HEAD/POST/PUT/PATCH/DELETE), headers (key/value pairs), body string, intervalSec (60–3600), timeoutMs (1000–30000), rules: expectedStatus (e.g. 200-299, 200,204), maxResponseMs (1–60000), bodyContains string, failuresToOpen (1–10). Sensitive header values must reference server/.env variables (e.g. Bearer {{API_KEY}}); only references are persisted. The server resolves variables immediately before outbound requests. Server validates DNS and redirect destinations, limits request body size, masks sensitive header values on read, and preserves masks on edit. Test requests accept masked headers only with `monitorId`, resolving them from that monitor.

Settings: webhookUrl (empty or {{ENV_VAR}} reference resolving to public HTTP(S)), notifyOnOpen, notifyOnRecovery, notifyOnDegraded booleans, defaultIntervalSec (60–3600), defaultMaxResponseMs (1–60000), retentionDays (30 or 90). Retention changes update the MongoDB TTL index. Degraded checks count as reachable for uptime. Incidents open only after consecutive `down` checks, resolve on the next reachable result, and emit configured JSON webhooks. No checks means null statistics, never fabricated uptime.
