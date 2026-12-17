<?php
/*
 * auth.php: sessions, login/logout, CSRF tokens and the current user.
 */
declare(strict_types=1);

function start_secure_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    session_name('fixit_session');
    session_set_cookie_params([
        'lifetime' => 0,               // until the browser closes
        'path' => '/',
        'httponly' => true,            // JavaScript cannot read the cookie
        'samesite' => 'Lax',           // not sent on cross-site POSTs
        'secure' => !empty($_SERVER['HTTPS']),
    ]);
    session_start();
}

/* ---------- CSRF ---------- */

function csrf_token(): string
{
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function csrf_valid(mixed $token): bool
{
    return is_string($token)
        && isset($_SESSION['csrf_token'])
        && hash_equals($_SESSION['csrf_token'], $token); // constant-time comparison
}

/* ---------- Users ---------- */

function current_user(): ?array
{
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    $stmt = db()->prepare('SELECT id, name, email, role FROM users WHERE id = ?');
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    return $user ?: null;
}

function is_staff(array $user): bool
{
    return $user['role'] === 'staff';
}

/** Page guard: send visitors who are not logged in to the login page. */
function require_login_page(): array
{
    $user = current_user();
    if ($user === null) {
        redirect('login.php');
    }
    return $user;
}

function log_in(array $user): void
{
    session_regenerate_id(true);          // stop session fixation
    $_SESSION['user_id'] = (int) $user['id'];
    unset($_SESSION['csrf_token']);       // new token for the new session
    unset($_SESSION['login_failures'], $_SESSION['login_locked_until']);
}

function log_out(): void
{
    $_SESSION = [];
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 3600, $params['path'], $params['domain'], $params['secure'], $params['httponly']);
    session_destroy();
}

/** Seconds left before another login attempt is allowed (0 = allowed now). */
function login_wait_seconds(): int
{
    $until = $_SESSION['login_locked_until'] ?? 0;
    return max(0, $until - time());
}

/** Check email + password. Counts failures in the session to slow down guessing. */
function attempt_login(string $email, string $password): ?array
{
    $stmt = db()->prepare('SELECT id, name, email, role, password_hash FROM users WHERE email = ?');
    $stmt->execute([strtolower(trim($email))]);
    $user = $stmt->fetch();

    if ($user && password_verify($password, $user['password_hash'])) {
        return $user;
    }

    $_SESSION['login_failures'] = ($_SESSION['login_failures'] ?? 0) + 1;
    if ($_SESSION['login_failures'] >= config('max_login_attempts')) {
        $_SESSION['login_locked_until'] = time() + config('login_lockout_seconds');
        $_SESSION['login_failures'] = 0;
    }
    return null;
}

function email_is_campus(string $email): bool
{
    return filter_var($email, FILTER_VALIDATE_EMAIL) !== false
        && preg_match('/@([a-z0-9-]+\.)*edu(\.[a-z]{2})?$/i', $email) === 1;
}
