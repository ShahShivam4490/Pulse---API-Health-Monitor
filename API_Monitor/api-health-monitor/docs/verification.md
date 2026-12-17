# Verification

Completed: production build succeeded; standalone preview build succeeded; 80 automated checks passed (69 backend, 11 frontend). Frontend checks render React components and exercise the sample API workflow; they do not automate a browser. Browser inspection was also unavailable because the computer-use browser host could not be reached.

- Production React build: run `npm run build`.
- Self-contained sample preview: run `npm run preview:build`, then open `preview.html`.
- Jest suite: run `npm test`. Covers HTTP routing/validation without listening sockets, health evaluation, URL guards, and environment references.

## Environment limitations

This agent environment refuses local listening sockets (`listen EPERM`), so full Express + MongoDB startup and live network checks could not be exercised here. The Postman CLI is available (1.75.0), but `postman init --json` failed in macOS credential access (`SecItemCopyMatching failed -50`, exit 139), and `postman status` is unsupported. Organization consumer/contract discovery, workspace initialization, and CLI simulation were therefore unavailable. Local contract and automated checks are kept in this repository.

The standalone preview uses an explicitly labeled browser-local sample API. Passing preview checks establishes interface behavior only. It is not evidence about the real HTTP checker, database, scheduler, or webhook delivery.

## Full integration check after local startup

1. Start with `npm run dev` (or set `MONGO_URI` in `server/.env`).
2. Create a public GET monitor. Run Test request and verify the returned rules, HTTP code, and timing.
3. Save it. Check now should store a result and update the charts and overview.
4. Pause; verify manual checks are disabled. Resume; verify checks can run again.
5. Edit rules to expect a different status and set failuresToOpen=1. Run a check; verify an incident opens. Restore the correct rule and run again; verify recovery.
6. Add a server env key, restart, and reference it from a sensitive header. Confirm GET /api/monitors returns the reference rather than its value.
7. Configure a webhook env reference and verify opened/recovered JSON at your own receiver.
8. Delete the monitor. Verify its checks and incidents are removed.
