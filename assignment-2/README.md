# FixIt Campus: Assignment 2 (PHP and Fetch application)

**Assigned idea:** #13, Campus Management Request Tracker
**Student:** Farhan Sajid
**CMS ID:** 504286
**Programme:** BS Software Engineering, NUST SEECS (Class of 2028)

This is the Assignment 1 app with a server added. It has the same user problem, the same 8 core records and the same design. Requests are now stored in a **SQLite database** through **PHP 8 + PDO**. The page loads and changes them through a **JSON endpoint** using **fetch and async/await**, without reloading.

- Assignment 1 (static version): [`../`](../) · live at https://farhansajiddev.github.io/campus-request-tracker/
- Design note (schema, security, client vs server): [`docs/design-note.md`](docs/design-note.md)
- Test cases: [`tests/TEST-CASES.md`](tests/TEST-CASES.md)

## Assigned rule / data variant

- **Target response time by priority:** Urgent 1 day, High 3 days, Medium 7 days, Low 14 days. Unresolved requests past their target are **overdue**.
- **Safety hazards are always Urgent.** The server enforces this whatever the browser sends.
- **No duplicates:** only one unresolved request per building + room + category. The server returns 409 for a duplicate.

## Features

| Brief requirement | How it is met |
|---|---|
| PHP with PDO and SQLite | `src/db.php`. One PDO connection with exceptions on and real prepared statements |
| Schema and seed script | `database/schema.sql` (users and requests tables) and `database/seed.php` (5 demo users, the 8 Assignment 1 records) |
| Create, read, update, delete | `public/api/requests.php`: `GET`, `POST`, `PATCH`, `DELETE` |
| Prepared statements for user input | Every query in `src/requests.php` and `src/auth.php` |
| JSON endpoint + fetch / async-await | `api()` in `public/js/app.js` |
| Loading, success, empty, error states | Spinner while loading, toast and form message on success, empty-state box, error box with **Try again**. No page reloads |
| Server validation | `validate_request_input()`: lengths, allowed lists, room pattern, real date in range, safety rule |
| Output encoding | `h()` (htmlspecialchars) in PHP, safe JSON flags, `textContent` in JavaScript |
| Session ownership | Students edit or delete only their own Open requests; only staff change status (403 otherwise) |
| CSRF protection | Per-session token, sent in the `X-CSRF-Token` header on every change; hidden field on login, register and logout forms |
| At least 4 tests | 20 automated tests in `tests/api_test.php`, all passing |
| Browser storage only for a preference | `localStorage` keeps only the sort order and "Reported by me" |

## API

All responses are JSON: `{ "ok": true, "data": ... }` or `{ "ok": false, "error": "...", "fields": {...} }`.

| Method | URL | Who | Success | Errors |
|---|---|---|---|---|
| GET | `api/requests.php` | logged in | 200 list | 401 |
| GET | `api/requests.php?id=4` | logged in | 200 one | 400, 401, 404 |
| POST | `api/requests.php` | logged in + CSRF | 201 created | 400, 403, 409, 415, 422 |
| PATCH | `api/requests.php?id=4` (details) | owner while Open + CSRF | 200 | 403, 404, 409, 422 |
| PATCH | `api/requests.php?id=4` with `{"status": "..."}` | staff + CSRF | 200 | 403, 404, 422 |
| DELETE | `api/requests.php?id=4` | owner while Open, or staff + CSRF | 200 | 403, 404 |

## Setup and run

Needs **PHP 8.5** (the course version; the app also runs on 8.3+) with the `pdo_sqlite` extension, which is on by default in XAMPP and most PHP installs. The tests also need `curl`.

### Option A: PHP built-in server (simplest)

```bash
git clone https://github.com/farhansajiddev/campus-request-tracker.git
cd campus-request-tracker/assignment-2
php database/seed.php                 # creates data/app.sqlite with demo data
php -S localhost:8000 -t public       # start the server
```
Open **http://localhost:8000** and log in with a demo account (below).

### Option B: XAMPP

1. Copy the `campus-request-tracker` folder into `C:\xampp\htdocs\`.
2. Check that `extension=pdo_sqlite` is enabled in `C:\xampp\php\php.ini` (it is by default).
3. Open a terminal in `C:\xampp\htdocs\campus-request-tracker\assignment-2` and run `C:\xampp\php\php.exe database\seed.php`.
4. Start **Apache** in the XAMPP Control Panel.
5. Open **http://localhost/campus-request-tracker/assignment-2/public/**

### Demo accounts (seeded test data only)

Password for all of them: `Campus@123`

| Email | Role | Notes |
|---|---|---|
| `farhan.sajid@campus.edu.pk` | Student | Owns REQ-1004, REQ-1006, REQ-1008 |
| `ayesha.khan@campus.edu.pk` | Student | Owns REQ-1001, REQ-1007 |
| `hamza.ali@campus.edu.pk` | Student | Owns REQ-1002 |
| `sana.javed@campus.edu.pk` | Student | Owns REQ-1003, REQ-1005 |
| `facilities@campus.edu.pk` | Staff | Can change status and delete any request |

You can also create a new student account on the Register page. Run `php database/seed.php` again at any time to reset the data.

### Run the tests

With the server running, in a second terminal inside `assignment-2`:

```bash
php tests/api_test.php                                                        # built-in server
php tests/api_test.php http://localhost/campus-request-tracker/assignment-2/public   # XAMPP
```
The script re-seeds the database before and after, and prints PASS/FAIL for 20 cases.

## Project structure

```
assignment-2/
├── public/                 # web root: only these files are reachable in the browser
│   ├── index.php           # app page (login required)
│   ├── login.php · register.php · logout.php
│   ├── api/requests.php    # JSON endpoint (CRUD)
│   ├── css/styles.css      # Assignment 1 styles + new states
│   └── js/app.js           # fetch + async/await front end
├── src/                    # PHP code, not reachable from the browser
│   ├── bootstrap.php · config.php · helpers.php
│   ├── db.php              # PDO connection
│   ├── auth.php            # sessions, login, CSRF
│   └── requests.php        # validation, permissions, queries
├── database/
│   ├── schema.sql
│   └── seed.php
├── data/                   # app.sqlite is created here (ignored by Git)
├── tests/
│   ├── api_test.php
│   └── TEST-CASES.md
├── docs/design-note.md
└── screenshots/
```

## Screenshots

| Student view (desktop) | Staff view | Login |
|---|---|---|
| ![Student](screenshots/desktop-student.png) | ![Staff](screenshots/desktop-staff.png) | ![Login](screenshots/login.png) |

| Server validation | Loading state | Error state |
|---|---|---|
| ![Validation](screenshots/server-validation.png) | ![Loading](screenshots/loading-state.png) | ![Error](screenshots/error-state.png) |

| Tablet | Mobile |
|---|---|
| ![Tablet](screenshots/tablet.png) | ![Mobile](screenshots/mobile.png) |

## Attribution and AI disclosure

- **AI assistance:** Claude (Anthropic) was used to help write and review the PHP, JavaScript, tests and documentation. I have reviewed, run and tested the code and can explain every part.
- No frameworks, libraries or copied templates. The CSS and layout are carried over from my Assignment 1.
- All sample records and demo accounts are invented. No real credentials or private data are in this repository, and the database file is not committed.
