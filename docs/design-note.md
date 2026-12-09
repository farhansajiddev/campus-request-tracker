# Design note: FixIt Campus

**Assignment 1, Idea #13: Campus Management Request Tracker**  
**Student:** Farhan Sajid (CMS ID 504286), BS Software Engineering, NUST SEECS

## User and problem

**Users.** Students and staff who notice a problem on campus (a broken socket, a leaking pipe, Wi-Fi that keeps dropping), and the facilities coordinator who decides what gets fixed first.

**Problem.** Today these problems are reported by word of mouth, WhatsApp groups or a note on the door. Reports get lost, the same fault is reported five times, and nobody can see which jobs are late. Students do not know if anyone is working on their issue.

**Core workflow.**

1. A student fills in the form: what is broken, where (building and room), category and priority.
2. The app sets a target response date from the priority and blocks a duplicate report for the same room and category.
3. The request appears in the tracker. Staff search and filter it and move it from **Open** to **In progress** to **Resolved**.
4. The summary at the top shows totals, overdue jobs and which categories have the most open work.

## Rule / data variant

| Rule | How the app applies it |
|---|---|
| Target response time by priority | Urgent 1 day, High 3 days, Medium 7 days, Low 14 days. An unresolved request past its date is marked **overdue**. |
| Safety hazards are always Urgent | Ticking "safety hazard" selects Urgent and locks the other priorities. |
| One unresolved request per room + category | Submitting a duplicate is blocked and the form links to the existing request. |

## Wireframe

![Wireframe](wireframe.svg)

- **Desktop:** form on the left, tracker on the right, cards in a grid.
- **Tablet:** form above the tracker, form fields and cards in two columns.
- **Mobile:** one column, collapsible menu, filters stacked.

## WDLC stages

| Stage | What I did |
|---|---|
| 1. Planning / requirements | Picked the user (student reporter, facilities coordinator), listed what a request needs (location, category, priority, description, contact) and the rules above. |
| 2. Analysis | Decided the key interactions: submit with validation, duplicate check, target-date calculation, filter/search/sort, status changes, summary counts. |
| 3. Design | Drew the wireframe for three screen sizes, chose a colour scheme with clear priority/status colours, planned a mobile-first layout. |
| 4. Development | Semantic HTML structure, CSS (variables, Flexbox, Grid, 2 media queries), vanilla JavaScript for the logic and DOM events. |
| 5. Testing | Tested empty search results, whitespace-only text, non-university email, bad room text, past/far-future visit dates, duplicate reports, the safety rule, and layouts at 390px, 820px and 1366px. |
| 6. Deployment | Hosted on GitHub Pages (static files, no server needed). |
| 7. Maintenance | Assignments 2 and 3 will add a server and database for the same app. |

## What runs where

| Runs in the browser (client), now | Would run on a server (later assignments) |
|---|---|
| Rendering the page, layout and responsive design | Storing requests in a shared database so everyone sees the same list |
| Form validation (HTML attributes + JavaScript) | Validating again on the server (client checks can be bypassed) |
| Target-date and overdue calculation | Logging in students and staff; only staff may change status |
| Search, filter, sort and summary counts | Sending email notifications when status changes |
| Saving data in `localStorage` (this browser only) | Generating unique request IDs safely when many users submit at once |

At this stage there is **no backend**. All data lives in the browser's `localStorage`, so each browser has its own copy.
