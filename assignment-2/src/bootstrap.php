<?php
/*
 * bootstrap.php: loaded first by every page and endpoint.
 * Loads settings and helpers, sets the timezone and starts the session.
 */
declare(strict_types=1);

function config(string $key): mixed
{
    static $settings = null;
    $settings ??= require __DIR__ . '/config.php';
    if (!array_key_exists($key, $settings)) {
        throw new InvalidArgumentException("Unknown config key: $key");
    }
    return $settings[$key];
}

date_default_timezone_set(config('timezone'));

require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';
require_once __DIR__ . '/requests.php';

if (PHP_SAPI !== 'cli') {
    start_secure_session();
}
