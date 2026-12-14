#!/bin/sh
set -eu

export SERVER_NAME=":${PORT:-80}"

if [ "${APP_PROCESS:-web}" = "reverb" ]; then
	exec php artisan reverb:start --host=0.0.0.0 --port="${PORT:-8080}"
fi

echo "Starting Laravel migrations for the current Railway release."
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link --force
php artisan optimize

if [ "$#" -eq 0 ]; then
	set -- frankenphp run --config /etc/caddy/Caddyfile
fi

exec "$@"
