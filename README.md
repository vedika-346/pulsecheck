# PulseCheck – Website Uptime Monitor

PulseCheck watches a list of websites and tells you which ones are up, which are down, and how fast they respond. It checks each site on its own schedule in the background, keeps a short history, and only raises a "Down" alarm when a site fails **3 checks in a row**, so a single network blip doesn't cause a false alarm.

Built with the MERN stack (MongoDB, Express, React, Node.js).

![Dashboard](docs/screenshots/details.png)

## The problem

Small teams and students run portfolio sites, college project APIs and side projects on free hosting. These go down quietly (an expired free tier, a crashed server, a wrong deploy) and nobody notices until a recruiter or user reports it. Paid monitoring tools are overkill for this. PulseCheck is a simple self-hosted monitor you can run in a minute.

## Features

- **Add, edit, pause and delete monitors** – name, URL and how often to check (1–60 min)
- **Background checks** – a scheduler in the server checks every site when its interval is due
- **Smart "Down" rule** – a site is marked Down only after 3 consecutive failures; one success resets it
- **Dashboard** – totals for up / down / paused and average response time
- **Details panel** – uptime %, a bar chart of the last 10 checks (height = response time, red = failure) and a log with status codes and errors such as `ECONNREFUSED`, `HTTP 500` or a timeout
- **Check now** – run a check on demand without waiting for the scheduler
- **Validation on both sides** – the form gives instant feedback, and the API validates again and returns field-level errors
- **Automatic clean-up** – check history older than 7 days is deleted by a MongoDB TTL index

## Tech stack

| Layer | Technology |
|---|---|
| Front end | React 18, Vite, plain CSS |
| Back end | Node.js 22+, Express 4 |
| Database | MongoDB with Mongoose 9 |
| Testing | Node's built-in test runner (`node:test`), `expect`, Supertest, mongodb-memory-server |
| Website checks | Node's built-in `fetch` with `AbortController` for timeouts |

## Architecture

```
React (Vite, :5173)  ──/api──▶  Express API (:5000)  ──▶  MongoDB
                                     │
                                     └─ Scheduler (every 30 s)
                                          └─ finds due monitors ─▶ pings URLs ─▶ saves Check, updates Monitor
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
└── docs/screenshots/
```

**Data model**

- `Monitor` – what the user entered (`name`, `url`, `intervalMinutes`, `isPaused`) plus the latest result (`status`, `consecutiveFailures`, `lastCheckedAt`, `lastResponseTimeMs`, `lastStatusCode`, `lastError`). `url` has a unique index.
- `Check` – one result: `monitor` (reference), `ok`, `statusCode`, `responseTimeMs`, `error`, `checkedAt`. A TTL index deletes checks after 7 days.

Checks live in their own collection so a Monitor document doesn't grow forever, and the list page reads only the Monitor collection.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/monitors` | All monitors (down first) |
| GET | `/api/monitors/summary` | Counts and average response time |
| GET | `/api/monitors/:id` | One monitor with its last 10 checks and uptime % |
| POST | `/api/monitors` | Create (`name`, `url`, optional `intervalMinutes`) |
| PUT | `/api/monitors/:id` | Update any of `name`, `url`, `intervalMinutes`, `isPaused` |
| DELETE | `/api/monitors/:id` | Delete the monitor and its checks |
| POST | `/api/monitors/:id/check` | Run a check now |

Errors always have the same shape:

```json
{ "error": "Validation failed", "details": { "url": "Enter a full URL starting with http:// or https://" } }
```

| Status | When |
|---|---|
| 400 | Invalid input, invalid id, or malformed JSON |
| 404 | Monitor or route not found |
| 409 | The URL is already being monitored |
| 500 | Unexpected server error (details are logged, not sent to the client) |

## Setup

**You need:** Node.js 22 or newer, and MongoDB (installed locally, or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster).

```bash
git clone <your-repo-url>
cd pulsecheck

# Back end
cd server
npm install
cp .env.example .env      # Windows: copy .env.example .env
# edit .env and set MONGO_URI

# Front end (in a second terminal)
cd client
npm install
```

## Running

```bash
# Terminal 1 – API and scheduler on http://localhost:5000
cd server
npm run dev        # restarts on file changes (node --watch); or: npm start

# Terminal 2 – React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173 and add a website, for example `https://example.com`.

To see a site go **Down**, add a URL that fails, such as `https://httpstat.us/500` or `http://localhost:9999`, then press **Check now** three times.

## Testing

```bash
cd server
npm test
```

34 tests across 3 files. The API tests run against an in-memory MongoDB (downloaded automatically the first time), and the website ping is replaced with a fake so results don't depend on the internet.

| File | What it covers |
|---|---|
| `statusLogic.test.js` | The 3-failures-in-a-row rule, reset on success, pending stays pending |
| `validateMonitor.test.js` | Required fields, bad URLs, interval range, users can't set `status` |
| `monitors.api.test.js` | Every endpoint: create, list, details with uptime %, update, pause, URL change resets history, delete removes checks, 400 / 404 / 409 responses, malformed JSON |

**Manual testing** of the full app: added healthy, erroring (HTTP 500) and unreachable sites; confirmed the scheduler checked them on time, that failing sites moved to Down only on the third failure, that pausing stopped checks, and that form errors from both the browser and the server were displayed.

## Screenshots

| Dashboard with details | Form validation |
|---|---|
| ![Details](docs/screenshots/details.png) | ![Validation](docs/screenshots/validation.png) |

![Dashboard](docs/screenshots/dashboard.png)

<!-- Optional: add a link to a 1–2 minute screen recording here -->

## Known limitations

- **No login.** Anyone who can reach the API can change monitors. Fine for running locally, not for a public deployment.
- **No alerts yet.** The status changes on the dashboard, but no email or Slack message is sent.
- **One server only.** The scheduler runs inside the API process. With two copies of the server, every site would be checked twice. A job queue or a lock in the database would fix this.
- **Checks can be up to 30 s late,** because the scheduler wakes up every 30 seconds (configurable).
- **Only the status code is checked.** A page that returns 200 but shows an error message counts as up.
- **No protection against internal URLs.** The server will request any URL, including private network addresses, so it should not be exposed publicly as it is.
- **Polling, not push.** The page refreshes every 15 seconds instead of using WebSockets.
- **No automated front-end tests;** the front end was tested manually.

## AI development experience – Code0

> **Fill this in yourself with what actually happened.** Use 3–5 real tasks. For each one, keep it short and specific.

### 1. <Task title, e.g. "Understanding the scheduler flow">
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

### 2. <Task title>
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

### 3. <Task title>
- **What I asked Code0:**
- **How it helped:**
- **What I verified myself:**
- **Outcome:**

<!-- Add 4 and 5 if you have them -->
