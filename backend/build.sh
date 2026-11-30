#!/usr/bin/env bash
set -o errexit

pip install --upgrade pip
pip install -r requirements.txt

python manage.py collectstatic --no-input

# Neon recommends the direct (non-pooled) string for migrations.
if [ -n "$DIRECT_URL" ]; then
  DATABASE_URL="$DIRECT_URL" python manage.py migrate --no-input
else
  python manage.py migrate --no-input
fi