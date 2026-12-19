#!/bin/sh
set -e

# Without AUTH_SECRET in .env, make one on first start and keep it, so people
# stay logged in across restarts.
if [ -z "$AUTH_SECRET" ]; then
  secret_file=/data/secrets/auth_secret
  if [ ! -s "$secret_file" ]; then
    (umask 077 && node -e "process.stdout.write(require('crypto').randomBytes(32).toString('base64'))" >"$secret_file")
  fi
  AUTH_SECRET="$(cat "$secret_file")"
  export AUTH_SECRET
fi

npx prisma migrate deploy
exec npx next start -p 3007
