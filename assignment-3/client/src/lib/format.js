// format.js: small display helpers shared by many components.

export const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISODate(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function addDays(iso, days) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

export const todayISO = () => toISODate(new Date());

export function formatDate(iso) {
  return parseISODate(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

export function formatDateTime(value) {
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** "3 days left", "due today", "overdue by 2 days" */
export function dueNote(daysLeft) {
  if (daysLeft === null || daysLeft === undefined) return "closed";
  if (daysLeft < 0) return `overdue by ${plural(-daysLeft, "day")}`;
  if (daysLeft === 0) return "due today";
  return `${plural(daysLeft, "day")} left`;
}

export const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, "-");
