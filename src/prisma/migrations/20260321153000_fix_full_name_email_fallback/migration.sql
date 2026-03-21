-- Cleanup legacy sync bug where full_name was populated with email.
-- Keep real names intact; only nullify exact email matches.
UPDATE "users"
SET "full_name" = NULL
WHERE "full_name" IS NOT NULL
  AND "email" IS NOT NULL
  AND lower(trim("full_name")) = lower(trim("email"));
