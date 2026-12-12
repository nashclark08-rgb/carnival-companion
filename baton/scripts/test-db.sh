#!/usr/bin/env bash
# Applies the migrations to a throwaway local Postgres (with a stand-in for
# Supabase's auth schema) and runs the access-rule tests in supabase/tests.
# Needs Postgres 15+ binaries. Run as root (uses the postgres system user) or
# as a normal user who can run initdb.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
WORK="$(mktemp -d)"
PORT="${PGPORT_TEST:-54329}"
RUN=()
if [ "$(id -u)" = 0 ]; then RUN=(runuser -u postgres --); chown postgres "$WORK"; fi
cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT

"${RUN[@]}" "$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" start >/dev/null

PSQL=("$PGBIN/psql" -h "$WORK" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${RUN[@]}" "${PSQL[@]}" -f "$ROOT/supabase/tests/auth_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migrate: $(basename "$f")"
  "${RUN[@]}" "${PSQL[@]}" -f "$f"
done
for f in "$ROOT"/supabase/tests/test_*.sql; do
  echo "test:    $(basename "$f")"
  "${RUN[@]}" "${PSQL[@]}" -f "$f"
done
echo "all database tests passed"
