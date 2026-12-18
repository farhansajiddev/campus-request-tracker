// constants.js: the fixed lists and the assigned rule (same as Assignments 1 and 2).

export const CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Internet / Wi-Fi",
  "HVAC (AC / heating)",
  "Furniture",
  "Cleaning",
  "Security"
];

export const BUILDINGS = [
  "Academic Block A",
  "Academic Block B",
  "Library",
  "Boys Hostel 1",
  "Girls Hostel 1",
  "Cafeteria",
  "Sports Complex"
];

export const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
export const STATUSES = ["Open", "In progress", "Resolved"];
export const ROLES = ["student", "staff"];

// Assigned rule: target response time in days for each priority
export const SLA_DAYS = { Urgent: 1, High: 3, Medium: 7, Low: 14 };

export const MAX_VISIT_DAYS_AHEAD = 30;
export const ROOM_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 -]{0,19}$/;
export const CAMPUS_EMAIL_PATTERN = /^[^@\s]+@([a-z0-9-]+\.)*edu(\.[a-z]{2})?$/i;
