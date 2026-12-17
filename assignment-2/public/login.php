<?php
/*
 * login.php: sign-in form. A normal form POST protected by a CSRF token.
 */
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

if (current_user()) {
    redirect('index.php');
}

$error = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $email = trim((string) ($_POST['email'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    if (!csrf_valid($_POST['csrf_token'] ?? null)) {
        $error = 'Your session expired. Please try again.';
    } elseif (($wait = login_wait_seconds()) > 0) {
        $error = "Too many failed attempts. Please wait $wait seconds.";
    } elseif ($email === '' || $password === '') {
        $error = 'Enter your email and password.';
    } elseif ($user = attempt_login($email, $password)) {
        log_in($user);
        redirect('index.php');
    } else {
        $error = 'Email or password is incorrect.';
    }
}

$notice = isset($_GET['expired']) ? 'Your session ended. Please log in again.' : '';
$notice = isset($_GET['logged_out']) ? 'You have logged out.' : $notice;
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Log in | FixIt Campus</title>
  <link rel="stylesheet" href="css/styles.css">
</head>
<body class="auth-page">
  <main class="auth-card" id="main">
    <p class="brand brand-dark"><span class="brand-mark" aria-hidden="true">FC</span> FixIt Campus</p>
    <h1>Log in</h1>

    <?php if ($notice): ?>
      <p class="form-status show success" role="status"><?= h($notice) ?></p>
    <?php endif; ?>
    <?php if ($error): ?>
      <p class="form-status show error" role="alert"><?= h($error) ?></p>
    <?php endif; ?>

    <form method="post" action="login.php" class="auth-form">
      <input type="hidden" name="csrf_token" value="<?= h(csrf_token()) ?>">
      <div class="field">
        <label for="email">Campus email</label>
        <input id="email" name="email" type="email" required autocomplete="email" value="<?= h($email) ?>">
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required autocomplete="current-password">
      </div>
      <button type="submit" class="btn btn-primary">Log in</button>
    </form>

    <p class="auth-switch">New here? <a href="register.php">Create a student account</a></p>

    <details class="demo-accounts">
      <summary>Demo accounts (seeded test data)</summary>
      <p>Password for all: <code>Campus@123</code></p>
      <ul>
        <li><code>farhan.sajid@campus.edu.pk</code> (student)</li>
        <li><code>ayesha.khan@campus.edu.pk</code> (student)</li>
        <li><code>facilities@campus.edu.pk</code> (staff)</li>
      </ul>
    </details>
  </main>
</body>
</html>
