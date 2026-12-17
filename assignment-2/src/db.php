<?php
/*
 * db.php: one shared PDO connection to the SQLite database.
 */
declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }

    $path = config('db_path');
    if (!is_file($path)) {
        // SQLite would silently create an empty file, so check first
        throw new RuntimeException('Database not found. Run: php database/seed.php');
    }

    $pdo = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,     // throw exceptions on SQL errors
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,             // real prepared statements
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON');
    return $pdo;
}
