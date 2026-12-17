<?php
/*
 * api/requests.php: JSON endpoint for maintenance requests.
 *
 *   GET    api/requests.php            list all requests
 *   GET    api/requests.php?id=4       one request
 *   POST   api/requests.php            create   (JSON body)
 *   PATCH  api/requests.php?id=4       edit fields (owner, while Open) or {"status": "..."} (staff)
 *   DELETE api/requests.php?id=4       delete   (owner while Open, or staff)
 *
 * Every response is JSON: { ok: true, data: ... } or { ok: false, error, fields? }.
 * Every request needs a logged-in session; every change needs the X-CSRF-Token header.
 */
declare(strict_types=1);

require __DIR__ . '/../../src/bootstrap.php';

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

try {
    $user = current_user();
    if ($user === null) {
        json_error(401, 'Please log in first.');
    }

    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    // CSRF: any request that changes data must carry the session's token
    if ($method !== 'GET' && !csrf_valid($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        json_error(403, 'Your security token is missing or has expired. Reload the page and try again.');
    }

    $id = null;
    if (isset($_GET['id'])) {
        $id = filter_var($_GET['id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false) {
            json_error(400, 'The request id must be a positive whole number.');
        }
    }

    switch ($method) {
        case 'GET':
            if ($id !== null) {
                $row = find_request($id) ?? json_error(404, 'Request not found.');
                json_response(200, ['ok' => true, 'data' => request_to_json($row, $user)]);
            }
            $rows = array_map(fn(array $row) => request_to_json($row, $user), list_requests());
            json_response(200, ['ok' => true, 'data' => $rows]);

        case 'POST':
            if ($id !== null) {
                json_error(400, 'Do not send an id when creating a request.');
            }
            [$data, $errors] = validate_request_input(read_json_body());
            if ($errors) {
                json_error(422, 'Please fix the highlighted fields.', $errors);
            }
            $duplicate = find_duplicate($data['building'], $data['room'], $data['category']);
            if ($duplicate) {
                $code = request_code((int) $duplicate['id']);
                json_error(409, "$code already covers {$data['category']} in {$data['building']}, {$duplicate['room']} and is still "
                    . strtolower($duplicate['status']) . '. Please follow that request instead.', [], ['duplicate_id' => (int) $duplicate['id']]);
            }
            $newId = create_request($user, $data);
            json_response(201, ['ok' => true, 'data' => request_to_json(find_request($newId), $user)]);

        case 'PATCH':
            if ($id === null) {
                json_error(400, 'Say which request to update (?id=...).');
            }
            $row = find_request($id) ?? json_error(404, 'Request not found.');
            $body = read_json_body();

            // A body with only "status" is a workflow change (staff only)
            if (array_keys($body) === ['status']) {
                if (!can_change_status($user)) {
                    json_error(403, 'Only facilities staff can change the status of a request.');
                }
                $status = $body['status'];
                if (!is_string($status) || !in_array($status, config('statuses'), true)) {
                    json_error(422, 'Status must be Open, In progress or Resolved.', ['status' => 'Invalid status.']);
                }
                update_request_status($id, $status);
                json_response(200, ['ok' => true, 'data' => request_to_json(find_request($id), $user)]);
            }

            // Otherwise it is an edit of the request's details (owner, while Open)
            if (!can_edit_request($user, $row)) {
                $reason = owns_request($user, $row)
                    ? 'You can only edit a request while it is still Open.'
                    : 'You can only edit requests that you reported.';
                json_error(403, $reason);
            }
            [$data, $errors] = validate_request_input($body);
            if ($errors) {
                json_error(422, 'Please fix the highlighted fields.', $errors);
            }
            $duplicate = find_duplicate($data['building'], $data['room'], $data['category'], $id);
            if ($duplicate) {
                $code = request_code((int) $duplicate['id']);
                json_error(409, "$code already covers this room and category. Please follow that request instead.",
                    [], ['duplicate_id' => (int) $duplicate['id']]);
            }
            update_request($id, $data);
            json_response(200, ['ok' => true, 'data' => request_to_json(find_request($id), $user)]);

        case 'DELETE':
            if ($id === null) {
                json_error(400, 'Say which request to delete (?id=...).');
            }
            $row = find_request($id) ?? json_error(404, 'Request not found.');
            if (!can_delete_request($user, $row)) {
                json_error(403, 'You can only delete your own requests while they are Open.');
            }
            delete_request($id);
            json_response(200, ['ok' => true, 'data' => ['id' => $id]]);

        default:
            header('Allow: GET, POST, PATCH, DELETE');
            json_error(405, 'Method not allowed.');
    }
} catch (Throwable $e) {
    // Log the details for the developer; never show them to the user
    error_log('[api/requests] ' . $e->getMessage());
    json_error(500, 'Something went wrong on the server. Please try again.');
}
