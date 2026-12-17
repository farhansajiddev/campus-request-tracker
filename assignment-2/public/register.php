<?php
/*
 * register.php: create a student account. Validated on the server; password is hashed.
 */
declare(strict_types=1);

require __DIR__ . '/../src/bootstrap.php';

if (current_user()) {
    redirect('index.php');
}

$errors = [];
$name = '';
$email = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $name = trim((string) ($_POST['name'] ?? ''));
    $email = strtolower(trim((string) ($_POST['email'] ?? '')));
    $password = (string) ($_POST['password'] ?? '');
    $confirm = (string) ($_POST['confirm'] ?? '');

    if (!csrf_valid($_POST['csrf_token'] ?? null)) {
        $errors['form'] = 'Your session expired. Please try again.';
    }
    if (!length_between($name, 3, 40)) {
        $errors['name'] = 'Name must be 3 to 40 characters.';
    }
    if (!email_is_campus($email)) {
        $errors['email'] = 'Use your university email (.edu or .edu.pk).';
    }
    if (strlen($password) < 8 || !preg_match('/[A-Za-z]/', $password) || !preg_match('/\d/', $password)) {
        $errors['password'] = 'Password needs at least 8 characters, with a letter and a number.';
    } elseif ($password !== $confirm) {
        $errors['confirm'] = 'Passwords do not match.';
    }

    if (!$errors) {
        $check = db()->prepare('SELECT 1 FROM users WHERE email = ?');
        $check->execute([$email]);
        if ($check->fetchColumn()) {
            $errors['email'] = 'An account with this email already exists.';
        }
    }

    if (!$errors) {
        $insert = db()->prepare(
            "INSERT INTO users (name, email, password_hash, role, created_at) VALUES (?, ?, ?, 'student', ?)"
        );
        $insert->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT), date('Y-m-d H:i:s')]);
        log_in(['id' => (int) db()->lastInsertId()]);
        redirect('index.php');
    }
}

/** Print the error for one field (encoded) and link it to the input. */
function field_error(array $errors, string $field): string
{
    return isset($errors[$field])
        ? '<small class="field-error" id="' . $field . '-error">' . h($errors[$field]) . '</small>'
        : '';
}
function invalid_attrs(array $errors, string $field): string
{
    return isset($errors[$field]) ? ' aria-invalid="true" aria-describedby="' . $field . '-error"' : '';
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Create account | FixIt Campus</title>
  <link rel="stylesheet" href="css/styles.css">
</head>
<body class="auth-page">
  <main class="auth-card" id="main">
    <p class="brand brand-dark"><span class="brand-mark" aria-hidden="true">FC</span> FixIt Campus</p>
    <h1>Create a student account</h1>

    <?php if (isset($errors['form'])): ?>
      <p class="form-status show error" role="alert"><?= h($errors['form']) ?></p>
    <?php elseif ($errors): ?>
      <p class="form-status show error" role="alert">Please fix the fields below.</p>
    <?php endif; ?>

    <form method="post" action="register.php" class="auth-form">
      <input type="hidden" name="csrf_token" value="<?= h(csrf_token()) ?>">
      <div class="field">
        <label for="name">Full name</label>
        <input id="name" name="name" type="text" required minlength="3" maxlength="40" autocomplete="name"
               value="<?= h($name) ?>"<?= invalid_attrs($errors, 'name') ?>>
        <?= field_error($errors, 'name') ?>
      </div>
      <div class="field">
        <label for="email">Campus email</label>
        <input id="email" name="email" type="email" required autocomplete="email"
               value="<?= h($email) ?>"<?= invalid_attrs($errors, 'email') ?>>
        <?= field_error($errors, 'email') ?>
      </div>
      <div class="field">
        <label for="password">Password</label>
        <input id="password" name="password" type="password" required minlength="8" autocomplete="new-password"<?= invalid_attrs($errors, 'password') ?>>
        <?= field_error($errors, 'password') ?>
      </div>
      <div class="field">
        <label for="confirm">Confirm password</label>
        <input id="confirm" name="confirm" type="password" required minlength="8" autocomplete="new-password"<?= invalid_attrs($errors, 'confirm') ?>>
        <?= field_error($errors, 'confirm') ?>
      </div>
      <button type="submit" class="btn btn-primary">Create account</button>
    </form>

    <p class="auth-switch">Already registered? <a href="login.php">Log in</a></p>
  </main>
</body>
</html>
