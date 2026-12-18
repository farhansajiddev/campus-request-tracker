# Data model mapping: Assignment 2 (PHP + SQLite) → Assignment 3 (MongoDB)

## Tables → collections

| Assignment 2 (SQLite table) | Assignment 3 (MongoDB collection) | Mongoose model |
|---|---|---|
| `users` | `users` | `server/src/models/User.js` |
| `requests` | `requests` (now with an embedded `activity` array) | `server/src/models/Request.js` |
| `AUTOINCREMENT` on `requests.id` | `counters` (one document, `{ _id: "requests", seq }`) | `server/src/models/Counter.js` |

## `users`

| SQLite column | MongoDB field | Notes |
|---|---|---|
| `id INTEGER PK` | `_id ObjectId` | Sent to the client as `id` |
| `name TEXT` | `name String` | 3–40 characters (`minlength`, `maxlength`) |
| `email TEXT UNIQUE` | `email String` | `unique` index, `lowercase`, campus email `match` |
| `password_hash TEXT` | `passwordHash String` | bcrypt instead of PHP `password_hash()`; `select: false`, removed in `toJSON` |
| `role CHECK IN (...)` | `role String enum` | `student` or `staff` |
| `created_at TEXT` | `createdAt Date` | Added by `timestamps: true` (also `updatedAt`) |

## `requests`

| SQLite column | MongoDB field | Notes |
|---|---|---|
| `id INTEGER PK` | `_id ObjectId` + `code Number` | `code` keeps the readable REQ-1001 numbers (unique index) |
| `user_id INTEGER FK → users.id` | `owner ObjectId ref "User"` | Read with `.populate("owner", "name")` instead of a SQL `JOIN` |
| `title`, `description` | `title`, `description` String | Length checks moved from SQL `CHECK` to `minlength`/`maxlength` |
| `category`, `building` | String with `enum` | Lists are in `constants.js` |
| `room TEXT` | `room String` + `roomKey String` | `roomKey` is lower-case, for the duplicate rule (SQLite used `LOWER(room)`) |
| `priority CHECK IN (...)` | `priority String enum` + `priorityRank Number` | Rank (Urgent 0 … Low 3) lets MongoDB sort by priority |
| `status CHECK IN (...)` | `status String enum` + `isActive Boolean` | `isActive` = not Resolved; used by the unique index |
| `safety INTEGER 0/1` | `safety Boolean` | |
| `visit_date TEXT` | `visitDate Date` | |
| `created_at`, `updated_at TEXT` | `createdAt`, `updatedAt Date` | `timestamps: true` |
| *(worked out in PHP)* | `dueDate Date` | **Stored now**, so the database can filter and sort by overdue and due date |
| – | `resolvedAt Date` | New: used for the average resolution time on the summary view |
| – | `activity [ … ]` | **New feature:** embedded timeline (see below) |

### New: embedded `activity` (sub-documents)

```js
activity: [{
  type:   "created" | "edited" | "status" | "comment",
  by:     ObjectId (ref User),
  byName: String,      // copied, so the timeline reads well without a lookup
  byRole: String,
  text:   String,      // comment text, status note, or "Changed title, room"
  from:   String,      // status changes only
  to:     String,
  at:     Date
}]
```

**Why embed rather than use a separate collection?** The activity always belongs to exactly one request and is always read together with it. A request only collects a handful of entries. In SQL this would have needed a third table and a join.

## Rules: where they live now

| Rule | Assignment 2 | Assignment 3 |
|---|---|---|
| Field validation | PHP `validate_request_input()` + SQL `CHECK` | `validate.js` (clear per-field messages) + Mongoose schema validators (second layer) |
| Safety → Urgent | PHP | `validate.js` **and** a `pre("validate")` hook on the model |
| Target date | Worked out by PHP on every read | `pre("validate")` hook stores `dueDate` |
| One active request per room + category | `SELECT` before insert | `findDuplicate()` for a friendly 409, **plus** a partial unique index `{ building, category, roomKey }` where `isActive: true`, so the database itself refuses duplicates |
| Ownership and roles | `can_edit_request()` etc. in PHP | `permissions.js`, checked in every route |

## Indexes

| Index | Purpose |
|---|---|
| `users.email` unique | One account per email |
| `requests.code` unique | Readable request numbers |
| `requests.owner` | "Reported by me" filter and summary |
| `{ building, category, roomKey }` unique, partial `isActive: true` | Duplicate rule |
| `{ status, dueDate }` | Overdue filter and due-date sort |
