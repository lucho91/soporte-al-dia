#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"
root_dir="$PWD"
state_dir="${SOPORTE_STATE_DIR:-$root_dir/.local}"
web_port="${WEB_PORT:-8080}"
api_port="${API_PORT:-5300}"
pg_bin="${PG_BIN:-$(command -v pg_config >/dev/null && pg_config --bindir || true)}"

if [[ ! -x "$pg_bin/initdb" || ! -x "$pg_bin/pg_ctl" ]] ||
   [[ $("$pg_bin/initdb" --version) != *" 17."* ]]; then
  printf '%s\n' 'Configura PG_BIN con la carpeta bin de PostgreSQL 17.' >&2
  exit 1
fi

(cd backend && npm ci --no-audit --no-fund && npm run build)
(cd frontend && npm ci --no-audit --no-fund && npm run build)

umask 077
mkdir -p -- "$state_dir"
state_dir="$(cd -- "$state_dir" && pwd)"
data_dir="$state_dir/postgres"
socket_dir="$(mktemp -d /tmp/soporte-al-dia.XXXXXX)"
db_started=false
api_pid=''
web_pid=''

cleanup() {
  if [[ -n "$web_pid" ]]; then kill "$web_pid" 2>/dev/null || true; fi
  if [[ -n "$api_pid" ]]; then kill "$api_pid" 2>/dev/null || true; fi
  if $db_started; then "$pg_bin/pg_ctl" -D "$data_dir" -m fast -w stop; fi
  rmdir -- "$socket_dir"
}

trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

if [[ ! -f "$data_dir/PG_VERSION" ]]; then
  "$pg_bin/initdb" -D "$data_dir" -U soporte -A trust --no-locale -E UTF8
fi

# El directorio privado del socket es el único punto de conexión a esta base.
"$pg_bin/pg_ctl" -D "$data_dir" -l "$state_dir/postgres.log" \
  -o "-h '' -k '$socket_dir' -c unix_socket_permissions=0700" -w start
db_started=true

socket_param="$(node -p 'encodeURIComponent(process.argv[1])' "$socket_dir")"
(
  cd backend
  export DATABASE_URL="postgresql://soporte@localhost/postgres?host=$socket_param"
  export HOST=127.0.0.1 PORT="$api_port"
  exec node dist/main.js
) &
api_pid=$!

(
  cd frontend
  export API_PROXY_TARGET="http://127.0.0.1:$api_port"
  exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port "$web_port" --strictPort
) &
web_pid=$!

ready_url="http://127.0.0.1:$web_port"
for attempt in {1..20}; do
  kill -0 "$api_pid" "$web_pid"
  if curl -fsS "$ready_url/api/health" >/dev/null 2>&1; then
    printf 'Soporte al Día está disponible en %s\n' "$ready_url"
    while kill -0 "$api_pid" "$web_pid" 2>/dev/null; do sleep 1; done
    break
  fi
  sleep 1
done

printf '%s\n' 'Uno de los servicios se detuvo o no llegó a estar listo.' >&2
exit 1
