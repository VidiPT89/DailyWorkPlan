#!/bin/sh
# Runs the API tests against a production build and a throwaway database.
set -e
cd "$(dirname "$0")/.."
sh scripts/db.sh start
DB=dwp_test_$$
PG="-h 127.0.0.1 -p 54329 -U dailyworkplan"
createdb $PG $DB
export DATABASE_URL="postgres://dailyworkplan@127.0.0.1:54329/$DB" CRON_SECRET=test-secret NEXT_DIST_DIR=.next-test SMTP_HOST=127.0.0.1 SMTP_PORT=3498 SMTP_FROM=no-reply@example.com
trap 'set +e; kill $SERVER 2>/dev/null; wait $SERVER 2>/dev/null; dropdb --force $PG $DB' EXIT
node scripts/migrate.mjs >/dev/null
[ -n "$SKIP_BUILD" ] || npx next build >/dev/null
node_modules/.bin/next start -H 127.0.0.1 -p 3499 >.data/test-server.log 2>&1 &
SERVER=$!
for i in $(seq 60); do curl -sf http://127.0.0.1:3499/login >/dev/null && break; sleep 0.25; done
node --test tests/api.test.ts
