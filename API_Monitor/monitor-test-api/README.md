# Practice APIs for Pulse

This is a **separate project** beside `api-health-monitor`. It gives you services to watch in Pulse, including deliberately slow and broken ones. Nothing here modifies the API Health Monitor files. No installation, database, account, or API key is needed for the seven main examples.

## 1. Start the practice APIs

Open the Terminal app, paste these lines, and press Enter:

```sh
cd /Users/akash/Tech/RohitPlacement/monitor-test-api
npm start
```

Keep that Terminal window open. Open **http://127.0.0.1:4100** in your browser. You will see all the monitor details and three buttons for simulating an outage.

## 2. Start Pulse in another Terminal window

If Pulse is already running, stop it with **Ctrl+C** in its Terminal first. Open a second Terminal window and run:

```sh
cd /Users/akash/Tech/RohitPlacement/monitor-test-api
npm run pulse
```

Open **http://localhost:5173**. This starts your existing full Pulse app, allowing local/private endpoint checks **only for this testing session**. It does not edit Pulse’s `.env` or any other files. Starting Pulse normally later restores its usual private-address restrictions. Use this launch command for local practice only.

The standalone `preview.html` uses pretend data and cannot check these APIs. Use the full app at localhost:5173. The first full-app startup may download local MongoDB; existing Pulse dependencies must already be installed (`npm run setup` in the Pulse folder if needed).

## 3. Add your first monitor

Click **New monitor** and enter:

| Field | Enter this |
| --- | --- |
| Name | My working API |
| Method | GET |
| URL | http://127.0.0.1:4100/api/healthy |
| Check every | 1 minute |
| Timeout | 10 seconds |
| Expected status code | 200 |
| Max response time (ms) | 1000 |
| Response body contains | `"status":"ok"` |
| Open an incident after | 1 failed check |
| Headers | Leave empty |
| Body | Leave empty |

Click **Test request**, then **Create monitor**. The expected result is **Operational**. The first stored check may take a few seconds; you can click **Check now**.

## 4. Try the other examples

Use all the same settings as above, changing the name and URL. All use **GET**, except Echo.

| Name | URL | Expected result |
| --- | --- | --- |
| Working API | http://127.0.0.1:4100/api/healthy | Operational |
| Slow API | http://127.0.0.1:4100/api/slow | Degraded — responds after 2 seconds |
| Broken API | http://127.0.0.1:4100/api/down | Down — returns error code 503 |
| Wrong content | http://127.0.0.1:4100/api/wrong-body | Down — returns 200 but fails your content rule |
| Timeout API | http://127.0.0.1:4100/api/timeout | Down — **choose a 5-second timeout**; response takes 15 seconds |
| My switchable API | http://127.0.0.1:4100/api/switchable | You choose using the control page |
| Echo API | http://127.0.0.1:4100/api/echo | Operational — **choose POST**, with the header/body below |

For **Echo API**, add the header `Content-Type` with value `application/json`. Paste this into Body:

```json
{"message":"Hello from Pulse"}
```

`monitor-examples.json` contains the same seven configurations in Pulse’s API format for later developer use. It is a reference, not an import button in the current UI. These examples assume the default port 4100; if you change PORT in `.env`, update their URLs. The browser control page always shows the current port.

## 5. See an incident open and recover

1. Add **My switchable API** using its settings above. Start with **1 failed check**.
2. Open http://127.0.0.1:4100 and click **Down**.
3. Back in Pulse, open that monitor and click **Check now**. It should show Down and create an incident.
4. Return to the control page and click **Working**.
5. Run **Check now** again in Pulse. It should show Operational and mark the incident Resolved.
6. Try **Slow** to see Degraded. Degraded alone does not open an outage incident in Pulse.

Changing the control page affects only `/api/switchable`, not the other examples. Pulse updates on a check, not instantly when you press a control button. Restarting the practice server resets the switchable API to Working.

## Optional: try an API key later

All real credentials belong in `.env` files; these are ignored by Git. The optional `/api/protected` endpoint is disabled until configured.

1. Put a key of your choice in this project’s `.env` as `DEMO_API_KEY=...`.
2. Put the same value in `api-health-monitor/server/.env` as `DEMO_API_KEY=...`.
3. Restart both applications.
4. Create a GET monitor for `http://127.0.0.1:4100/api/protected`.
5. Add an `Authorization` header with value **`Bearer {{DEMO_API_KEY}}`**. Do not paste the actual key into Pulse’s form.
6. Use expected status `200` and body contains `"status":"ok"`.

It returns 200 with a correct key, 401 with a wrong or missing key, and 503 if the practice server has no key configured. There are no real credentials in the example or source files.

## Stop everything

Press **Ctrl+C** in each running Terminal window. When these practice APIs stop, their monitors will correctly report Down.

## Checks for developers

Requires Node.js 22.12+. Uses only built-in Node.js modules; no npm install needed.

```sh
npm test
# With npm start running in another terminal:
npm run check:live
# Optional Postman:
postman collection lint postman/collections/test-apis
postman collection run postman/collections/test-apis
```

The live check briefly changes the switchable endpoint and restores its original mode. Tests call the real route handler using in-memory requests and test timers; they do not require a port. See `docs/contract.md` for the contract and `docs/verification.md` for what was actually verified.
