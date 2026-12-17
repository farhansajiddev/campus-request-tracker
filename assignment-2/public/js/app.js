"use strict";

/*
 * app.js: FixIt Campus (Assignment 2).
 * Same interface as Assignment 1, but the data now lives on the server.
 * Every change goes through the JSON endpoint api/requests.php using fetch + async/await.
 *
 * Sections:
 *   1. Settings and state
 *   2. Talking to the server (api helper)
 *   3. Date helpers
 *   4. Rendering (summary, list, loading/error/empty states)
 *   5. Form: create and edit
 *   6. Card buttons: status, edit, delete
 *   7. Filters, saved preference, navigation
 */

/* ---------- 1. Settings and state ---------- */

// Settings written into the page by index.php
const CONFIG = JSON.parse(document.getElementById("app-config").textContent);
const API_URL = "api/requests.php";
const PREF_KEY = "fixit-campus-view-prefs"; // browser storage: only the sort order and "mine only" (non-sensitive)

const PRIORITY_RANK = { Urgent: 0, High: 1, Medium: 2, Low: 3 };
const NEXT_STATUS = { "Open": "In progress", "In progress": "Resolved", "Resolved": "Open" };
const STATUS_ACTION = { "Open": "Start work", "In progress": "Mark resolved", "Resolved": "Reopen" };

let requests = [];        // last list received from the server
let editingId = null;     // id of the request being edited, or null when creating
let loaded = false;       // true once the first list has arrived

const filters = { search: "", status: "all", category: "all", priority: "all", sort: "newest", overdueOnly: false, mineOnly: false };

const $ = id => document.getElementById(id);
const requestForm = $("request-form");
const filterForm = $("filter-form");
const list = $("request-list");

/* ---------- 2. Talking to the server ---------- */

class ApiError extends Error {
  constructor(message, status, payload) {
    super(message);
    this.status = status;
    this.fields = payload?.fields ?? {};
    this.payload = payload ?? {};
  }
}

/**
 * Send a request to the JSON endpoint and return the parsed { ok, data } payload.
 * Throws ApiError for network problems and for any non-2xx answer.
 */
async function api(method, query = "", body) {
  const options = {
    method,
    credentials: "same-origin",
    headers: { "Accept": "application/json" }
  };
  if (method !== "GET") options.headers["X-CSRF-Token"] = CONFIG.csrfToken;
  if (body !== undefined) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(API_URL + query, options);
  } catch (networkError) {
    throw new ApiError("Could not reach the server. Check that it is running, then try again.", 0);
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch (parseError) {
    // The server sent something that is not JSON (e.g. a PHP error page)
  }

  if (response.status === 401) {
    window.location.href = "login.php?expired=1"; // session ended
  }
  if (!response.ok || !payload || payload.ok !== true) {
    throw new ApiError(payload?.error || `The server answered with an error (${response.status}).`, response.status, payload);
  }
  return payload;
}

/* ---------- 3. Date helpers ---------- */

function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function addDays(iso, days) {
  const date = parseISODate(iso);
  date.setDate(date.getDate() + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

function formatDate(iso) {
  return parseISODate(iso).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ---------- 4. Rendering ---------- */

// Create an element; text goes in with textContent, so server data is never parsed as HTML
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function fillSelect(select, values) {
  values.forEach(value => {
    const option = el("option", "", value);
    option.value = value;
    select.append(option);
  });
}

/** Show exactly one of: loading, error, ready (list or empty). */
function setListState(state, message) {
  $("loading-state").hidden = state !== "loading";
  $("error-state").hidden = state !== "error";
  if (state === "loading" && !loaded) {
    $("empty-state").hidden = true;
    $("result-count").textContent = "";
  }
  list.setAttribute("aria-busy", String(state === "loading"));
  if (state === "error") {
    $("error-message").textContent = message;
    $("empty-state").hidden = true;
    list.replaceChildren();
    $("result-count").textContent = "";
  }
}

function showToast(message, type = "success") {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = `toast toast-${type}`;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 4000);
}

function getVisibleRequests() {
  const squash = text => text.toLowerCase().replace(/[^a-z0-9]/g, "");
  const term = filters.search.trim().toLowerCase();

  return requests
    .filter(r => {
      if (filters.status !== "all" && r.status !== filters.status) return false;
      if (filters.category !== "all" && r.category !== filters.category) return false;
      if (filters.priority !== "all" && r.priority !== filters.priority) return false;
      if (filters.overdueOnly && !r.is_overdue) return false;
      if (filters.mineOnly && !r.is_mine) return false;
      if (term) {
        const haystack = [r.code, r.title, r.description, r.building, r.room, r.reporter_name].join(" ").toLowerCase();
        if (!haystack.includes(term) && !squash(haystack).includes(squash(term))) return false;
      }
      return true;
    })
    .sort((a, b) => {
      switch (filters.sort) {
        case "oldest": return a.created_at.localeCompare(b.created_at) || a.id - b.id;
        case "priority": return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.due_date.localeCompare(b.due_date);
        case "due":
          if ((a.status === "Resolved") !== (b.status === "Resolved")) return a.status === "Resolved" ? 1 : -1;
          return a.due_date.localeCompare(b.due_date);
        default: return b.created_at.localeCompare(a.created_at) || b.id - a.id;
      }
    });
}

function actionButton(label, action, r, className = "btn-ghost") {
  const button = el("button", `btn btn-small ${className}`, label);
  button.type = "button";
  button.dataset.action = action;
  button.dataset.id = r.id;
  button.setAttribute("aria-label", `${label}: ${r.code} ${r.title}`);
  return button;
}

function createCard(r) {
  const card = el("li", "card");
  card.id = `card-${r.id}`;
  if (r.is_overdue) card.classList.add("is-overdue");
  if (r.status === "Resolved") card.classList.add("is-resolved");

  const top = el("div", "card-top");
  const badges = el("div", "badges");
  badges.append(el("span", `badge priority-${r.priority.toLowerCase()}`, r.priority));
  badges.append(el("span", `badge status-${r.status.replace(" ", "-").toLowerCase()}`, r.status));
  if (r.safety) badges.append(el("span", "badge badge-safety", "Safety"));
  if (r.is_mine) badges.append(el("span", "badge badge-mine", "Yours"));
  top.append(el("span", "card-id", r.code), badges);

  const meta = el("dl", "card-meta");
  const addMeta = (label, value, className = "") => {
    const row = el("div", className);
    row.append(el("dt", "", label), el("dd", "", value));
    meta.append(row);
  };
  addMeta("Reported", `${formatDate(r.created_at)} by ${r.reporter_name}`);
  if (r.status === "Resolved") {
    addMeta("Target", `${formatDate(r.due_date)} (closed)`);
  } else {
    const left = r.days_left;
    const note = left < 0 ? `overdue by ${plural(-left, "day")}` : left === 0 ? "due today" : `${plural(left, "day")} left`;
    addMeta("Target", `${formatDate(r.due_date)} (${note})`, left < 0 ? "meta-overdue" : "");
  }
  if (r.visit_date) addMeta("Visit", formatDate(r.visit_date));

  const actions = el("div", "card-actions");
  if (r.can_change_status) actions.append(actionButton(STATUS_ACTION[r.status], "status", r, "btn-primary"));
  if (r.can_edit) actions.append(actionButton("Edit", "edit", r));
  if (r.can_delete) actions.append(actionButton("Delete", "delete", r, "btn-danger"));

  card.append(
    top,
    el("h3", "card-title", r.title),
    el("p", "card-where", `${r.category} · ${r.building}, ${r.room}`),
    el("p", "card-desc", r.description),
    meta
  );
  if (actions.childElementCount) card.append(actions);
  return card;
}

function renderList() {
  if (!loaded) return; // nothing to show until the server has answered
  const visible = getVisibleRequests();
  list.replaceChildren(...visible.map(createCard));

  const empty = $("empty-state");
  empty.hidden = visible.length > 0;
  if (requests.length === 0) {
    $("empty-title").textContent = "No requests yet.";
    $("empty-hint").textContent = "Use the form to report the first one.";
    $("empty-clear").hidden = true;
  } else {
    $("empty-title").textContent = "No requests match these filters.";
    $("empty-hint").textContent = "Try a different search term, or clear the filters.";
    $("empty-clear").hidden = false;
  }
  $("result-count").textContent = `Showing ${visible.length} of ${plural(requests.length, "request")}`;
}

function renderSummary() {
  const count = status => requests.filter(r => r.status === status).length;
  $("stat-total").textContent = requests.length;
  $("stat-open").textContent = count("Open");
  $("stat-progress").textContent = count("In progress");
  $("stat-resolved").textContent = count("Resolved");
  $("stat-overdue").textContent = requests.filter(r => r.is_overdue).length;

  const unresolved = requests.filter(r => r.status !== "Resolved");
  const counts = CONFIG.categories
    .map(cat => ({ cat, n: unresolved.filter(r => r.category === cat).length }))
    .filter(item => item.n > 0);
  const max = Math.max(1, ...counts.map(item => item.n));
  const bars = $("category-bars");

  if (counts.length === 0) {
    bars.replaceChildren(el("li", "bar-empty", "Nothing unresolved."));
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

/** Load (or reload) every request from the server. */
async function loadRequests() {
  setListState("loading");
  try {
    const { data } = await api("GET");
    requests = data;
    loaded = true;
    setListState("ready");
    renderAll();
  } catch (error) {
    loaded = false;
    setListState("error", error.message);
  }
}

/** Replace one request in the local list with the server's copy (or add it). */
function upsertRequest(updated) {
  const index = requests.findIndex(r => r.id === updated.id);
  if (index === -1) requests.push(updated);
  else requests[index] = updated;
}

/* ---------- 5. Form: create and edit ---------- */

const formStatus = $("form-status");
const submitButton = $("submit-button");

function showFormMessage(type, text, linkId) {
  formStatus.className = `form-status show ${type}`;
  formStatus.replaceChildren(el("p", "", text));
  if (linkId) {
    const r = requests.find(item => item.id === linkId);
    const button = el("button", "btn btn-small btn-ghost", `Show ${r ? r.code : "it"} in the tracker`);
    button.type = "button";
    button.addEventListener("click", () => showRequest(linkId));
    formStatus.append(button);
  }
}

function clearFormMessage() {
  formStatus.className = "form-status";
  formStatus.replaceChildren();
}

/** Show the server's per-field messages under each field. */
function showFieldErrors(fields) {
  clearFieldErrors();
  let first = null;
  Object.entries(fields).forEach(([name, message]) => {
    const input = name === "priority" ? $("priority-group") : requestForm.elements[name];
    const holder = name === "priority" ? $("priority-group") : input?.closest(".field");
    if (!holder) return;
    const note = el("small", "field-error", message);
    note.id = `error-${name}`;
    holder.append(note);
    if (input && input.setAttribute) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", [input.getAttribute("aria-describedby"), note.id].filter(Boolean).join(" "));
    }
    first ??= name === "priority" ? requestForm.querySelector('input[name="priority"]') : input;
  });
  first?.focus();
}

function clearFieldErrors() {
  requestForm.querySelectorAll(".field-error").forEach(note => {
    const field = requestForm.querySelector(`[aria-describedby~="${note.id}"]`);
    if (field) {
      const rest = field.getAttribute("aria-describedby").split(" ").filter(id => id !== note.id).join(" ");
      rest ? field.setAttribute("aria-describedby", rest) : field.removeAttribute("aria-describedby");
      field.removeAttribute("aria-invalid");
    }
    note.remove();
  });
}

function selectedPriority() {
  return requestForm.querySelector('input[name="priority"]:checked')?.value ?? "";
}

function updateSlaPreview() {
  const priority = selectedPriority();
  const preview = $("sla-preview");
  if (!priority) {
    preview.textContent = "Pick a priority to see the target response date.";
    return;
  }
  const days = CONFIG.slaDays[priority];
  preview.textContent = `${priority}: target response within ${plural(days, "day")}, by ${formatDate(addDays(CONFIG.today, days))}.`;
}

function updateDescCount() {
  const length = $("description").value.trim().length;
  $("desc-count").textContent = `${length} / 400 characters (at least 20)`;
  $("desc-count").classList.toggle("help-ok", length >= 20);
}

// Rule: a safety hazard is always Urgent (the server enforces this too)
function applySafetyRule() {
  const safe = $("safety").checked;
  requestForm.querySelectorAll('input[name="priority"]').forEach(radio => {
    if (safe) radio.checked = radio.value === "Urgent";
    radio.disabled = safe && radio.value !== "Urgent";
  });
  updateSlaPreview();
}

function checkTrimmedLength(field) {
  const tooShort = field.value.length > 0 && field.value.trim().length < field.minLength;
  field.setCustomValidity(tooShort ? `Please enter at least ${field.minLength} characters (spaces don't count).` : "");
}

function readForm() {
  const data = new FormData(requestForm);
  return {
    title: (data.get("title") || "").trim(),
    category: data.get("category") || "",
    building: data.get("building") || "",
    room: (data.get("room") || "").trim(),
    priority: $("safety").checked ? "Urgent" : (data.get("priority") || ""),
    safety: $("safety").checked,
    description: (data.get("description") || "").trim(),
    visit_date: data.get("visit_date") || ""
  };
}

function setSaving(saving) {
  submitButton.disabled = saving;
  submitButton.textContent = saving ? "Saving…" : editingId ? "Save changes" : "Submit request";
  requestForm.setAttribute("aria-busy", String(saving));
}

async function handleSubmit(event) {
  event.preventDefault();
  clearFormMessage();
  clearFieldErrors();
  ["title", "description"].forEach(id => checkTrimmedLength($(id)));
  if (!requestForm.checkValidity()) {
    requestForm.reportValidity();
    return;
  }

  setSaving(true);
  try {
    const body = readForm();
    const wasEditing = editingId;
    const { data } = wasEditing
      ? await api("PATCH", `?id=${wasEditing}`, body)
      : await api("POST", "", body);

    upsertRequest(data);
    leaveEditMode();
    requestForm.reset();
    renderAll();
    showFormMessage("success",
      wasEditing ? `${data.code} updated.` : `${data.code} submitted. Target response: ${formatDate(data.due_date)}.`,
      data.id);
    showToast(wasEditing ? `${data.code} saved` : `${data.code} submitted`);
  } catch (error) {
    if (error.status === 422) {
      showFormMessage("error", error.message);
      showFieldErrors(error.fields);
    } else if (error.status === 409) {
      showFormMessage("warning", error.message, error.payload.duplicate_id);
    } else {
      showFormMessage("error", error.message);
    }
  } finally {
    setSaving(false);
  }
}

function enterEditMode(r) {
  requestForm.reset();      // the reset handler leaves edit mode, so set editingId after it
  editingId = r.id;
  clearFormMessage();
  clearFieldErrors();

  // reset() runs before we fill the fields, so fill them on the next tick
  setTimeout(() => {
    $("title").value = r.title;
    $("category").value = r.category;
    $("building").value = r.building;
    $("room").value = r.room;
    $("description").value = r.description;
    $("visit-date").value = r.visit_date || "";
    $("safety").checked = r.safety;
    const radio = requestForm.querySelector(`input[name="priority"][value="${r.priority}"]`);
    if (radio) radio.checked = true;
    applySafetyRule();
    updateDescCount();
    ["title", "description"].forEach(id => checkTrimmedLength($(id))); // values set by code don't fire "input"

    $("form-title").textContent = `Edit ${r.code}`;
    submitButton.textContent = "Save changes";
    $("reset-button").textContent = "Cancel edit";
    $("new-request").classList.add("is-editing");
    $("new-request").scrollIntoView({ behavior: "smooth", block: "start" });
    $("title").focus({ preventScroll: true });
  }, 0);
}

function leaveEditMode() {
  editingId = null;
  $("form-title").textContent = "Report a problem";
  submitButton.textContent = "Submit request";
  $("reset-button").textContent = "Clear form";
  $("new-request").classList.remove("is-editing");
}

/* ---------- 6. Card buttons ---------- */

async function handleListClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const r = requests.find(item => item.id === Number(button.dataset.id));
  if (!r) return;

  if (button.dataset.action === "edit") {
    enterEditMode(r);
    return;
  }

  if (button.dataset.action === "delete" && !confirm(`Delete ${r.code} "${r.title}"? This cannot be undone.`)) {
    return;
  }

  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = "Working…";
  try {
    if (button.dataset.action === "status") {
      const { data } = await api("PATCH", `?id=${r.id}`, { status: NEXT_STATUS[r.status] });
      upsertRequest(data);
      renderAll();
      showToast(`${data.code} is now ${data.status}`);
      list.querySelector(`button[data-action="status"][data-id="${data.id}"]`)?.focus();
    } else if (button.dataset.action === "delete") {
      await api("DELETE", `?id=${r.id}`);
      requests = requests.filter(item => item.id !== r.id);
      if (editingId === r.id) { leaveEditMode(); requestForm.reset(); }
      renderAll();
      showToast(`${r.code} deleted`);
    }
  } catch (error) {
    showToast(error.message, "error");
    if (error.status === 403 || error.status === 404) loadRequests(); // our copy is out of date
    else { button.disabled = false; button.textContent = originalLabel; }
  }
}

/* ---------- 7. Filters, preference, navigation ---------- */

function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ sort: filters.sort, mineOnly: filters.mineOnly }));
  } catch (e) { /* storage unavailable: not important */ }
}

function loadPrefs() {
  try {
    const prefs = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
    if (["newest", "oldest", "priority", "due"].includes(prefs.sort)) $("sort").value = prefs.sort;
    $("mine-only").checked = prefs.mineOnly === true;
  } catch (e) { /* ignore broken or blocked storage */ }
}

function readFilters() {
  filters.search = $("search").value;
  filters.status = $("filter-status").value;
  filters.category = $("filter-category").value;
  filters.priority = $("filter-priority").value;
  filters.sort = $("sort").value;
  filters.overdueOnly = $("overdue-only").checked;
  filters.mineOnly = $("mine-only").checked;
  savePrefs();
  renderList();
}

function resetFilters() {
  filterForm.reset();
  readFilters();
}

function showRequest(id) {
  filterForm.reset();
  const r = requests.find(item => item.id === id);
  $("search").value = r ? r.code : "";
  readFilters();
  const card = $(`card-${id}`);
  if (card) {
    card.scrollIntoView({ behavior: "smooth", block: "center" });
    card.classList.add("flash");
    setTimeout(() => card.classList.remove("flash"), 1600);
  }
}

function handleStatClick(event) {
  const button = event.target.closest("button[data-stat]");
  if (!button) return;
  filterForm.reset();
  const stat = button.dataset.stat;
  if (stat === "overdue") $("overdue-only").checked = true;
  else if (stat !== "all") $("filter-status").value = stat;
  readFilters();
  $("tracker").scrollIntoView({ behavior: "smooth" });
}

function setupNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = $("site-nav");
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

function init() {
  fillSelect($("category"), CONFIG.categories);
  fillSelect($("building"), CONFIG.buildings);
  fillSelect($("filter-category"), CONFIG.categories);
  $("visit-date").min = CONFIG.today;
  $("visit-date").max = addDays(CONFIG.today, CONFIG.maxVisitDaysAhead);
  setupNav();

  requestForm.addEventListener("submit", handleSubmit);
  requestForm.addEventListener("reset", () => {
    if (editingId) leaveEditMode();
    clearFieldErrors();
    setTimeout(() => {
      ["title", "description"].forEach(id => checkTrimmedLength($(id))); // clear old custom messages
      applySafetyRule(); updateDescCount(); updateSlaPreview();
    }, 0);
  });
  requestForm.addEventListener("change", event => {
    if (event.target.name === "priority") updateSlaPreview();
  });
  $("safety").addEventListener("change", applySafetyRule);
  $("description").addEventListener("input", updateDescCount);
  ["title", "description"].forEach(id => $(id).addEventListener("input", () => checkTrimmedLength($(id))));

  filterForm.addEventListener("input", readFilters);
  filterForm.addEventListener("submit", event => event.preventDefault());
  filterForm.addEventListener("reset", () => setTimeout(readFilters, 0));
  $("empty-clear").addEventListener("click", resetFilters);
  $("retry-button").addEventListener("click", loadRequests);
  $("refresh-button").addEventListener("click", loadRequests);
  list.addEventListener("click", handleListClick);
  document.querySelector(".stats").addEventListener("click", handleStatClick);

  loadPrefs();
  readFilters();
  loadRequests();
}

init();
