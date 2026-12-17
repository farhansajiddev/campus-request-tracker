# Test cases: Assignment 2

Run automatically with `php tests/api_test.php` while the server is running (see the README).
Result on the last run: **20 of 20 passed**.

The brief asks for at least four tests, covering invalid or missing input, a successful update, and an unauthorized or invalid operation. Those required cases are marked ★.

| # | Case | Request | Expected | Result |
|---|---|---|---|---|
| 1 | Guest reads the API | `GET api/requests.php` with no session | 401 | Pass |
| 2 | Wrong password | Login form with a bad password | Not logged in | Pass |
| 3 | Correct login | Student login, then `GET` | 200, 8 seeded requests | Pass |
| 4 ★ | **Missing CSRF token** | `POST` without `X-CSRF-Token` | 403 | Pass |
| 5 ★ | **Invalid / missing input** | `POST` with short title, unknown category, no building, `<b>` room, short description, no priority | 422 with an error for each field | Pass |
| 6 | Malformed JSON | `POST` body `{not json` | 400 | Pass |
| 7 | Valid create + safety rule | `POST` valid data, `safety: true`, `priority: Low` | 201, stored as **Urgent**, status Open | Pass |
| 8 | Duplicate rule | Same building + category, room typed `b-210` (different case) | 409 | Pass |
| 9 ★ | **Successful update** | Owner `PATCH` own Open request | 200, new title saved | Pass |
| 10 | Server-only date check | `PATCH` with visit date 2020-01-01 | 422 on `visit_date` | Pass |
| 11 ★ | **Unauthorized edit** | Farhan edits Ayesha's REQ-1001 | 403 | Pass |
| 12 ★ | **Unauthorized status change** | Student sends `{"status": "Resolved"}` | 403 | Pass |
| 13 | Unauthorized delete | Farhan deletes Ayesha's REQ-1001 | 403 | Pass |
| 14 | Invalid id | `?id=9999` / `?id=abc` | 404 / 400 | Pass |
| 15 | Output encoding | Title `<script>alert(1)</script> door` | JSON contains `\u003Cscript`, never raw `<script>` | Pass |
| 16 | Staff status change | Staff `PATCH {"status": "In progress"}` | 200 | Pass |
| 17 | Invalid status value | Staff sends `{"status": "Done"}` | 422 | Pass |
| 18 | Edit after work started | Owner edits once status is In progress | 403 | Pass |
| 19 | Owner deletes | Farhan deletes own Open REQ-1006, then reads it | 200, then 404 | Pass |
| 20 | Wrong HTTP method | `PUT` | 405 | Pass |

## Browser checks (done by hand)

| Check | Result |
|---|---|
| Loading spinner shows while requests load | Pass (see `screenshots/loading-state.png`) |
| Error box with "Try again" when the server cannot be reached | Pass (`screenshots/error-state.png`) |
| Empty state when a search matches nothing | Pass |
| Server field errors show under each field when browser validation is bypassed | Pass (`screenshots/server-validation.png`) |
| Create, edit, delete and status change update the page without a reload | Pass |
| Sort order and "Reported by me" are remembered after a reload (localStorage) | Pass |
| No horizontal scrolling at 390px, 820px and 1366px | Pass |
