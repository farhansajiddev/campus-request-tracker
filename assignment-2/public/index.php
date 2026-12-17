<?php
/*
 * index.php: the main app page. Logged-in users only.
 * The page is a shell: requests are loaded and changed with fetch() (js/app.js)
 * through the JSON endpoint api/requests.php, without page reloads.
 */
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

$user = require_login_page();

// Settings handed to JavaScript. JSON_SAFE_FLAGS escapes < > & ' " so this is safe inside <script>.
$appConfig = [
    'csrfToken' => csrf_token(),
    'user' => ['id' => (int) $user['id'], 'name' => $user['name'], 'role' => $user['role']],
    'today' => today(),
    'categories' => config('categories'),
    'buildings' => config('buildings'),
    'slaDays' => config('sla_days'),
    'maxVisitDaysAhead' => config('max_visit_days_ahead'),
];
$staff = is_staff($user);
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>FixIt Campus | Campus Maintenance Request Tracker</title>
  <meta name="author" content="Farhan Sajid">
  <link rel="stylesheet" href="css/styles.css">
  <script type="application/json" id="app-config"><?= json_encode($appConfig, JSON_SAFE_FLAGS) ?></script>
  <script src="js/app.js" defer></script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to main content</a>

  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="#top" id="top">
        <span class="brand-mark" aria-hidden="true">FC</span>
        <span class="brand-name">FixIt Campus</span>
      </a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
      <nav class="site-nav" id="site-nav" aria-label="Main">
        <ul>
          <li><a href="#summary">Summary</a></li>
          <li><a href="#new-request">New request</a></li>
          <li><a href="#tracker">Tracker</a></li>
          <li class="user-menu">
            <span class="user-name"><?= h($user['name']) ?>
              <span class="role-badge"><?= $staff ? 'Staff' : 'Student' ?></span></span>
            <form method="post" action="logout.php">
              <input type="hidden" name="csrf_token" value="<?= h(csrf_token()) ?>">
              <button type="submit" class="link-button">Log out</button>
            </form>
          </li>
        </ul>
      </nav>
    </div>
  </header>

  <main id="main">
    <section class="intro" id="summary" aria-labelledby="intro-title">
      <div class="container">
        <h1 id="intro-title">Campus maintenance requests, in one place</h1>
        <p class="lead">
          <?php if ($staff): ?>
            You are signed in as facilities staff: move requests through Open, In progress and Resolved.
          <?php else: ?>
            Report a problem, then follow it until it is fixed. You can edit or delete your own requests while they are still Open.
          <?php endif; ?>
        </p>

        <h2 class="visually-hidden">Request summary</h2>
        <ul class="stats" aria-label="Request counts. Select a count to filter the tracker.">
          <li><button type="button" class="stat" data-stat="all"><span class="stat-num" id="stat-total">–</span><span class="stat-label">Total</span></button></li>
          <li><button type="button" class="stat stat-open" data-stat="Open"><span class="stat-num" id="stat-open">–</span><span class="stat-label">Open</span></button></li>
          <li><button type="button" class="stat stat-progress" data-stat="In progress"><span class="stat-num" id="stat-progress">–</span><span class="stat-label">In progress</span></button></li>
          <li><button type="button" class="stat stat-resolved" data-stat="Resolved"><span class="stat-num" id="stat-resolved">–</span><span class="stat-label">Resolved</span></button></li>
          <li><button type="button" class="stat stat-overdue" data-stat="overdue"><span class="stat-num" id="stat-overdue">–</span><span class="stat-label">Overdue</span></button></li>
        </ul>

        <div class="breakdown">
          <h3>Unresolved requests by category</h3>
          <ul class="bars" id="category-bars"></ul>
        </div>
      </div>
    </section>

    <div class="container layout">
      <section class="panel form-panel" id="new-request" aria-labelledby="form-title">
        <h2 id="form-title">Report a problem</h2>
        <p class="hint">Reporting as <strong><?= h($user['name']) ?></strong>. Fields marked <span aria-hidden="true">*</span><span class="visually-hidden">with an asterisk</span> are required.</p>

        <form id="request-form" class="request-form">
          <div class="field-grid">
            <div class="field field-wide">
              <label for="title">Short title <span aria-hidden="true">*</span></label>
              <input id="title" name="title" type="text" required minlength="5" maxlength="60"
                     placeholder="e.g. Ceiling fan not working">
            </div>

            <div class="field">
              <label for="category">Category <span aria-hidden="true">*</span></label>
              <select id="category" name="category" required>
                <option value="">Choose a category</option>
              </select>
            </div>

            <div class="field">
              <label for="building">Building <span aria-hidden="true">*</span></label>
              <select id="building" name="building" required>
                <option value="">Choose a building</option>
              </select>
            </div>

            <div class="field">
              <label for="room">Room or area <span aria-hidden="true">*</span></label>
              <input id="room" name="room" type="text" required maxlength="20"
                     pattern="[A-Za-z0-9][A-Za-z0-9 \-]{0,19}" placeholder="e.g. B-204" aria-describedby="room-help">
              <small id="room-help" class="help">Letters, numbers, spaces and hyphens only.</small>
            </div>

            <div class="field">
              <label for="visit-date">Preferred visit date</label>
              <input id="visit-date" name="visit_date" type="date" aria-describedby="visit-help">
              <small id="visit-help" class="help">Optional. Today up to 30 days ahead.</small>
            </div>

            <div class="field field-wide">
              <label class="check">
                <input id="safety" name="safety" type="checkbox">
                This is a safety hazard (sparks, burning smell, flooding, gas)
              </label>
            </div>

            <fieldset class="field field-wide priority-group" id="priority-group">
              <legend>Priority <span aria-hidden="true">*</span></legend>
              <div class="radio-row">
                <label class="radio"><input type="radio" name="priority" value="Low" required> Low</label>
                <label class="radio"><input type="radio" name="priority" value="Medium"> Medium</label>
                <label class="radio"><input type="radio" name="priority" value="High"> High</label>
                <label class="radio"><input type="radio" name="priority" value="Urgent"> Urgent</label>
              </div>
              <p class="sla-preview" id="sla-preview" aria-live="polite">Pick a priority to see the target response date.</p>
            </fieldset>

            <div class="field field-wide">
              <label for="description">Describe the problem <span aria-hidden="true">*</span></label>
              <textarea id="description" name="description" rows="4" required
                        minlength="20" maxlength="400" aria-describedby="desc-count"></textarea>
              <small class="help" id="desc-count">0 / 400 characters (at least 20)</small>
            </div>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn btn-primary" id="submit-button">Submit request</button>
            <button type="reset" class="btn btn-ghost" id="reset-button">Clear form</button>
          </div>

          <div class="form-status" id="form-status" role="status" aria-live="polite"></div>
        </form>
      </section>

      <section class="panel tracker-panel" id="tracker" aria-labelledby="tracker-title">
        <div class="tracker-head">
          <h2 id="tracker-title">Request tracker</h2>
          <button type="button" class="btn btn-small btn-ghost" id="refresh-button">Refresh</button>
        </div>

        <form class="filters" id="filter-form" role="search" aria-label="Filter requests">
          <div class="field filter-search">
            <label for="search">Search</label>
            <input id="search" name="search" type="search" placeholder="ID, title, room, name…">
          </div>
          <div class="field">
            <label for="filter-status">Status</label>
            <select id="filter-status" name="status">
              <option value="all">All statuses</option>
              <option>Open</option>
              <option>In progress</option>
              <option>Resolved</option>
            </select>
          </div>
          <div class="field">
            <label for="filter-category">Category</label>
            <select id="filter-category" name="category">
              <option value="all">All categories</option>
            </select>
          </div>
          <div class="field">
            <label for="filter-priority">Priority</label>
            <select id="filter-priority" name="priority">
              <option value="all">All priorities</option>
              <option>Urgent</option>
              <option>High</option>
              <option>Medium</option>
              <option>Low</option>
            </select>
          </div>
          <div class="field">
            <label for="sort">Sort by</label>
            <select id="sort" name="sort">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="priority">Priority (urgent first)</option>
              <option value="due">Due date (soonest first)</option>
            </select>
          </div>
          <div class="field filter-end">
            <label class="check"><input id="overdue-only" name="overdueOnly" type="checkbox"> Overdue only</label>
            <label class="check"><input id="mine-only" name="mineOnly" type="checkbox"> Reported by me</label>
            <button type="reset" class="btn btn-small btn-ghost">Clear filters</button>
          </div>
        </form>

        <p class="result-count" id="result-count" aria-live="polite"></p>

        <!-- Loading, error and empty states (only one is shown at a time) -->
        <div class="loading-state" id="loading-state" role="status">
          <span class="spinner" aria-hidden="true"></span> Loading requests…
        </div>
        <div class="error-state" id="error-state" role="alert" hidden>
          <p id="error-message">Could not load requests.</p>
          <button type="button" class="btn btn-small btn-primary" id="retry-button">Try again</button>
        </div>
        <div class="empty-state" id="empty-state" hidden>
          <p><strong id="empty-title">No requests match these filters.</strong></p>
          <p id="empty-hint">Try a different search term, or clear the filters.</p>
          <button type="button" class="btn btn-small btn-primary" id="empty-clear">Clear filters</button>
        </div>

        <ul class="request-list" id="request-list" aria-busy="true"></ul>
      </section>
    </div>
  </main>

  <div class="toast" id="toast" role="status" aria-live="polite" hidden></div>

  <footer class="site-footer">
    <div class="container">
      <p>FixIt Campus, Assignment 2 (Idea #13: Campus Management Request Tracker). Built by Farhan Sajid, CMS ID 504286, NUST SEECS.</p>
      <p>PHP + SQLite back end; this page talks to it with fetch() and JSON.</p>
    </div>
  </footer>
</body>
</html>
