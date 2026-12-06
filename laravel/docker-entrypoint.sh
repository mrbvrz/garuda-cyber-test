#!/bin/sh
set -e

# APP_KEY comes from the environment in production. When it is absent (local
# runs), generate an ephemeral key without writing into the read-only app dir.
if [ -z "${APP_KEY:-}" ]; then
    APP_KEY="base64:$(head -c 32 /dev/urandom | base64 | tr -d '\n')"
    export APP_KEY
    echo "WARNING: APP_KEY is not set. Generated an ephemeral key; tokens and sessions will be invalidated on every restart." >&2
fi

mkdir -p \
    storage/framework/sessions \
    storage/framework/views \
    storage/framework/cache/data \
    storage/logs \
    bootstrap/cache

php artisan migrate --force --no-interaction

if [ "${RUN_SEEDER:-true}" = "true" ]; then
    php artisan db:seed --force --no-interaction
fi

php artisan storage:link --force --no-interaction

php artisan config:cache
php artisan route:cache
php artisan view:cache

export LARAVEL_OCTANE=1
export APP_BASE_PATH=/app
export APP_PUBLIC_PATH=/app/public
export MAX_REQUESTS=10000

php artisan schedule:work --no-interaction >/dev/null 2>&1 &

exec frankenphp run --config /etc/frankenphp/Caddyfile
