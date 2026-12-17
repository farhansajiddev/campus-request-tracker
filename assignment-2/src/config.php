<?php
/*
 * config.php: settings and the fixed lists used by both the server and the browser.
 * Keeping them here means the server validates against the same lists the form shows.
 */
declare(strict_types=1);

return [
    // SQLite database file (created by database/seed.php, never committed to Git)
    'db_path' => __DIR__ . '/../data/app.sqlite',

    'timezone' => 'Asia/Karachi',

    'categories' => [
        'Electrical',
        'Plumbing',
        'Internet / Wi-Fi',
        'HVAC (AC / heating)',
        'Furniture',
        'Cleaning',
        'Security',
    ],

    'buildings' => [
        'Academic Block A',
        'Academic Block B',
        'Library',
        'Boys Hostel 1',
        'Girls Hostel 1',
        'Cafeteria',
        'Sports Complex',
    ],

    'priorities' => ['Low', 'Medium', 'High', 'Urgent'],

    'statuses' => ['Open', 'In progress', 'Resolved'],

    // Target response time in days for each priority (the assigned rule)
    'sla_days' => ['Urgent' => 1, 'High' => 3, 'Medium' => 7, 'Low' => 14],

    'max_visit_days_ahead' => 30,

    // Login throttling: after this many failed attempts, wait this many seconds
    'max_login_attempts' => 5,
    'login_lockout_seconds' => 60,
];
