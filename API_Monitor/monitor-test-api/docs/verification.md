# Verification evidence

- `npm test`: **26 passed, 0 failed**, exit 0. These execute the real standalone route handler with in-memory HTTP-like request/response streams and test the timer with controlled time. Covers healthy/error/content-mismatch responses, delayed routes, POST JSON, invalid/oversized bodies, wrong methods, optional auth, control-page transitions, origin checks, HEAD, and disconnect cancellation.
- `node --check`: startup and launcher scripts parse successfully.
- `npm start`: attempted in this agent environment; listening was refused with `EPERM`. The server is not running here. Actual HTTP transport and interaction with the running Pulse + MongoDB app remain unverified here.
- `npm run check:live`: saved executable check for a user-run server. Exercises real HTTP statuses/content, a 2-second response, client timeout, JSON echo, outage, and recovery. It restores the original switchable state. Not run here because startup was blocked.
- `postman collection lint postman/collections/test-apis`: **6 files scanned, 0 errors, 0 warnings**, exit 0. This is structural validation; it does not establish live behavior. Workspace initialization was not retried because this session already encountered a Postman credential-store failure.
- All seven saved monitor examples were parsed successfully using Pulse’s actual monitor validation schema.
- Postman v3 saved requests are under `postman/collections/test-apis`. They retain assertions and the default loopback base URL. A collection run includes the deliberate 15-second endpoint; allow more than 15 seconds for request timeouts.

No files inside `api-health-monitor` were changed. The optional `npm run pulse` launcher changes only the child process environment (`ALLOW_PRIVATE_TARGETS=true`) so the existing monitor can reach these local practice URLs. It does not persist that setting. The practice API has no external dependencies, MongoDB, or outbound provider calls.
