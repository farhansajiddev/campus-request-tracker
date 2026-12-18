# FixIt Campus: Assignment 3 (Full-stack MERN application)

**Assigned idea:** #13, Campus Management Request Tracker
**Student:** Farhan Sajid
**CMS ID:** 504286
**Programme:** BS Software Engineering, NUST SEECS (Class of 2028)

This is the same campus maintenance request tracker as Assignments 1 and 2, rebuilt with **React**, **Express** and **MongoDB**. It keeps everything that worked before:
- the 8 core records
- the form, summary and tracker
- the assigned rule
- ownership and role checks
- server validation

It also adds **role-aware pages**, **server-side search and filters**, a richer **summary view**, and a new feature: an **activity timeline with comments** on every request.

| | |
|---|---|
| REST API documentation | [`docs/api.md`](docs/api.md) |
| PHP → MongoDB data model mapping | [`docs/data-model-mapping.md`](docs/data-model-mapping.md) |
| Assignment 1 (static) | [`../`](../) · https://farhansajiddev.github.io/campus-request-tracker/ |
| Assignment 2 (PHP + SQLite) | [`../assignment-2/`](../assignment-2/) |

## Assigned rule / data variant

- **Target response time by priority:** Urgent 1 day, High 3 days, Medium 7 days, Low 14 days. Unresolved requests past their target are **overdue**.
- **Safety hazards are always Urgent.** This is enforced in the API and in the Mongoose model.
- **One active request per building + room + category.** The API returns 409, and a partial unique index in MongoDB backs it up.

## What's new in Assignment 3

| Requirement | How it is met |
|---|---|
| Responsive React interface with reusable components | `client/src/components/`: `Field`, `RequestForm` (create and edit), `RequestCard`, `FilterBar`, `SummaryPanel`, `Timeline`, `StatusControl`, `Pagination`, `Badges`, `States`. Mobile, tablet and desktop layouts |
| Loading, empty, success and error states | `LoadingState`, `EmptyState`, `ErrorState` (with **Try again**), `Alert` and toast messages, on every page |
| Documented Express REST API | `server/src/routes/`, documented in [`docs/api.md`](docs/api.md) with every status code |
| MongoDB storage and validation | Mongoose schemas with `required`, `enum`, `match` and length checks, plus pre-validate hooks for the rules. The API also validates first, giving clear per-field messages |
| Seed / demo data | `npm run seed`: 5 demo users and the 8 core records, with activity history |
| Proper HTTP status codes | 200, 201 (+ `Location`), 204, 400, 401, 403, 404, 409, 413, 415, 422, 429, 500 |
| Authentication | Register and login. Passwords hashed with **bcrypt** (12 rounds). JWT in an **httpOnly, SameSite=Strict** cookie. Login attempts are rate-limited |
| Ownership and role checks | Students edit or delete **only their own Open** requests. Only **staff** change status. Comments are limited to the owner and staff. Anyone can register, but only as a student |
| Secrets out of GitHub | `server/.env` holds `JWT_SECRET` and `MONGODB_URI`. It is in `.gitignore`; only `.env.example` is committed |
| Search / filter + summary view | Server-side search (text or REQ number), filters for status, category, priority, building, overdue and "mine", sorting and pages. The summary shows counts by status, overdue, unresolved by category **and building**, and average resolution time |
| **New feature beyond Assignment 2** | **Activity timeline and comments:** every request records when it was reported, edited and moved between statuses (with an optional staff note). The reporter and staff can talk in comments. A new **request detail page** shows it all |
| Tests for normal and unauthorized operations | 32 API tests in `server/tests/api.test.js` (`npm test`), all passing |
| Three stages kept in GitHub | Folders (root = 1, `assignment-2/`, `assignment-3/`) **and** branches `assignment-1`, `assignment-2`, `assignment-3` |

## Roles

| Action | Student (own request) | Student (someone else's) | Staff |
|---|---|---|---|
| See requests, search, summary | Yes | Yes | Yes |
| Create a request | Yes | – | Yes |
| Edit details | While **Open** | No (403) | No (403) |
| Delete | While **Open** | No (403) | Yes |
| Change status (+ note) | No (403) | No (403) | Yes |
| Comment | Yes | No (403) | Yes |

## Setup and run (local)

### 1. Install what you need

- **Node.js 20 or newer** (tested with Node 22). Check with `node -v`.
- **MongoDB**, either one of:
  - **MongoDB Community Server** installed locally. It runs on `mongodb://127.0.0.1:27017` by default (on Windows, the installer runs it as a service). Tested with MongoDB 8.
  - **MongoDB Atlas** (free cloud database). Create a free cluster, add a database user, allow your IP, and copy the connection string.

### 2. Start the API

```bash
git clone https://github.com/farhansajiddev/campus-request-tracker.git
cd campus-request-tracker/assignment-3/server
npm install
cp .env.example .env          # Windows: copy .env.example .env
```
Edit `.env`:
- **`JWT_SECRET`:** paste a long random value. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
- **`MONGODB_URI`:** leave it as it is for local MongoDB, or paste your Atlas connection string.

```bash
npm run seed                  # loads the demo users and 8 requests
npm run dev                   # API on http://localhost:5000
```

### 3. Start the React app (second terminal)

```bash
cd campus-request-tracker/assignment-3/client
npm install
npm run dev                   # opens on http://localhost:5173
```
Open **http://localhost:5173**. Vite forwards `/api` to the Express server, so the login cookie works without CORS.

**Single-server option:** run `npm run build` in `client/`, then `npm start` in `server/`. Express then serves the built React app at http://localhost:5000.

### Demo accounts (seeded test data only)

Password for all of them: `Campus@123`

| Email | Role | Owns |
|---|---|---|
| `farhan.sajid@campus.edu.pk` | Student | REQ-1004, REQ-1006, REQ-1008 |
| `ayesha.khan@campus.edu.pk` | Student | REQ-1001, REQ-1007 |
| `hamza.ali@campus.edu.pk` | Student | REQ-1002 |
| `sana.javed@campus.edu.pk` | Student | REQ-1003, REQ-1005 |
| `facilities@campus.edu.pk` | Staff | – |

### Run the tests

```bash
cd assignment-3/server
npm test
```
The tests use a **separate** database (`MONGODB_URI_TEST`, default `fixit_campus_test`). It is wiped and re-seeded on every run, so your demo data is not touched.

| Area | Tests |
|---|---|
| Authentication | Guest gets 401; wrong password 401; register validation 422; duplicate email 409; register always creates a student (201, httpOnly cookie); password hash never returned |
| Reading | List with paging; filters (status, overdue, search, REQ number); bad filter 400; summary counts; bad id 400; unknown id 404 |
| Normal changes | Create 201 (safety → Urgent, `Location` header); invalid input 422 with 7 field errors; duplicate 409; non-JSON 415; malformed JSON 400; owner edit 200 (logged); owner comment 201; empty comment 422 |
| **Unauthorized** | Edit another student's request 403; student status change 403; delete another's request 403; comment on another's request 403; cross-site Origin 403 |
| Staff workflow | Status change with note 200; bad status 422; same status 409; owner cannot edit after work starts 403; staff comment 201 |
| Delete / logout | Owner delete 204, then 404; staff delete 204; after logout 401; unknown route 404 |

**Result: 32 of 32 passing.** I also tested the React app in a browser: student and staff flows, the loading, error, empty and success states, mobile, tablet and desktop layouts, and the saved sort preference.

## Deployment

No hosting was available, so the app is shown as a **local demo** using the steps above. To deploy later:
1. Create a MongoDB Atlas cluster.
2. Host `server/` on a Node host (for example Render), with `NODE_ENV=production`, `MONGODB_URI` and `JWT_SECRET` set as environment variables there.
3. Set the build command to `cd ../client && npm install && npm run build`, so Express serves the React app from the same address.

## Project structure

```
assignment-3/
├── server/                        Express + MongoDB API
│   ├── src/
│   │   ├── app.js                 Express app (middleware, routes, error handler)
│   │   ├── server.js              connect to MongoDB, then listen
│   │   ├── config.js              environment variables (.env)
│   │   ├── constants.js           lists + assigned rule
│   │   ├── db.js
│   │   ├── models/                User, Request (with activity), Counter
│   │   ├── routes/                auth.js, requests.js
│   │   ├── middleware/            auth (JWT cookie, roles), security (JSON + Origin), errors
│   │   └── utils/                 validate, permissions, serialize, dates, httpError
│   ├── scripts/seed.js
│   ├── tests/api.test.js
│   └── .env.example               (.env itself is never committed)
├── client/                        React (Vite)
│   └── src/
│       ├── App.jsx · main.jsx · styles.css
│       ├── context/               AuthContext, AppContext (lists + toasts)
│       ├── lib/                   api.js (fetch wrapper), format.js, hooks.js
│       ├── components/            reusable UI pieces
│       └── pages/                 Dashboard, RequestDetail, Login/Register
├── docs/                          api.md, data-model-mapping.md
└── screenshots/
```

## Screenshots

| Student dashboard | Staff dashboard |
|---|---|
| ![Student dashboard](screenshots/dashboard-student.png) | ![Staff dashboard](screenshots/dashboard-staff.png) |

| Request detail: timeline and comments (student) | Request detail: staff status control |
|---|---|
| ![Detail student](screenshots/detail-student.png) | ![Detail staff](screenshots/detail-staff.png) |

| Server validation | Loading state | Error state |
|---|---|---|
| ![Validation](screenshots/server-validation.png) | ![Loading](screenshots/loading-state.png) | ![Error](screenshots/error-state.png) |

| Login | Tablet | Mobile |
|---|---|---|
| ![Login](screenshots/login.png) | ![Tablet](screenshots/tablet.png) | ![Mobile](screenshots/mobile.png) |

## Attribution and AI disclosure

- **AI assistance:** Claude (Anthropic) was used to help write and review the React client, Express API, tests and documentation. I have reviewed, run and tested the code and can explain every part.
- **Libraries (npm):**
  - client: React, React Router, Vite
  - server: Express, Mongoose, bcryptjs, jsonwebtoken, cookie-parser, helmet, express-rate-limit, dotenv
  - tests: Supertest
- The CSS is carried over from my Assignments 1 and 2. No UI framework or copied template is used.
- All sample records and demo accounts are invented. No real credentials or private data are in the repository, and `.env` is not committed.
