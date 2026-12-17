<?php
/*
 * api_test.php: automated tests for the JSON endpoint, run against a live server.
 *
 *   1. Start the server:  php -S localhost:8000 -t public
 *   2. In a second terminal:  php tests/api_test.php
 *      (or: php tests/api_test.php http://localhost/campus-request-tracker/assignment-2/public  for XAMPP)
 *
 * WARNING: the script re-seeds the database first, so all data returns to the demo state.
 * Needs PHP's curl extension (enabled by default in XAMPP).
 */
declare(strict_types=1);

$base = rtrim($argv[1] ?? 'http://localhost:8000', '/');

if (!function_exists('curl_init')) {
    exit("The curl extension is not enabled. Enable extension=curl in php.ini.\n");
}

echo "Re-seeding the database...\n";
passthru(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../database/seed.php') . ' > ' . (PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null'));

/* ---------- Tiny HTTP client that keeps a session cookie ---------- */

final class Client
{
    private string $cookieFile;
    public string $csrf = '';

    public function __construct(private string $base)
    {
        $this->cookieFile = tempnam(sys_get_temp_dir(), 'fixit');
    }

    /** Returns [status, body, headers]. */
    public function send(string $method, string $path, ?string $body = null, array $headers = []): array
    {
        $ch = curl_init($this->base . $path);
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HEADER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_COOKIEJAR => $this->cookieFile,
            CURLOPT_COOKIEFILE => $this->cookieFile,
            CURLOPT_HTTPHEADER => $headers,
        ]);
        if ($body !== null) {
            curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
        }
        $raw = curl_exec($ch);
        if ($raw === false) {
            exit("Could not reach {$this->base}. Is the server running?\n");
        }
        $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        $headerSize = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
        return [$status, substr($raw, $headerSize), substr($raw, 0, $headerSize)];
    }

    /** Call the JSON API. Sends the CSRF token unless $withCsrf is false. */
    public function api(string $method, string $query = '', mixed $data = null, bool $withCsrf = true, ?string $rawBody = null): array
    {
        $headers = ['Accept: application/json'];
        if ($withCsrf && $this->csrf) {
            $headers[] = 'X-CSRF-Token: ' . $this->csrf;
        }
        $body = $rawBody;
        if ($data !== null) {
            $body = json_encode($data);
        }
        if ($body !== null) {
            $headers[] = 'Content-Type: application/json';
        }
        [$status, $text] = $this->send($method, '/api/requests.php' . $query, $body, $headers);
        return [$status, json_decode($text, true), $text];
    }

    public function login(string $email, string $password): int
    {
        [, $page] = $this->send('GET', '/login.php');
        preg_match('/name="csrf_token" value="([a-f0-9]+)"/', $page, $m);
        [$status] = $this->send('POST', '/login.php', http_build_query([
            'csrf_token' => $m[1] ?? '', 'email' => $email, 'password' => $password,
        ]));
        // After login the token changes: read the new one from the app page
        [, $app] = $this->send('GET', '/index.php');
        if (preg_match('/<script type="application\/json" id="app-config">(.*?)<\/script>/s', $app, $c)) {
            $this->csrf = json_decode($c[1], true)['csrfToken'] ?? '';
        }
        return $status;
    }
}

/* ---------- Test runner ---------- */

$results = [];
function check(string $name, bool $passed, string $detail = ''): void
{
    global $results;
    $results[] = [$name, $passed];
    printf("%s  %s%s\n", $passed ? 'PASS' : 'FAIL', $name, $passed || $detail === '' ? '' : "\n      -> $detail");
}

$validRequest = [
    'title' => 'Ceiling fan making loud noise',
    'category' => 'Electrical',
    'building' => 'Academic Block B',
    'room' => 'B-210',
    'priority' => 'Low',
    'safety' => true,                 // rule: should be stored as Urgent
    'description' => 'The fan in the middle row rattles loudly and wobbles at full speed.',
    'visit_date' => '',
];

$guest = new Client($base);
$farhan = new Client($base);
$staff = new Client($base);

echo "\nRunning tests against $base\n\n";

// 1. Not logged in
[$s] = $guest->api('GET');
check('1. Guest cannot read the API (401)', $s === 401, "got $s");

// 2. Wrong password
$guest->login('farhan.sajid@campus.edu.pk', 'wrong-password');
[$s] = $guest->api('GET');
check('2. Wrong password does not log in', $s === 401, "got $s");

// 3. Correct login
$farhan->login('farhan.sajid@campus.edu.pk', 'Campus@123');
[$s, $json] = $farhan->api('GET');
check('3. Student logs in and lists 8 seeded requests', $s === 200 && count($json['data'] ?? []) === 8, "got $s");

// 4. Missing CSRF token
[$s] = $farhan->api('POST', '', $validRequest, withCsrf: false);
check('4. POST without CSRF token is rejected (403)', $s === 403, "got $s");

// 5. Missing and invalid input
[$s, $json] = $farhan->api('POST', '', ['title' => 'Hi', 'category' => 'Nope', 'room' => '<b>', 'description' => 'short']);
$fields = array_keys($json['fields'] ?? []);
$expected = ['title', 'category', 'building', 'room', 'description', 'priority'];
check('5. Invalid/missing input returns 422 with field errors',
    $s === 422 && !array_diff($expected, $fields), "got $s, fields: " . implode(',', $fields));

// 6. Body that is not JSON
[$s] = $farhan->api('POST', '', null, rawBody: '{not json');
check('6. Malformed JSON body returns 400', $s === 400, "got $s");

// 7. Valid create (+ safety rule)
[$s, $json] = $farhan->api('POST', '', $validRequest);
$newId = $json['data']['id'] ?? 0;
check('7. Valid request is created (201), safety forces Urgent',
    $s === 201 && ($json['data']['priority'] ?? '') === 'Urgent' && ($json['data']['status'] ?? '') === 'Open',
    "got $s " . json_encode($json));

// 8. Duplicate rule
[$s] = $farhan->api('POST', '', ['room' => 'b-210'] + $validRequest);
check('8. Duplicate room + category is blocked (409)', $s === 409, "got $s");

// 9. Successful update by the owner
[$s, $json] = $farhan->api('PATCH', "?id=$newId", ['title' => 'Ceiling fan wobbling badly', 'safety' => false, 'priority' => 'Medium'] + $validRequest);
[, $check] = $farhan->api('GET', "?id=$newId");
check('9. Owner updates own Open request (200, saved)',
    $s === 200 && ($check['data']['title'] ?? '') === 'Ceiling fan wobbling badly' && ($check['data']['priority'] ?? '') === 'Medium',
    "got $s");

// 10. Server rejects a visit date in the past even if the browser is bypassed
[$s, $json] = $farhan->api('PATCH', "?id=$newId", ['visit_date' => '2020-01-01'] + $validRequest);
check('10. Past visit date rejected by server (422)', $s === 422 && isset($json['fields']['visit_date']), "got $s");

// 11. Editing someone else's request (REQ-1001 belongs to Ayesha)
[$s] = $farhan->api('PATCH', '?id=1', $validRequest);
check("11. Student cannot edit another student's request (403)", $s === 403, "got $s");

// 12. Student tries to change status
[$s] = $farhan->api('PATCH', "?id=$newId", ['status' => 'Resolved']);
check('12. Student cannot change status (403)', $s === 403, "got $s");

// 13. Deleting someone else's request
[$s] = $farhan->api('DELETE', '?id=1');
check("13. Student cannot delete another student's request (403)", $s === 403, "got $s");

// 14. Not found / bad id
[$s1] = $farhan->api('GET', '?id=9999');
[$s2] = $farhan->api('GET', '?id=abc');
check('14. Unknown id gives 404, non-numeric id gives 400', $s1 === 404 && $s2 === 400, "got $s1 and $s2");

// 15. Output encoding: HTML in a title is escaped in the JSON
[$s, $json, $raw] = $farhan->api('POST', '', ['title' => '<script>alert(1)</script> door', 'room' => 'X-1'] + $validRequest);
check('15. HTML in user input is escaped in the JSON (no raw <script>)',
    $s === 201 && !str_contains($raw, '<script>') && str_contains($raw, '\u003Cscript'), "got $s");

// 16. Staff changes status
$staff->login('facilities@campus.edu.pk', 'Campus@123');
[$s, $json] = $staff->api('PATCH', "?id=$newId", ['status' => 'In progress']);
check('16. Staff moves a request to In progress (200)', $s === 200 && ($json['data']['status'] ?? '') === 'In progress', "got $s");

// 17. Invalid status value
[$s] = $staff->api('PATCH', "?id=$newId", ['status' => 'Done']);
check('17. Unknown status value rejected (422)', $s === 422, "got $s");

// 18. Owner can no longer edit once work has started
[$s] = $farhan->api('PATCH', "?id=$newId", $validRequest);
check('18. Owner cannot edit after status leaves Open (403)', $s === 403, "got $s");

// 19. Owner deletes own Open request
[$s1] = $farhan->api('DELETE', '?id=6');   // REQ-1006 belongs to Farhan and is Open
[$s2] = $farhan->api('GET', '?id=6');
check('19. Owner deletes own Open request; it is gone (200 then 404)', $s1 === 200 && $s2 === 404, "got $s1 then $s2");

// 20. Unsupported method
[$s] = $farhan->api('PUT', '?id=4', $validRequest);
check('20. Unsupported HTTP method gives 405', $s === 405, "got $s");

$passed = count(array_filter($results, fn($r) => $r[1]));
printf("\n%d of %d tests passed.\n", $passed, count($results));

echo "Re-seeding the database so the demo starts clean...\n";
passthru(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(__DIR__ . '/../database/seed.php') . ' > ' . (PHP_OS_FAMILY === 'Windows' ? 'NUL' : '/dev/null'));

exit($passed === count($results) ? 0 : 1);
