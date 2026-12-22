# PulseCheck – Website Uptime Monitor

PulseCheck watches a list of websites and shows which ones are up, which are down, and how fast they respond. It checks each site on its own schedule in the background, keeps a short history, and only marks a site **Down after 3 failed checks in a row**, so a single network blip doesn't cause a false alarm.

Built with the MERN stack: MongoDB, Express, React and Node.js.

![PulseCheck dashboard with the details panel open](docs/screenshots/details.png)

## The problem

Students and small teams run portfolio sites, college project APIs and side projects on free hosting. These go down quietly (an expired free tier, a crashed server, a bad deploy) and nobody notices until a recruiter or user reports it. Paid monitoring tools are more than these projects need. PulseCheck is a small self-hosted monitor that runs in a minute.

## Features

- **Add, edit, pause and delete monitors**: name, URL and how often to check (1–60 minutes)
- **Background checks**: a scheduler inside the server checks each site when its interval is due
- **"Down" only after 3 failures in a row**: one success resets the count
- **Dashboard**: totals for up, down and paused sites, plus average response time
- **Details panel**: uptime %, a bar for each of the last 10 checks (height = response time, red = failure), and a log with status codes and errors such as `ECONNREFUSED`, `HTTP 500` or a timeout
- **Check now**: run a check immediately instead of waiting for the scheduler
- **Validation on both sides**: the form gives instant feedback, and the API validates again and returns an error for each field
- **Automatic clean-up**: checks older than 7 days are deleted by a MongoDB TTL index

## Technologies

| Layer | Technology |
|---|---|
| Front end | React 18, Vite, plain CSS |
| Back end | Node.js 22+, Express 4 |
| Database | MongoDB, Mongoose 9 |
| Testing | Node's built-in test runner (`node:test`), `expect`, Supertest, mongodb-memory-server |
| Website checks | Node's built-in `fetch`, with `AbortController` for timeouts |
| AI development tool | Code0 (CodeZero) VS Code extension, with GitHub Copilot as its AI provider |

## Architecture

```
React (Vite, :5173)  ──/api──▶  Express API (:5000)  ──▶  MongoDB
                                     │
                                     └─ Scheduler (every 30 s)
                                          └─ finds due monitors ─▶ pings URLs ─▶ updates Monitor, saves Check
```

```
pulsecheck/
├── client/                    React front end
│   └── src/
│       ├── api.js             every call to the backend, in one place
│       ├── App.jsx            page state: list, form, selected monitor, auto-refresh
│       ├── components/        SummaryCards, MonitorList, MonitorForm, MonitorDetail, StatusBadge
│       └── utils/format.js    "2 min ago", "1.2 s"
├── server/                    Express API
│   ├── src/
│   │   ├── app.js             builds the Express app (used by server.js and the tests)
│   │   ├── server.js          connects to MongoDB, starts the API and the scheduler
│   │   ├── config/db.js
│   │   ├── models/            Monitor, Check
│   │   ├── routes/            URL → controller mapping
│   │   ├── controllers/       request handling
│   │   ├── services/          checker (pings a URL), scheduler, statusLogic (the 3-failure rule)
│   │   ├── middleware/        id validation, 404 and error handler
│   │   └── utils/             validation, ApiError, asyncHandler
│   └── tests/                 unit and API tests
└── docs/                      screenshots
```

**How a check works.** The "Check now" route and the scheduler both call the same function, `runCheck` in `checker.js`. It requests the URL, works out the new status with `nextStatus` (the 3-failure rule in `statusLogic.js`), updates the monitor only if it still exists with the same URL, and then saves the result as a Check.

**Data model**

- **Monitor**: what the user entered (`name`, `url`, `intervalMinutes`, `isPaused`) plus the latest result (`status`, `consecutiveFailures`, `lastCheckedAt`, `lastResponseTimeMs`, `lastStatusCode`, `lastError`). `url` has a unique index, so the same site can't be added twice.
- **Check**: one result (`monitor`, `ok`, `statusCode`, `responseTimeMs`, `error`, `checkedAt`). A TTL index deletes checks after 7 days.

Checks live in their own collection so a Monitor document doesn't grow forever, and the list page only needs to read the monitors.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/monitors` | All monitors, down first |
| GET | `/api/monitors/summary` | Counts and average response time |
| GET | `/api/monitors/:id` | One monitor with its last 10 checks and uptime % |
| POST | `/api/monitors` | Create (`name`, `url`, optional `intervalMinutes`) |
| PUT | `/api/monitors/:id` | Update any of `name`, `url`, `intervalMinutes`, `isPaused` |
| DELETE | `/api/monitors/:id` | Delete the monitor and its checks |
| POST | `/api/monitors/:id/check` | Run a check now |

Every error has the same shape:

```json
{ "error": "Validation failed", "details": { "url": "Enter a full URL starting with http:// or https://" } }
```

| Status | When |
|---|---|
| 400 | Invalid input, invalid id or malformed JSON |
| 404 | Monitor or route not found |
| 409 | The URL is already being monitored |
| 500 | Unexpected server error (logged on the server, not sent to the client) |

## Setup and installation

**Requirements:** Node.js 22 or newer, and MongoDB (installed locally, or a free MongoDB Atlas cluster).

```bash
git clone https://github.com/vedika-346/pulsecheck.git
cd pulsecheck

# Back end
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env
# The default MONGO_URI points to a local MongoDB. For Atlas, replace it with your connection string.

# Front end
cd ../client
npm install
```

## Running the application

```bash
# Terminal 1: API and scheduler on http://localhost:5000
cd server
npm run dev        # restarts on file changes; or: npm start

# Terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173 and add a website, for example `https://example.com`.

To see a site go **Down**, add a URL that can't be reached, such as `http://localhost:9999`, and press **Check now** three times.

## Testing

```bash
cd server
npm test
```

34 tests in 3 files, all passing. The API tests run against an in-memory MongoDB, which is downloaded automatically on the first run. The website request is replaced with a fake, so results don't depend on the internet.

| File | What it covers |
|---|---|
| `statusLogic.test.js` | The 3-failures-in-a-row rule, reset on success, pending stays pending |
| `validateMonitor.test.js` | Required fields, bad URLs, interval range, users can't set `status` |
| `monitors.api.test.js` | Every endpoint: create, list, details with uptime %, update, pause, URL change resets history, delete removes checks, and the 400 / 404 / 409 responses |

**Manual testing.** I ran the full app with a local MongoDB and tested a working site (Google, HTTP 200), a second working site (example.com) and an unreachable one (`http://localhost:9999`, `ECONNREFUSED`). The unreachable site stayed **Pending** after its first failure, showing "1 failed check in a row", and turned **Down** after the 3rd, the dashboard totals updated, and the details panel showed each check with its status code and error.

### Bugs found and fixed

| Bug | How I found it | Cause | Fix | Commit |
|---|---|---|---|---|
| 4 critical security vulnerabilities in the MongoDB driver, one affecting `mongodb+srv://` (Atlas) connections | `npm install` reported them; checked with `npm audit` | Mongoose 8 used an older MongoDB driver | Upgraded to Mongoose 9. The new driver doesn't work inside Jest's sandbox, so I moved the tests to Node's built-in test runner. Replaced nodemon with `node --watch`. Now 0 vulnerabilities and all tests pass | `bc534d2` |
| Details panel said "1 checks" and "Last 1 checks" | Manual testing after adding the first site | The word "checks" was hard-coded in `MonitorDetail.jsx` | Choose "check" or "checks" from the count (with Code0, see task 4 below) | `c49f890` |
| A check still running when its monitor was deleted or its URL changed could save stale data | Code0 review of `checker.js` (see task 5 below) | `runCheck` saved the Check and updated the monitor without checking it still existed with the same URL | Update the monitor with `findOneAndUpdate({ _id, url })` and save the Check only if that update found it | `83cd6c2` |

## Screenshots

| Dashboard and details | Form validation |
|---|---|
| ![Details](docs/screenshots/details.png) | ![Validation](docs/screenshots/validation.png) |

![Dashboard](docs/screenshots/dashboard.png)

## Known limitations

- **No login.** Anyone who can reach the API can change monitors. Fine for running locally, not for a public deployment.
- **No alerts.** The status changes on the dashboard, but no email or Slack message is sent.
- **One server only.** The scheduler runs inside the API process. With two copies of the server, each site would be checked twice. A job queue or a lock in the database would fix this.
- **Two checks at once can miscount failures.** If "Check now" and a scheduled check run at the same moment, both read the same failure count and save the same new value, so a site can take longer to reach Down. Fix: update the count atomically with MongoDB's `$inc`.
- **The Check and Monitor writes are not atomic.** If one write fails, the two can be out of step until the next check. A full fix needs MongoDB transactions, which need a replica set.
- **`CHECK_TIMEOUT_MS` is not validated.** A negative or very large value in `.env` makes every check time out almost instantly.
- **Response time uses `Date.now()`.** A system clock change during a check could give a wrong time; `performance.now()` would avoid this.
- **Checks can be up to 30 seconds late**, because the scheduler wakes up every 30 seconds.
- **Only the status code is checked.** A page that returns 200 but shows an error message counts as up.
- **No protection against internal URLs.** The server will request any URL, including private network addresses, so it shouldn't be exposed publicly as it is.
- **Polling, not push.** The page refreshes every 15 seconds instead of using WebSockets.
- **No automated front-end tests.** The front end was tested manually.

## AI development experience – Code0

I used the Code0 (CodeZero) VS Code extension with my `pulsecheck` repository indexed (37 files). At first I connected Code0's chat to a free OpenRouter key, but I used up its daily limit of 50 requests while learning the tool. I then installed the GitHub Copilot CLI on the Copilot Free plan and selected Copilot as Code0's AI provider. I kept Code0 in its "asks first" mode, so it couldn't change any code until I had read the diff and clicked Allow.

Tasks 1–3 use Code0's code-intelligence views, which work without AI requests. Tasks 4–5 use its chat.

### 1. Understanding the architecture with the code graph

- **What I did:** Opened Code0's Graph view in Modules mode.
- **How it helped:** It showed the backend layers in one picture: `server/src` → `routes` → `controllers` → `services` and `models`, with `middleware`, `utils` and `config` alongside. The frontend formed its own cluster (`client/src` → `components` → `client/src/utils`). Code0 found no links between the two clusters, which matches the design: React never imports server code and only talks to it over HTTP.
- **What I verified myself:** The `require` lines at the top of `monitorController.js` load `Monitor`, `Check`, `validateMonitor`, `checker` and `ApiError`, matching the graph's arrows from controllers to models, utils and services.
- **Outcome:** I understood the request flow and layer structure before changing any code.

### 2. Tracing the request flow with Functions

- **What I did:** Used Code0's Functions view. It detected the Express app and its 8 routes, and its flow view traced the API from entry to database.
- **How it helped:** The flow showed the whole backend path: `app.js` and `monitorRoutes.js` → `asyncHandler`, `validateId` → `monitorController.js` → `checker.js`, `validateMonitor.js`, `ApiError.js` → `Check.js`, `Monitor.js`, `statusLogic.js` → the `checks` and `monitors` collections. It also showed `scheduler.js` reaching `checker.js` separately.
- **What I verified myself:** A VS Code search for `runCheck(` found the definition in `checker.js` and exactly two callers, `checkNow` in `monitorController.js` and `tick` in `scheduler.js`. So the "Check now" button and the scheduler use the same check logic. The links to the `checks` and `monitors` collections were marked "inferred": those names never appear in the code, because Mongoose derives them from the model names (`Check` → `checks`). Hovering over `checks` highlighted exactly the two files that use it: `checker.js`, which saves each result, and `monitorController.js`, which reads recent checks, counts them for uptime % and deletes them with a monitor.
- **Outcome:** Confirmed that the 3-failure rule lives in one place (`statusLogic.js`) and applies the same way to scheduled and manual checks.

### 3. Reviewing commits with the Git Tree

- **What I did:** Opened Code0's Git Tree view after my bug-fix commits.
- **How it helped:** It showed all three commits on `main`, confirmed `main` and `origin/main` were at the same commit (everything pushed) and that no changes were left uncommitted. Selecting the latest commit, `83cd6c2`, listed exactly one changed file: `server/src/services/checker.js` (+5 −4).
- **What I verified myself:** The same three commits appear in `git log --oneline`, and the changed file matches the diff I approved.
- **Outcome:** Confirmed each bug-fix commit only touched the file it was meant to change.

### 4. Fixing the "1 checks" wording bug

- **What I asked Code0:** "In client/src/components/MonitorDetail.jsx, the details panel shows "1 checks" and "Last 1 checks" when a monitor has only one check. Find the lines that cause this and fix them so it says "check" for 1 and "checks" for any other number. Change only those lines."
- **How it helped:** Code0 found the two hard-coded labels, the uptime line and the "Last N checks" heading, and proposed a diff that chooses the word from the count (`=== 1 ? 'check' : 'checks'`).
- **What I verified myself:** I read the diff before allowing it: one file, two lines changed, nothing else. In the browser, a monitor with two checks showed "2 checks" and "Last 2 checks".
- **Outcome:** Fixed in commit `c49f890`.

### 5. Reviewing `checker.js` and fixing what it found

- **What I asked Code0:** "Review server/src/services/checker.js for bugs and edge cases. List each issue with the line it affects and why it matters. Do not change any code."
- **How it helped:** It returned five findings with line numbers: (1) two checks at once can overwrite the failure count, (2) saving the Check and updating the Monitor are not atomic, (3) a check still running when its monitor is deleted or its URL changes saves stale data, (4) `CHECK_TIMEOUT_MS` isn't validated, (5) response time uses the wall clock.
- **What I verified myself:** I checked each finding against the code. All five are real, but they differ in how much they matter. Finding 3 is the most likely to happen: a deleted monitor leaves a stray Check, and an old URL's result can overwrite the new URL's status. Finding 1 needs two checks at the same moment. Finding 2 would need MongoDB transactions, which a standalone MongoDB doesn't support. Finding 4 only happens with a wrong `.env` value. Finding 5 only matters if the system clock jumps.
- **Outcome:** I asked Code0 to fix finding 3 by updating the monitor with `findOneAndUpdate` on both `_id` and the original `url`, and saving the Check only if that update found the monitor. I checked the diff (`checker.js` only, +5 −4, with the Check saved only `if (updated)`), ran `npm test` (34 passed, 0 failed) and committed it as `83cd6c2`. The other four findings are listed under Known limitations.

### Code0 screenshots

| Code graph (modules) | Request flow (Functions) |
|---|---|
| ![Code0 graph](docs/screenshots/code0-graph.png) | ![Code0 flow](docs/screenshots/code0-flow.png) |

| Review of `checker.js` | Fix diff before approval |
|---|---|
| ![Code0 review](docs/screenshots/code0-review.png) | ![Code0 fix diff](docs/screenshots/code0-fix-diff.png) |

| "1 checks" fix diff | Search confirming the two `runCheck` callers |
|---|---|
| ![Code0 1-check fix](docs/screenshots/code0-fix-1check.png) | ![runCheck search](docs/screenshots/code0-search.png) |

| Git Tree | Tests after the fixes |
|---|---|
| ![Code0 Git Tree](docs/screenshots/code0-gittree.png) | ![npm test](docs/screenshots/tests.png) |

### What I learned about working with Code0

- The graph and flow views were the fastest way to understand the project's structure, and they don't use any AI requests.
- Asking for a review with "do not change any code" gave a clear list that I could judge myself before deciding what to fix.
- "Asks first" mode meant every change was a diff I had to read and approve, which kept each fix small and limited to one file.
- AI request limits are real: short, complete prompts in a fresh session work much better than back-and-forth chat.
