<?php
/*
 * seed.php: (re)create the database and fill it with demo data.
 *
 *   php database/seed.php
 *
 * WARNING: deletes the existing database file and starts fresh.
 * The 8 sample requests are the same records as Assignment 1.
 * Dates are relative to today, so the demo always has some overdue requests.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit('Run this script from the command line: php database/seed.php');
}

require __DIR__ . '/../src/bootstrap.php';

$path = config('db_path');
if (is_file($path)) {
    unlink($path);
}
if (!is_dir(dirname($path))) {
    mkdir(dirname($path), 0775, true);
}
touch($path);

$pdo = db();
$pdo->exec(file_get_contents(__DIR__ . '/schema.sql'));

/* ---------- Demo users (test accounts only, not real people's logins) ---------- */
$demoPassword = 'Campus@123';
$users = [
    'farhan'     => ['Farhan Sajid',      'farhan.sajid@campus.edu.pk',  'student'],
    'ayesha'     => ['Ayesha Khan',       'ayesha.khan@campus.edu.pk',   'student'],
    'hamza'      => ['Hamza Ali',         'hamza.ali@campus.edu.pk',     'student'],
    'sana'       => ['Sana Javed',        'sana.javed@campus.edu.pk',    'student'],
    'facilities' => ['Facilities Office', 'facilities@campus.edu.pk',    'staff'],
];

$insertUser = $pdo->prepare(
    'INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?)'
);
$userIds = [];
foreach ($users as $key => [$name, $email, $role]) {
    $insertUser->execute([$name, $email, password_hash($demoPassword, PASSWORD_DEFAULT), $role, date('Y-m-d H:i:s')]);
    $userIds[$key] = (int) $pdo->lastInsertId();
}

/* ---------- Sample requests (same 8 records as Assignment 1) ---------- */
$requests = [
    ['ayesha', 'Projector not turning on', 'Electrical', 'Academic Block A', 'A-104', 'High', 'Open', 0, 5,
        'The ceiling projector shows no power light. Tried the remote and the wall switch. Lecture at 9am tomorrow.'],
    ['hamza', 'Wi-Fi drops every few minutes', 'Internet / Wi-Fi', 'Boys Hostel 1', 'Room 212', 'Medium', 'In progress', 0, 3,
        'Connection to the hostel network disconnects roughly every five minutes on the second floor, all devices.'],
    ['sana', 'Water leaking under washroom sink', 'Plumbing', 'Girls Hostel 1', 'Washroom 2F', 'High', 'Resolved', 0, 9,
        'Pipe joint under the middle sink drips constantly and the floor stays wet. Someone may slip.'],
    ['farhan', 'Sparking socket near study desks', 'Electrical', 'Library', 'L2 Reading Hall', 'Urgent', 'Open', 1, 2,
        'Wall socket by desk 14 sparked when a charger was plugged in. There is a burn mark. We taped a note on it.'],
    ['sana', 'AC blowing warm air', 'HVAC (AC / heating)', 'Academic Block B', 'B-301', 'Medium', 'Open', 0, 1,
        'The split AC runs but only blows room-temperature air. The room gets very stuffy during afternoon labs.'],
    ['farhan', 'Broken chair in computer lab', 'Furniture', 'Academic Block A', 'Lab 3', 'Low', 'Open', 0, 10,
        'One of the rolling chairs at station 22 has a cracked base and tilts to one side. Moved it to the corner.'],
    ['ayesha', 'Overflowing bins near entrance', 'Cleaning', 'Cafeteria', 'Main Hall', 'Medium', 'Resolved', 0, 4,
        'Both bins at the main entrance were full by lunch and rubbish was spreading onto the floor.'],
    ['farhan', 'Gate card reader not working', 'Security', 'Sports Complex', 'Main Gate', 'High', 'In progress', 0, 4,
        'The card reader at the main gate shows a red light for every card. The guard is opening the gate by hand.'],
];

$insertRequest = $pdo->prepare(
    'INSERT INTO requests
        (user_id, title, category, building, room, priority, status, safety, description, visit_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)'
);
foreach ($requests as [$owner, $title, $category, $building, $room, $priority, $status, $safety, $daysAgo, $description]) {
    $insertRequest->execute([
        $userIds[$owner], $title, $category, $building, $room, $priority, $status, $safety, $description,
        add_days(today(), -$daysAgo), date('Y-m-d H:i:s'),
    ]);
}

echo 'Database created at ' . realpath($path) . PHP_EOL;
echo count($users) . ' demo users and ' . count($requests) . ' requests added.' . PHP_EOL;
echo "Demo password for every account: $demoPassword" . PHP_EOL;
