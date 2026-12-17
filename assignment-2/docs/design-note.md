# Design note: Assignment 2

**Idea #13: Campus Management Request Tracker**
**Student:** Farhan Sajid (CMS ID 504286), BS Software Engineering, NUST SEECS

## What changed from Assignment 1

The user problem, the 8 core records, the form, the tracker and the look are the same as Assignment 1. What's new:

| Assignment 1 | Assignment 2 |
|---|---|
| Data in `localStorage`, one browser only | Data in a **SQLite database** on the server, shared by everyone |
| No accounts | **Login** with student and staff roles; requests are **owned** by the student who reported them |
| All logic in the browser | Rules enforced on the **server** (validation, duplicates, safety → Urgent, permissions) |
| Page updates from a local array | Page talks to a **JSON endpoint** with `fetch` + `async/await`, no page reloads |
| `localStorage` held all the data | `localStorage` keeps only the sort order and "Reported by me" (non-sensitive) |

## Users and permissions

| Action | Student (owner) | Student (not owner) | Staff |
|---|---|---|---|
| See all requests | Yes | Yes | Yes |
| Create a request | Yes | – | Yes |
| Edit details | Only while **Open** | No (403) | No (403) |
| Delete | Only while **Open** | No (403) | Yes |
| Change status | No (403) | No (403) | Yes |

## Assigned rule (kept from Assignment 1, now enforced on the server)

1. Target response time by priority: Urgent 1 day, High 3, Medium 7, Low 14. Overdue is calculated by the server.
2. Safety hazards are always stored as Urgent, whatever priority is sent.
3. Only one unresolved request per building + room + category. Room matching ignores letter case. A duplicate gets 409.

## Database schema

```
users                                   requests
-----                                   --------
id            INTEGER PK          ┌──<  user_id      INTEGER FK → users.id
name          TEXT                │     id           INTEGER PK   (shown as REQ-1000+id)
email         TEXT UNIQUE         │     title        TEXT   5–60 chars
password_hash TEXT                │     category     TEXT
role          'student' | 'staff' │     building     TEXT
created_at    TEXT                │     room         TEXT
                                  │     priority     'Low'|'Medium'|'High'|'Urgent'
                                  │     status       'Open'|'In progress'|'Resolved'
                                  │     safety       0 | 1
                                  │     description  TEXT   20–400 chars
                                  │     visit_date   TEXT   (optional)
                                  │     created_at   TEXT
                                  │     updated_at   TEXT
```
One user has many requests. `CHECK` constraints back up the PHP validation. An index on (building, category, room, status) speeds up the duplicate check. The full SQL is in `database/schema.sql`.

## Request flow

```
Browser (index.php + js/app.js)                 Server (PHP)
-------------------------------                 ------------
fetch("api/requests.php", {                     api/requests.php
  method: "POST",                         ──►     1. session user?        no → 401
  headers: { "X-CSRF-Token": token,               2. CSRF token valid?    no → 403
             "Content-Type": "application/json" },3. validate input       bad → 422 + fields
  body: JSON.stringify(request)                   4. duplicate?           yes → 409
})                                                5. permission?          no → 403
                                                  6. PDO prepared INSERT/UPDATE/DELETE
show loading → success / error / empty   ◄──      7. { ok: true, data } as JSON
```

## Security measures

| Threat | Protection | Where |
|---|---|---|
| SQL injection | PDO **prepared statements** for every query with user input; emulated prepares off | `src/requests.php`, `src/auth.php` |
| XSS | `htmlspecialchars` (`h()`) for every value printed by PHP; JSON sent with `JSON_HEX_TAG` etc.; JavaScript inserts data with `textContent`, never `innerHTML` | `src/helpers.php`, `public/js/app.js` |
| CSRF | Random token per session; required in the `X-CSRF-Token` header for every API change and in a hidden field for login, register and logout; checked with `hash_equals` | `src/auth.php` |
| Tampering past the browser | Every field validated again on the server; the browser checks are only for convenience | `validate_request_input()` |
| Acting on others' data | Ownership and role checked on the server before every edit, delete or status change | `can_edit_request()` etc. |
| Session theft / fixation | `HttpOnly` + `SameSite=Lax` cookie; `session_regenerate_id()` at login | `src/auth.php` |
| Password storage | `password_hash()` / `password_verify()` (bcrypt) | `register.php`, `seed.php` |
| Password guessing | 5 failed logins lock the form for 60 seconds | `attempt_login()` |
| Leaking errors | Exceptions are logged; the user sees a generic 500 message | `api/requests.php` |
| Database exposure | SQLite file kept outside `public/` and ignored by Git | `data/`, `.gitignore` |

## What runs where

| Browser (client) | Server (PHP) |
|---|---|
| Layout and responsive design | Sessions, login, roles |
| Quick form checks for convenience | The real validation |
| Sending fetch requests, showing loading/success/error/empty states | JSON endpoint, CRUD with PDO |
| Filtering, searching and sorting the list it received | Target date, overdue, duplicate rule, safety rule |
| Remembering the sort order (localStorage) | Storing the data (SQLite) |

## WDLC for this stage

| Stage | Work |
|---|---|
| Requirements | Brief items mapped to features: CRUD, JSON endpoint, fetch states, validation, encoding, sessions, CSRF, tests |
| Design | Schema, endpoint design (methods and status codes), permission table above |
| Development | PHP back end in `src/`, endpoint in `public/api/`, fetch front end in `public/js/app.js` |
| Testing | 20 automated API tests plus browser checks (`tests/TEST-CASES.md`) |
| Deployment | Run locally with the PHP built-in server or XAMPP (README) |
| Next (Assignment 3) | Builds on this same app and database |
