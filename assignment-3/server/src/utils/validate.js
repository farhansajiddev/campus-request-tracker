// validate.js: server-side validation with clear per-field messages.
// (The Mongoose schema checks again when saving, as a second layer.)
import {
  BUILDINGS, CAMPUS_EMAIL_PATTERN, CATEGORIES, MAX_VISIT_DAYS_AHEAD, PRIORITIES, ROOM_PATTERN, STATUSES
} from "../constants.js";
import { addDays, parseISODate, startOfDay, toISODate } from "./dates.js";

const text = value => (typeof value === "string" ? value.trim() : typeof value === "number" ? String(value) : null);
const lengthOk = (value, min, max) => value !== null && value.length >= min && value.length <= max;

/** Validate a new or edited request. Returns { data, errors }. */
export function validateRequestInput(body = {}) {
  const errors = {};
  const data = {};

  data.title = text(body.title);
  if (!lengthOk(data.title, 5, 60)) errors.title = "Title must be 5 to 60 characters.";

  data.category = text(body.category);
  if (!CATEGORIES.includes(data.category)) errors.category = "Choose a category from the list.";

  data.building = text(body.building);
  if (!BUILDINGS.includes(data.building)) errors.building = "Choose a building from the list.";

  data.room = text(body.room);
  if (data.room === null || !ROOM_PATTERN.test(data.room)) {
    errors.room = "Room must be 1 to 20 letters, numbers, spaces or hyphens.";
  }

  data.description = text(body.description);
  if (!lengthOk(data.description, 20, 400)) errors.description = "Description must be 20 to 400 characters.";

  if (body.safety !== undefined && typeof body.safety !== "boolean") {
    errors.safety = "Safety must be true or false.";
  }
  data.safety = body.safety === true;

  // Rule: a safety hazard is always Urgent, whatever priority was sent
  data.priority = data.safety ? "Urgent" : text(body.priority);
  if (!PRIORITIES.includes(data.priority)) errors.priority = "Choose Low, Medium, High or Urgent.";

  const visit = body.visitDate ?? "";
  if (visit === "" || visit === null) {
    data.visitDate = null;
  } else {
    const date = parseISODate(visit);
    const latest = addDays(startOfDay(), MAX_VISIT_DAYS_AHEAD);
    if (!date) errors.visitDate = "Visit date must be a real date (YYYY-MM-DD).";
    else if (date < startOfDay() || date > latest) {
      errors.visitDate = `Visit date must be between today and ${toISODate(latest)}.`;
    }
    data.visitDate = date;
  }

  return { data, errors };
}

export function validateStatus(value) {
  return STATUSES.includes(value) ? null : "Status must be Open, In progress or Resolved.";
}

export function validateComment(value) {
  const comment = text(value);
  return lengthOk(comment, 2, 300)
    ? { comment, error: null }
    : { comment, error: "Comment must be 2 to 300 characters." };
}

export function validateRegistration(body = {}) {
  const errors = {};
  const name = text(body.name);
  const email = text(body.email)?.toLowerCase() ?? null;
  const password = typeof body.password === "string" ? body.password : "";

  if (!lengthOk(name, 3, 40)) errors.name = "Name must be 3 to 40 characters.";
  if (!email || !CAMPUS_EMAIL_PATTERN.test(email)) errors.email = "Use your university email (.edu or .edu.pk).";
  if (password.length < 8 || password.length > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    errors.password = "Password needs 8 to 72 characters, with a letter and a number.";
  }
  return { data: { name, email, password }, errors };
}
