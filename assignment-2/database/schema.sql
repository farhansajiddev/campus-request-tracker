-- schema.sql: FixIt Campus database (SQLite)
-- Created by database/seed.php. Two tables: users and requests.

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS requests;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT    NOT NULL CHECK (length(name) BETWEEN 3 AND 40),
    email         TEXT    NOT NULL UNIQUE,
    password_hash TEXT    NOT NULL,                -- password_hash(), never the password
    role          TEXT    NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'staff')),
    created_at    TEXT    NOT NULL                 -- 'YYYY-MM-DD HH:MM:SS'
);

CREATE TABLE requests (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,  -- shown as REQ-(1000 + id)
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,  -- the owner
    title       TEXT    NOT NULL CHECK (length(title) BETWEEN 5 AND 60),
    category    TEXT    NOT NULL,
    building    TEXT    NOT NULL,
    room        TEXT    NOT NULL,
    priority    TEXT    NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Urgent')),
    status      TEXT    NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In progress', 'Resolved')),
    safety      INTEGER NOT NULL DEFAULT 0 CHECK (safety IN (0, 1)),
    description TEXT    NOT NULL CHECK (length(description) BETWEEN 20 AND 400),
    visit_date  TEXT,                               -- optional 'YYYY-MM-DD'
    created_at  TEXT    NOT NULL,                   -- 'YYYY-MM-DD' (target date is counted from this)
    updated_at  TEXT    NOT NULL
);

-- Speeds up the duplicate check (building + category + room, unresolved)
CREATE INDEX idx_requests_location ON requests (building, category, room, status);
CREATE INDEX idx_requests_user ON requests (user_id);
