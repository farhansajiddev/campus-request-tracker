<?php
/*
 * requests.php: everything about maintenance requests.
 *   - server-side validation
 *   - permission rules (who may edit, delete or change status)
 *   - database queries (all prepared statements)
 *   - turning a database row into the JSON the browser receives
 */
declare(strict_types=1);

/* ---------- Validation ---------- */

/** Read a field as trimmed text. Returns null if it was sent as something other than text. */
function text_field(array $input, string $key): ?string
{
    $value = $input[$key] ?? '';
    if (is_int($value) || is_float($value)) {
        $value = (string) $value;
    }
    return is_string($value) ? trim($value) : null;
}

function length_between(string $value, int $min, int $max): bool
{
    $length = mb_strlen($value);
    return $length >= $min && $length <= $max;
}

/**
 * Validate the fields of a new or edited request.
 * Returns [$clean, $errors]; $errors maps field name => message.
 */
function validate_request_input(array $input): array
{
    $errors = [];
    $clean = [];

    $title = text_field($input, 'title');
    if ($title === null || !length_between($title, 5, 60)) {
        $errors['title'] = 'Title must be 5 to 60 characters.';
    }
    $clean['title'] = $title;

    $category = text_field($input, 'category');
    if (!in_array($category, config('categories'), true)) {
        $errors['category'] = 'Choose a category from the list.';
    }
    $clean['category'] = $category;

    $building = text_field($input, 'building');
    if (!in_array($building, config('buildings'), true)) {
        $errors['building'] = 'Choose a building from the list.';
    }
    $clean['building'] = $building;

    $room = text_field($input, 'room');
    if ($room === null || !preg_match('/^[A-Za-z0-9][A-Za-z0-9 \-]{0,19}$/', $room)) {
        $errors['room'] = 'Room must be 1 to 20 letters, numbers, spaces or hyphens.';
    }
    $clean['room'] = $room;

    $description = text_field($input, 'description');
    if ($description === null || !length_between($description, 20, 400)) {
        $errors['description'] = 'Description must be 20 to 400 characters.';
    }
    $clean['description'] = $description;

    // Rule: a safety hazard is always Urgent, whatever priority was sent
    $safety = filter_var($input['safety'] ?? false, FILTER_VALIDATE_BOOL, FILTER_NULL_ON_FAILURE);
    if ($safety === null) {
        $errors['safety'] = 'Safety must be true or false.';
    }
    $clean['safety'] = (bool) $safety;

    $priority = text_field($input, 'priority');
    if ($clean['safety']) {
        $priority = 'Urgent';
    } elseif (!in_array($priority, config('priorities'), true)) {
        $errors['priority'] = 'Choose Low, Medium, High or Urgent.';
    }
    $clean['priority'] = $priority;

    $visitDate = text_field($input, 'visit_date');
    if ($visitDate === null) {
        $errors['visit_date'] = 'Visit date must be a date.';
    } elseif ($visitDate === '') {
        $visitDate = null;
    } else {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $visitDate);
        $latest = add_days(today(), config('max_visit_days_ahead'));
        if (!$date || $date->format('Y-m-d') !== $visitDate) {
            $errors['visit_date'] = 'Visit date must be a real date (YYYY-MM-DD).';
        } elseif ($visitDate < today() || $visitDate > $latest) {
            $errors['visit_date'] = 'Visit date must be between today and ' . $latest . '.';
        }
    }
    $clean['visit_date'] = $visitDate;

    return [$clean, $errors];
}

/* ---------- Permissions ---------- */

function owns_request(array $user, array $row): bool
{
    return (int) $row['user_id'] === (int) $user['id'];
}

/** Owners may edit their own request, but only while it is still Open. */
function can_edit_request(array $user, array $row): bool
{
    return owns_request($user, $row) && $row['status'] === 'Open';
}

/** Owners may delete while Open; staff may delete anything. */
function can_delete_request(array $user, array $row): bool
{
    return is_staff($user) || can_edit_request($user, $row);
}

/** Only facilities staff move requests through the workflow. */
function can_change_status(array $user): bool
{
    return is_staff($user);
}

/* ---------- Queries ---------- */

const REQUEST_SELECT = '
    SELECT r.*, u.name AS reporter_name
    FROM requests r
    JOIN users u ON u.id = r.user_id';

function list_requests(): array
{
    return db()->query(REQUEST_SELECT . ' ORDER BY r.created_at DESC, r.id DESC')->fetchAll();
}

function find_request(int $id): ?array
{
    $stmt = db()->prepare(REQUEST_SELECT . ' WHERE r.id = ?');
    $stmt->execute([$id]);
    return $stmt->fetch() ?: null;
}

/** Rule: only one unresolved request per building + room + category. */
function find_duplicate(string $building, string $room, string $category, ?int $ignoreId = null): ?array
{
    $stmt = db()->prepare(
        "SELECT id, room, status FROM requests
         WHERE status <> 'Resolved'
           AND building = :building
           AND category = :category
           AND LOWER(room) = LOWER(:room)
           AND id <> :ignore
         LIMIT 1"
    );
    $stmt->execute([
        ':building' => $building,
        ':category' => $category,
        ':room' => $room,
        ':ignore' => $ignoreId ?? 0,
    ]);
    return $stmt->fetch() ?: null;
}

function create_request(array $user, array $data): int
{
    $stmt = db()->prepare(
        'INSERT INTO requests
            (user_id, title, category, building, room, priority, status, safety, description, visit_date, created_at, updated_at)
         VALUES
            (:user_id, :title, :category, :building, :room, :priority, \'Open\', :safety, :description, :visit_date, :created_at, :updated_at)'
    );
    $now = date('Y-m-d H:i:s');
    $stmt->execute([
        ':user_id' => $user['id'],
        ':title' => $data['title'],
        ':category' => $data['category'],
        ':building' => $data['building'],
        ':room' => $data['room'],
        ':priority' => $data['priority'],
        ':safety' => $data['safety'] ? 1 : 0,
        ':description' => $data['description'],
        ':visit_date' => $data['visit_date'],
        ':created_at' => today(),
        ':updated_at' => $now,
    ]);
    return (int) db()->lastInsertId();
}

function update_request(int $id, array $data): void
{
    $stmt = db()->prepare(
        'UPDATE requests
         SET title = :title, category = :category, building = :building, room = :room,
             priority = :priority, safety = :safety, description = :description,
             visit_date = :visit_date, updated_at = :updated_at
         WHERE id = :id'
    );
    $stmt->execute([
        ':title' => $data['title'],
        ':category' => $data['category'],
        ':building' => $data['building'],
        ':room' => $data['room'],
        ':priority' => $data['priority'],
        ':safety' => $data['safety'] ? 1 : 0,
        ':description' => $data['description'],
        ':visit_date' => $data['visit_date'],
        ':updated_at' => date('Y-m-d H:i:s'),
        ':id' => $id,
    ]);
}

function update_request_status(int $id, string $status): void
{
    $stmt = db()->prepare('UPDATE requests SET status = :status, updated_at = :updated_at WHERE id = :id');
    $stmt->execute([':status' => $status, ':updated_at' => date('Y-m-d H:i:s'), ':id' => $id]);
}

function delete_request(int $id): void
{
    $stmt = db()->prepare('DELETE FROM requests WHERE id = ?');
    $stmt->execute([$id]);
}

/* ---------- Output ---------- */

function request_code(int $id): string
{
    return 'REQ-' . (1000 + $id);
}

/** Turn a database row into the JSON object sent to the browser (for this user). */
function request_to_json(array $row, array $user): array
{
    $due = add_days($row['created_at'], config('sla_days')[$row['priority']]);
    $resolved = $row['status'] === 'Resolved';

    return [
        'id' => (int) $row['id'],
        'code' => request_code((int) $row['id']),
        'title' => $row['title'],
        'category' => $row['category'],
        'building' => $row['building'],
        'room' => $row['room'],
        'priority' => $row['priority'],
        'status' => $row['status'],
        'safety' => (bool) $row['safety'],
        'description' => $row['description'],
        'visit_date' => $row['visit_date'],
        'reporter_name' => $row['reporter_name'],
        'created_at' => $row['created_at'],
        'due_date' => $due,
        'days_left' => $resolved ? null : days_between(today(), $due),
        'is_overdue' => !$resolved && today() > $due,
        'is_mine' => owns_request($user, $row),
        'can_edit' => can_edit_request($user, $row),
        'can_delete' => can_delete_request($user, $row),
        'can_change_status' => can_change_status($user),
    ];
}
