SELECT email, left(password_hash, 22) AS hash_starts_with, must_change_password
FROM users
ORDER BY email;