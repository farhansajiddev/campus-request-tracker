# FixIt Campus: Campus Maintenance Request Tracker

| Assignment | Folder | How to run |
|---|---|---|
| **1. Client-side web app** (HTML, CSS, JavaScript) | this folder (root) | Live: https://farhansajiddev.github.io/campus-request-tracker/ |
| **2. PHP and Fetch app** (PHP, PDO, SQLite, JSON, fetch) | [`assignment-2/`](assignment-2/) | Local server, see [`assignment-2/README.md`](assignment-2/README.md) |
| **3. Full-stack MERN app** (React, Express, MongoDB) | [`assignment-3/`](assignment-3/) | Local demo, see [`assignment-3/README.md`](assignment-3/README.md) |

Each stage is also kept as its own branch: [`assignment-1`](https://github.com/farhansajiddev/campus-request-tracker/tree/assignment-1), [`assignment-2`](https://github.com/farhansajiddev/campus-request-tracker/tree/assignment-2), [`assignment-3`](https://github.com/farhansajiddev/campus-request-tracker/tree/assignment-3).

---

# Assignment 1

**Assignment 1, Client-side web application**
**Assigned idea:** #13, Campus Management Request Tracker
**Student:** Farhan Sajid  
**CMS ID:** 504286  
**Programme:** BS Software Engineering, NUST SEECS (Class of 2028)

A responsive single-page app where students and staff report campus maintenance problems and track them until they are fixed. Built with **semantic HTML, CSS and vanilla JavaScript only**: no frameworks, no libraries, no backend.

**Live demo:** https://farhansajiddev.github.io/campus-request-tracker/  
**Repository:** https://github.com/farhansajiddev/campus-request-tracker

## Assigned rule / data variant

- **Target response time by priority:** Urgent 1 day, High 3 days, Medium 7 days, Low 14 days. Unresolved requests past their target are flagged **overdue**.
- **Safety hazards are always Urgent:** ticking the safety box forces Urgent priority.
- **No duplicates:** only one unresolved request per building + room + category.

## Features

| Feature | Concepts used |
|---|---|
| Report form with browser validation: required fields, `type="email"`, `pattern`, `minlength`/`maxlength`, date `min`/`max`, radio group in a `fieldset` | HTML forms, accessibility |
| Live target-date preview when a priority is picked | Functions, objects, `change` event |
| Safety hazard checkbox locks priority to Urgent | Conditionals, DOM updates |
| Duplicate detection blocks a second open report for the same room and category | `Array.find`, conditionals |
| Search, filter by status/category/priority, overdue-only, sort four ways | `filter`, `sort`, `input` event |
| Status buttons: Open → In progress → Resolved → Reopen | Event delegation, `click` event |
| Clickable summary counts and a category bar chart | DOM creation, inline width % |
| Empty-state message and "Clear filters" when nothing matches | Edge cases |
| Whitespace-only text rejected with a custom message | `setCustomValidity` |
| Data kept between visits in `localStorage` (with a "Reset sample data" button) | JSON, `try/catch` |
| 8 sample records | Arrays of objects |
| Mobile menu toggle, skip link, focus styles, `aria-live` messages | Accessibility |
| Mobile-first CSS with breakpoints at **600px** and **1024px** | Grid, Flexbox, box model, variables |

## Project structure

```
campus-request-tracker/
├── index.html          # page structure (semantic HTML)
├── css/
│   └── styles.css      # all styling, mobile-first, 2 media queries
├── js/
│   ├── data.js         # categories, buildings, target times, 8 sample records
│   └── app.js          # all logic and DOM events
├── docs/
│   ├── design-note.md  # user/problem, WDLC stages, client vs server
│   └── wireframe.svg   # wireframe for desktop, tablet, mobile
└── screenshots/
```

## Setup and run

No installation or build step.

**Option 1: open the file**
1. Download or clone the repository:
   `git clone https://github.com/farhansajiddev/campus-request-tracker.git`
2. Open `index.html` in Chrome, Edge or Firefox (double-click it).

**Option 2: local server (recommended)**
1. In VS Code, install the **Live Server** extension.
2. Right-click `index.html` → **Open with Live Server**.
   Or, from the project folder: `python -m http.server 8000` and open `http://localhost:8000`.

**Option 3: GitHub Pages**
1. Push the project to GitHub.
2. Repository → **Settings** → **Pages** → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)` → **Save**.
3. After a minute the site is live at `https://farhansajiddev.github.io/campus-request-tracker/`.

To restore the original demo data, press **Reset sample data** in the tracker.

## How to test it

1. Submit the form empty: the browser highlights the required fields.
2. Type spaces only in "Your name": you get a "spaces don't count" message.
3. Use a Gmail address: rejected, must be `.edu` or `.edu.pk`.
4. Report *Electrical* in *Academic Block A*, room *A-104*: blocked as a duplicate of REQ-1001, with a link to it.
5. Tick "safety hazard": priority switches to Urgent and the others lock.
6. Search `zzz`: the empty-state message appears.
7. Click the **Overdue** count at the top: the tracker shows only overdue requests.
8. Click **Start work** on a card: the status changes and the counts update.

## Screenshots

| Desktop (1366px) | Tablet (820px) | Mobile (390px) |
|---|---|---|
| ![Desktop](screenshots/desktop.png) | ![Tablet](screenshots/tablet.png) | ![Mobile](screenshots/mobile.png) |

## Design note and wireframe

See [docs/design-note.md](docs/design-note.md).

## Attribution

- All sample records are invented for this assignment.
- No templates, frameworks or external libraries are used. The font is the system font stack.
- AI assistance: Claude (Anthropic) was used to help write and review the code and documentation. I have reviewed, tested and can explain every part of the application.
