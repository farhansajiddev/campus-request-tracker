"use strict";

/*
 * app.js: all behaviour for FixIt Campus.
 * Sections:
 *   1. Settings and state
 *   2. Date helpers
 *   3. Saving and loading (localStorage)
 *   4. Business rules (target date, overdue, duplicates)
 *   5. Rendering (summary, list, empty state)
 *   6. Form: validation, live preview, submit
 *   7. Filters, sorting, card buttons, navigation
 */

/* ---------- 1. Settings and state ---------- */

const STORAGE_KEY = "fixit-campus-requests-v1";
const MAX_VISIT_DAYS_AHEAD = 30;
const PRIORITY_RANK = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
const NEXT_STATUS = { "Open": "In progress", "In progress": "Resolved", "Resolved": "Open" };
const ACTION_LABEL = { "Open": "Start work", "In progress": "Mark resolved", "Resolved": "Reopen" };

let requests = loadRequests();

const filters = {
  search: "",
  status: "all",
  category: "all",
  priority: "all",
  sort: "newest",
  overdueOnly: false
};

// DOM references
const requestForm = document.getElementById("request-form");
const formStatus = document.getElementById("form-status");
const slaPreview = document.getElementById("sla-preview");
const descField = document.getElementById("description");
const descCount = document.getElementById("desc-count");
const safetyBox = document.getElementById("safety");
const visitDate = document.getElementById("visit-date");
const filterForm = document.getElementById("filter-form");
const list = document.getElementById("request-list");
const emptyState = document.getElementById("empty-state");
const resultCount = document.getElementById("result-count");

/* ---------- 2. Date helpers ---------- */
// Dates are stored as "YYYY-MM-DD" strings in local time. Strings in this
// format compare correctly with < and >, which keeps the overdue check simple.

function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function todayISO() {
  return toISODate(new Date());
}

function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso, days) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

function daysBetween(fromIso, toIso) {
  const ms = parseISODate(toIso) - parseISODate(fromIso);
  return Math.round(ms / 86400000);
}

function formatDate(iso) {
  return parseISODate(iso).toLocaleDateString("en-GB", {
    weekday: "short", day: "numeric", month: "short"
  });
}

/* ---------- 3. Saving and loading ---------- */

function buildSampleRequests() {
  const today = todayISO();
  return SAMPLE_REQUESTS.map(sample => {
    const { daysAgo, ...rest } = sample;
    return { ...rest, createdAt: addDays(today, -daysAgo) };
  });
}

function loadRequests() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    // Storage blocked or corrupted: fall back to the sample data
  }
  return buildSampleRequests();
}

function saveRequests() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
  } catch (err) {
    // Not fatal: the app still works for this visit
  }
}

function nextId() {
  const numbers = requests.map(r => Number(r.id.replace("REQ-", ""))).filter(n => !isNaN(n));
  const highest = numbers.length ? Math.max(...numbers) : 1000;
  return `REQ-${highest + 1}`;
}

/* ---------- 4. Business rules ---------- */

function dueDate(request) {
  return addDays(request.createdAt, SLA_DAYS[request.priority]);
}

function isOverdue(request) {
  return request.status !== "Resolved" && todayISO() > dueDate(request);
}

// Rule: only one unresolved request per building + room + category
function findDuplicate(building, room, category) {
  const roomKey = room.trim().toLowerCase();
  return requests.find(r =>
    r.status !== "Resolved" &&
    r.building === building &&
    r.category === category &&
    r.room.trim().toLowerCase() === roomKey
  );
}

/* ---------- 5. Rendering ---------- */

// Small helper to create an element with a class and text
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text; // textContent: user input is never parsed as HTML
  return node;
}

function fillSelect(select, options) {
  options.forEach(value => {
    const option = el("option", "", value);
    option.value = value;
    select.append(option);
  });
}

function getVisibleRequests() {
  const term = filters.search.trim().toLowerCase();

  const visible = requests.filter(r => {
    if (filters.status !== "all" && r.status !== filters.status) return false;
    if (filters.category !== "all" && r.category !== filters.category) return false;
    if (filters.priority !== "all" && r.priority !== filters.priority) return false;
    if (filters.overdueOnly && !isOverdue(r)) return false;
    if (term) {
      const haystack = [r.id, r.title, r.description, r.building, r.room, r.reporter]
        .join(" ").toLowerCase();
      // Compare with punctuation and spaces removed, so "wifi" also finds "Wi-Fi"
      const squash = text => text.replace(/[^a-z0-9]/g, "");
      if (!haystack.includes(term) && !squash(haystack).includes(squash(term))) return false;
    }
    return true;
  });

  visible.sort((a, b) => {
    switch (filters.sort) {
      case "oldest":
        return a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id);
      case "priority":
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || dueDate(a).localeCompare(dueDate(b));
      case "due":
        // Resolved requests go to the bottom when sorting by due date
        if ((a.status === "Resolved") !== (b.status === "Resolved")) return a.status === "Resolved" ? 1 : -1;
        return dueDate(a).localeCompare(dueDate(b));
      default: // newest
        return b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
    }
  });

  return visible;
}

function createCard(r) {
  const card = el("li", "card");
  card.id = `card-${r.id}`;
  if (isOverdue(r)) card.classList.add("is-overdue");
  if (r.status === "Resolved") card.classList.add("is-resolved");

  const top = el("div", "card-top");
  top.append(el("span", "card-id", r.id));
  const badges = el("div", "badges");
  badges.append(el("span", `badge priority-${r.priority.toLowerCase()}`, r.priority));
  badges.append(el("span", `badge status-${r.status.replace(" ", "-").toLowerCase()}`, r.status));
  if (r.safety) badges.append(el("span", "badge badge-safety", "Safety"));
  top.append(badges);

  const title = el("h3", "card-title", r.title);
  const where = el("p", "card-where", `${r.category} · ${r.building}, ${r.room}`);
  const desc = el("p", "card-desc", r.description);

  const meta = el("dl", "card-meta");
  const addMeta = (label, value, className) => {
    const wrap = el("div", className || "");
    wrap.append(el("dt", "", label), el("dd", "", value));
    meta.append(wrap);
  };
  addMeta("Reported", `${formatDate(r.createdAt)} by ${r.reporter}`);

  if (r.status === "Resolved") {
    addMeta("Target", `${formatDate(dueDate(r))} (closed)`);
  } else {
    const left = daysBetween(todayISO(), dueDate(r));
    let note;
    if (left < 0) note = `overdue by ${-left} day${left === -1 ? "" : "s"}`;
    else if (left === 0) note = "due today";
    else note = `${left} day${left === 1 ? "" : "s"} left`;
    addMeta("Target", `${formatDate(dueDate(r))} (${note})`, left < 0 ? "meta-overdue" : "");
  }
  if (r.visitDate) addMeta("Visit", formatDate(r.visitDate));

  const actions = el("div", "card-actions");
  const button = el("button", "btn btn-small btn-primary", ACTION_LABEL[r.status]);
  button.type = "button";
  button.dataset.action = "advance";
  button.dataset.id = r.id;
  button.setAttribute("aria-label", `${ACTION_LABEL[r.status]}: ${r.id} ${r.title}`);
  actions.append(button);

  card.append(top, title, where, desc, meta, actions);
  return card;
}

function renderList() {
  const visible = getVisibleRequests();
  list.replaceChildren(...visible.map(createCard));

  emptyState.hidden = visible.length > 0;
  resultCount.textContent = requests.length === 0
    ? "No requests yet. Use the form to report the first one."
    : `Showing ${visible.length} of ${requests.length} request${requests.length === 1 ? "" : "s"}`;
}

function renderSummary() {
  const count = status => requests.filter(r => r.status === status).length;
  document.getElementById("stat-total").textContent = requests.length;
  document.getElementById("stat-open").textContent = count("Open");
  document.getElementById("stat-progress").textContent = count("In progress");
  document.getElementById("stat-resolved").textContent = count("Resolved");
  document.getElementById("stat-overdue").textContent = requests.filter(isOverdue).length;

  // Bar chart of unresolved requests per category (plain divs, widths in %)
  const unresolved = requests.filter(r => r.status !== "Resolved");
  const bars = document.getElementById("category-bars");
  const counts = CATEGORIES.map(cat => ({
    cat, n: unresolved.filter(r => r.category === cat).length
  })).filter(item => item.n > 0);
  const max = Math.max(1, ...counts.map(item => item.n));

  if (counts.length === 0) {
    bars.replaceChildren(el("li", "bar-empty", "Nothing unresolved. Nice work."));
    return;
  }
  bars.replaceChildren(...counts.map(({ cat, n }) => {
    const row = el("li", "bar-row");
    const track = el("span", "bar-track");
    const fill = el("span", "bar-fill");
    fill.style.width = `${(n / max) * 100}%`;
    track.append(fill);
    row.append(el("span", "bar-label", cat), track, el("span", "bar-value", String(n)));
    return row;
  }));
}

function renderAll() {
  renderSummary();
  renderList();
}

/* ---------- 6. Form ---------- */

function showFormMessage(type, text, existingId) {
  formStatus.className = `form-status show ${type}`;
  formStatus.replaceChildren(el("p", "", text));
  if (existingId) {
    const link = el("button", "btn btn-small btn-ghost", `Show ${existingId} in the tracker`);
    link.type = "button";
    link.addEventListener("click", () => showRequest(existingId));
    formStatus.append(link);
  }
}

function clearFormMessage() {
  formStatus.className = "form-status";
  formStatus.replaceChildren();
}

function selectedPriority() {
  const checked = requestForm.querySelector('input[name="priority"]:checked');
  return checked ? checked.value : "";
}

function updateSlaPreview() {
  const priority = selectedPriority();
  if (!priority) {
    slaPreview.textContent = "Pick a priority to see the target response date.";
    return;
  }
  const days = SLA_DAYS[priority];
  const target = addDays(todayISO(), days);
  slaPreview.textContent =
    `${priority}: target response within ${days} day${days === 1 ? "" : "s"}, by ${formatDate(target)}.`;
}

function updateDescCount() {
  const length = descField.value.trim().length;
  descCount.textContent = `${length} / 400 characters (at least 20)`;
  descCount.classList.toggle("help-ok", length >= 20);
}

// Rule: a safety hazard is always Urgent, so lock the priority radios
function applySafetyRule() {
  const radios = requestForm.querySelectorAll('input[name="priority"]');
  radios.forEach(radio => {
    if (safetyBox.checked) {
      radio.checked = radio.value === "Urgent";
      radio.disabled = radio.value !== "Urgent";
    } else {
      radio.disabled = false;
    }
  });
  updateSlaPreview();
}

// Browser validation counts spaces, so "     " would pass minlength.
// This adds a custom message when the trimmed text is too short.
function checkTrimmedLength(field) {
  const trimmed = field.value.trim().length;
  if (field.value.length > 0 && trimmed < field.minLength) {
    field.setCustomValidity(`Please enter at least ${field.minLength} characters (spaces don't count).`);
  } else {
    field.setCustomValidity("");
  }
}

function setVisitDateLimits() {
  visitDate.min = todayISO();
  visitDate.max = addDays(todayISO(), MAX_VISIT_DAYS_AHEAD);
}

function handleSubmit(event) {
  event.preventDefault();
  clearFormMessage();

  ["reporter", "title", "description"].forEach(id => checkTrimmedLength(document.getElementById(id)));
  if (!requestForm.checkValidity()) {
    requestForm.reportValidity(); // shows the browser's own message on the first bad field
    showFormMessage("error", "Please fix the highlighted fields and try again.");
    return;
  }

  const data = new FormData(requestForm);
  const building = data.get("building");
  const room = data.get("room").trim();
  const category = data.get("category");

  const duplicate = findDuplicate(building, room, category);
  if (duplicate) {
    showFormMessage(
      "warning",
      `${duplicate.id} already covers ${category} in ${building}, ${duplicate.room} and is still ${duplicate.status.toLowerCase()}. ` +
      "Please follow that request instead of opening a new one.",
      duplicate.id
    );
    return;
  }

  const safety = safetyBox.checked;
  const request = {
    id: nextId(),
    title: data.get("title").trim(),
    category,
    building,
    room,
    priority: safety ? "Urgent" : data.get("priority"),
    status: "Open",
    safety,
    reporter: data.get("reporter").trim(),
    email: data.get("email").trim(),
    description: data.get("description").trim(),
    visitDate: data.get("visitDate") || "",
    createdAt: todayISO()
  };

  requests.push(request);
  saveRequests();
  requestForm.reset();
  renderAll();
  showFormMessage(
    "success",
    `${request.id} submitted. Target response: ${formatDate(dueDate(request))}.`,
    request.id
  );
}

/* ---------- 7. Filters, cards, navigation ---------- */

function readFilters() {
  filters.search = document.getElementById("search").value;
  filters.status = document.getElementById("filter-status").value;
  filters.category = document.getElementById("filter-category").value;
  filters.priority = document.getElementById("filter-priority").value;
  filters.sort = document.getElementById("sort").value;
  filters.overdueOnly = document.getElementById("overdue-only").checked;
  renderList();
}

function resetFilters() {
  filterForm.reset();
  readFilters();
}

// Clear the filters, search for one ID, then scroll to and highlight its card
function showRequest(id) {
  filterForm.reset();
  document.getElementById("search").value = id;
  readFilters();
  const card = document.getElementById(`card-${id}`);
  if (card) {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("flash");
    setTimeout(() => card.classList.remove("flash"), 1600);
  }
}

function handleListClick(event) {
  const button = event.target.closest('button[data-action="advance"]');
  if (!button) return;
  const request = requests.find(r => r.id === button.dataset.id);
  if (!request) return;

  request.status = NEXT_STATUS[request.status];
  saveRequests();
  renderAll();

  // Keep keyboard focus on the same card's button after re-rendering
  const again = list.querySelector(`button[data-id="${request.id}"]`);
  if (again) again.focus();
  resultCount.textContent = `${request.id} is now ${request.status}. ` + resultCount.textContent;
}

function handleStatClick(event) {
  const button = event.target.closest("button[data-stat]");
  if (!button) return;
  filterForm.reset();
  const stat = button.dataset.stat;
  if (stat === "overdue") document.getElementById("overdue-only").checked = true;
  else if (stat !== "all") document.getElementById("filter-status").value = stat;
  readFilters();
  document.getElementById("tracker").scrollIntoView({ behavior: "smooth" });
}

function setupNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!open));
    nav.classList.toggle("open", !open);
  });
  nav.addEventListener("click", event => {
    if (event.target.matches("a")) {
      toggle.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
    }
  });
}

function fillSlaTable() {
  const body = document.getElementById("sla-table-body");
  Object.entries(SLA_DAYS).forEach(([priority, days]) => {
    const row = el("tr");
    row.append(el("td", "", priority), el("td", "", `${days} day${days === 1 ? "" : "s"}`));
    body.append(row);
  });
}

/* ---------- Start-up ---------- */

function init() {
  fillSelect(document.getElementById("category"), CATEGORIES);
  fillSelect(document.getElementById("building"), BUILDINGS);
  fillSelect(document.getElementById("filter-category"), CATEGORIES);
  fillSlaTable();
  setVisitDateLimits();
  setupNav();

  // Form events
  requestForm.addEventListener("submit", handleSubmit);
  requestForm.addEventListener("reset", () => {
    // reset fires before the fields clear, so update the UI on the next tick
    setTimeout(() => {
      applySafetyRule();
      updateDescCount();
      updateSlaPreview();
    }, 0);
  });
  requestForm.addEventListener("change", event => {
    if (event.target.name === "priority") updateSlaPreview();
  });
  safetyBox.addEventListener("change", applySafetyRule);
  descField.addEventListener("input", updateDescCount);
  ["reporter", "title", "description"].forEach(id => {
    const field = document.getElementById(id);
    field.addEventListener("input", () => checkTrimmedLength(field));
  });

  // Filter and tracker events
  filterForm.addEventListener("input", readFilters);
  filterForm.addEventListener("submit", event => event.preventDefault()); // Enter in search should not reload
  filterForm.addEventListener("reset", () => setTimeout(readFilters, 0));
  document.getElementById("empty-clear").addEventListener("click", resetFilters);
  list.addEventListener("click", handleListClick);
  document.querySelector(".stats").addEventListener("click", handleStatClick);

  document.getElementById("reset-data").addEventListener("click", () => {
    if (confirm("Replace all requests with the original sample data?")) {
      requests = buildSampleRequests();
      saveRequests();
      resetFilters();
      renderSummary();
    }
  });

  renderAll();
}

init();
