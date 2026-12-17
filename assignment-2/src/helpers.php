<?php
/*
 * helpers.php: small shared functions (output encoding, JSON responses, dates).
 */
declare(strict_types=1);

/** Encode text for safe output inside HTML. Use for every user-controlled value. */
function h(?string $value): string
{
    return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE | ENT_HTML5, 'UTF-8');
}

/** json_encode flags that also make the JSON safe to embed in an HTML page. */
const JSON_SAFE_FLAGS = JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
    | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR;

/** Send a JSON response with an HTTP status code and stop. */
function json_response(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_SAFE_FLAGS);
    exit;
}

/** Send a JSON error in the shape { ok: false, error, fields? }. */
function json_error(int $status, string $message, array $fields = [], array $extra = []): never
{
    $payload = ['ok' => false, 'error' => $message] + $extra;
    if ($fields) {
        $payload['fields'] = $fields;
    }
    json_response($status, $payload);
}

/** Read and decode a JSON request body. Stops with 400 if it is not a JSON object. */
function read_json_body(): array
{
    $contentType = $_SERVER['CONTENT_TYPE'] ?? '';
    if (!str_starts_with(strtolower($contentType), 'application/json')) {
        json_error(415, 'Send the data as JSON (Content-Type: application/json).');
    }
    $raw = file_get_contents('php://input');
    try {
        $data = json_decode($raw === false ? '' : $raw, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        json_error(400, 'The request body is not valid JSON.');
    }
    if (!is_array($data) || array_is_list($data) && $data !== []) {
        json_error(400, 'The request body must be a JSON object.');
    }
    return $data;
}

function today(): string
{
    return date('Y-m-d');
}

function add_days(string $isoDate, int $days): string
{
    return (new DateTimeImmutable($isoDate))->modify("$days days")->format('Y-m-d');
}

function days_between(string $from, string $to): int
{
    $diff = (new DateTimeImmutable($from))->diff(new DateTimeImmutable($to));
    return $diff->invert ? -$diff->days : $diff->days;
}

/** Redirect to a page relative to the current one, then stop. */
function redirect(string $location): never
{
    header('Location: ' . $location);
    exit;
}
