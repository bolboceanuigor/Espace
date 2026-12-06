#!/usr/bin/env bash
# Fresh local D1 → local dev server → API tests → stop the server. Used by GitHub Actions before every deploy.
set -u
cd "$(dirname "$0")/.."
rm -rf .wrangler/state
npx wrangler d1 execute espace --local --file=schema.sql >/dev/null
grep -v '^--' migrations.sql | while read -r q; do [ -n "$q" ] && npx wrangler d1 execute espace --local --command "$q" >/dev/null 2>&1; done
[ -f .dev.vars ] || printf 'CRON_KEY=testcron\n' > .dev.vars
PORT=${PORT:-8788}
setsid npx wrangler pages dev public --port "$PORT" > /tmp/espace-test-dev.log 2>&1 &
SRV=$!
stop() { kill -- -"$SRV" 2>/dev/null; wait "$SRV" 2>/dev/null; }
trap stop EXIT
for i in $(seq 1 60); do curl -s -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 1; done
BASE="http://127.0.0.1:$PORT" node tests/api.test.mjs
RC=$?
[ $RC -ne 0 ] && tail -30 /tmp/espace-test-dev.log
exit $RC
