# FixIt Campus REST API (Assignment 3)

Base URL: `http://localhost:5000/api`. All bodies are JSON.

- **Success:** `{ "ok": true, "data": ... }`, plus `meta` on lists.
- **Error:** `{ "ok": false, "error": "message", "fields": { "field": "message" } }`. `fields` is included only for validation errors.

**Authentication:** log in to receive an `httpOnly`, `SameSite=Strict` cookie (`fixit_token`, a JWT valid for 2 hours). The browser sends it automatically, and JavaScript cannot read it.

**CSRF protection:**
- Every request that changes data must have `Content-Type: application/json`.
- Requests whose `Origin` header names another website are refused (403).

## Status codes used

| Code | Meaning here |
|---|---|
| 200 | OK |
| 201 | Created (register, new request, new comment) |
| 204 | Done, no body (logout, delete) |
| 400 | Bad id, bad query option, or malformed JSON |
| 401 | Not logged in, wrong password, or session expired |
| 403 | Logged in but not allowed (not the owner, not staff, or cross-site) |
| 404 | No such request or route |
| 409 | Conflict: duplicate active request, email already used, or status unchanged |
| 413 | Body too large (over 20 KB) |
| 415 | Body is not JSON |
| 422 | Validation failed (see `fields`) |
| 429 | Too many login or register attempts |
| 500 | Unexpected server error (details are logged, never sent) |

## Auth

| Method | Path | Body | Success | Errors |
|---|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | 201 user, cookie set (role is always `student`) | 409, 422, 429 |
| POST | `/auth/login` | `{ email, password }` | 200 user, cookie set | 401, 422, 429 |
| POST | `/auth/logout` | `{}` | 204, cookie cleared | – |
| GET | `/auth/me` | – | 200 current user | 401 |

## Requests

| Method | Path | Who | Success | Errors |
|---|---|---|---|---|
| GET | `/requests` | logged in | 200 list + `meta` | 400, 401 |
| GET | `/requests/summary` | logged in | 200 counts | 401 |
| GET | `/requests/:id` | logged in | 200 request with `activity` | 400, 401, 404 |
| POST | `/requests` | logged in | 201, `Location` header | 401, 409, 415, 422 |
| PATCH | `/requests/:id` | owner, while Open | 200 | 400, 403, 404, 409, 422 |
| PATCH | `/requests/:id/status` | staff | 200 | 403, 404, 409, 422 |
| POST | `/requests/:id/comments` | owner or staff | 201 | 403, 404, 422 |
| DELETE | `/requests/:id` | owner while Open, or staff | 204 | 403, 404 |

### `GET /requests` query options

| Option | Values | Example |
|---|---|---|
| `q` | text, up to 60 characters. Searches title, description and room, or matches a code such as `REQ-1004` or `1004` | `q=projector` |
| `status` | `Open`, `In progress`, `Resolved` | `status=Open` |
| `category` | one of the 7 categories | `category=Electrical` |
| `priority` | `Low`, `Medium`, `High`, `Urgent` | `priority=Urgent` |
| `building` | one of the 7 buildings | `building=Library` |
| `mine` | `true`: only my requests | `mine=true` |
| `overdue` | `true`: unresolved and past the target date | `overdue=true` |
| `sort` | `newest` (default), `oldest`, `priority`, `due` | `sort=due` |
| `page`, `limit` | page from 1; limit 1–100 (default 50) | `page=2&limit=12` |

Unknown values give **400** with `fields`, for example `{ "status": "Unknown status." }`.

### Request body (POST and PATCH `/requests/:id`)

```json
{
  "title": "Ceiling fan making loud noise",
  "category": "Electrical",
  "building": "Academic Block B",
  "room": "B-210",
  "priority": "Medium",
  "safety": false,
  "description": "The fan in the middle row rattles loudly at full speed.",
  "visitDate": "2026-12-22"
}
```

| Field | Rule |
|---|---|
| `title` | 5–60 characters |
| `category`, `building` | must be one of the lists from `GET /meta` |
| `room` | 1–20 letters, numbers, spaces or hyphens |
| `priority` | `Low`, `Medium`, `High` or `Urgent`. **Forced to Urgent if `safety` is true** |
| `safety` | boolean |
| `description` | 20–400 characters |
| `visitDate` | optional `YYYY-MM-DD`, from today up to 30 days ahead |

A second **active** request with the same building, category and room gives **409**, with `duplicateId` and `duplicateCode`. Room matching ignores letter case.

### Status change: `PATCH /requests/:id/status` (staff)

```json
{ "status": "In progress", "note": "Electrician booked for tomorrow." }
```
`note` is optional and appears on the timeline. Setting the same status again gives **409**.

### Comment: `POST /requests/:id/comments` (owner or staff)

```json
{ "text": "It gets worse after 2pm." }
```
2–300 characters.

### Example response item

```json
{
  "id": "6b24c3b59aa9e2692cd068f1",
  "code": "REQ-1009",
  "title": "Ceiling fan making loud noise",
  "category": "Electrical", "building": "Academic Block B", "room": "B-210",
  "priority": "Urgent", "status": "Open", "safety": true,
  "description": "…", "visitDate": null,
  "reporter": { "id": "…", "name": "Farhan Sajid" },
  "createdDate": "2026-12-18", "dueDate": "2026-12-19", "daysLeft": 1, "isOverdue": false,
  "commentCount": 0,
  "permissions": { "isMine": true, "canEdit": true, "canDelete": true, "canChangeStatus": false, "canComment": true },
  "activity": [ { "type": "created", "by": { "name": "Farhan Sajid", "role": "student" }, "at": "…" } ]
}
```
`activity` is included only in single-request responses. `permissions` are worked out for the logged-in user, so the client only shows buttons the server will accept. The server still checks every action.

## Other

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | `{ status: "up" }` |
| GET | `/meta` | Categories, buildings, priorities, statuses and target days (public, used by the form) |
