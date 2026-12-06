#!/bin/sh
# Start the API with the repository .env loaded explicitly.
#
# Why this exists: dotenv does not override variables that are already present
# in the environment, even when they are empty strings. A stray
# `CLOUDINARY_CLOUD_NAME=""` in the shell therefore silently disables avatar
# uploads while the .env file looks correct. Unsetting the known optional
# integrations first makes the .env file authoritative.
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

unset CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET
unset SMTP_HOST SMTP_PORT SMTP_USER SMTP_PASSWORD
unset RAZORPAY_KEY_ID RAZORPAY_KEY_SECRET RAZORPAY_WEBHOOK_SECRET
unset TRUST_PROXY_HOPS ENABLE_API_DOCS
# Origins and the sender are the same hazard: a stale value in the shell wins over
# .env, and WEB_ORIGIN also decides where every emailed link points. A leftover
# preview URL here sends members to the wrong deployment while .env looks right.
unset WEB_ORIGIN ADMIN_ORIGIN API_BASE_URL EMAIL_FROM SMTP_FROM
unset DISABLE_EMAIL_DELIVERY

# shellcheck disable=SC1091
set -a
. "$ROOT/.env"
set +a

cd "$ROOT/apps/api"
exec node dist/server.js
