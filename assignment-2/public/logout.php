<?php
/*
 * logout.php: POST only, with a CSRF token, so another site cannot log you out.
 */
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !csrf_valid($_POST['csrf_token'] ?? null)) {
    redirect('index.php');
}

log_out();
redirect('login.php?logged_out=1');
