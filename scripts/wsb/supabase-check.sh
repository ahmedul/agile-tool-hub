#!/usr/bin/env bash
# Run the World Skill Battle Supabase adapter and SQL against real Postgres
# and PostgREST in throwaway Docker containers. Nothing touches a real project.
#   bash scripts/wsb/supabase-check.sh          run the adapter tests
#   bash scripts/wsb/supabase-check.sh --serve  keep it running for a local
#     online build; prints the env vars to use, Ctrl-C removes everything
set -euo pipefail
cd "$(dirname "$0")/../.."

id="wsb-check-$$"
secret="local-only-jwt-secret-for-wsb-checks-0123456789"
cleanup() {
  [[ -n "${proxy:-}" ]] && kill "$proxy" 2>/dev/null || true
  docker rm -f "$id-db" "$id-rest" >/dev/null 2>&1 || true
  docker network rm "$id" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker network create "$id" >/dev/null
docker run -d --rm --name "$id-db" --network "$id" \
  -e POSTGRES_PASSWORD=pw postgres:16-alpine >/dev/null
until docker exec "$id-db" pg_isready -U postgres -q; do sleep 1; done
sleep 1
sql() { docker exec -i "$id-db" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
# Roles as Supabase defines them, then the migrations in order.
sql -c "create role anon nologin; create role authenticated nologin;
        create role service_role nologin bypassrls;
        create role authenticator login password 'pw' noinherit;
        grant anon, authenticated, service_role to authenticator;"
for f in supabase/migrations/*world_skill_battle*.sql; do sql < "$f"; done

docker run -d --rm --name "$id-rest" --network "$id" -p 127.0.0.1::3000 \
  -e PGRST_DB_URI="postgres://authenticator:pw@$id-db:5432/postgres" \
  -e PGRST_DB_SCHEMAS=public -e PGRST_DB_ANON_ROLE=anon \
  -e PGRST_JWT_SECRET="$secret" postgrest/postgrest:v12.2.3 >/dev/null
rest="http://$(docker port "$id-rest" 3000/tcp | head -1)"
until curl -s -o /dev/null "$rest/"; do sleep 1; done

# supabase-js calls <url>/rest/v1/...; PostgREST serves at /. Bridge the two.
port=$(node -e 's=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')
REST="$rest" node -e '
  const http = require("http"), target = new URL(process.env.REST);
  http.createServer((req, res) => {
    const up = http.request({ host: target.hostname, port: target.port,
      path: req.url.replace(/^\/rest\/v1/, ""), method: req.method,
      headers: { ...req.headers, host: target.host } },
      (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
    up.on("error", () => { res.writeHead(502); res.end(); });
    req.pipe(up);
  }).listen(Number(process.argv[1]), "127.0.0.1");
' "$port" &
proxy=$!
sleep 1

key=$(SECRET="$secret" node -e '
  const c = require("crypto"), b = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const body = b({ alg: "HS256", typ: "JWT" }) + "." + b({ role: "service_role" });
  console.log(body + "." + c.createHmac("sha256", process.env.SECRET).update(body).digest("base64url"));
')
# Requests without a key run as anon. Prove anon cannot read results.
anon=$(curl -s -o /dev/null -w "%{http_code}" "$rest/wsb_results")
echo "anon read of wsb_results: HTTP $anon (expect 401)"
[[ "$anon" == "401" ]]

if [[ "${1:-}" == "--serve" ]]; then
  echo
  echo "Local throwaway backend is up. Build and start the app with:"
  echo "  NEXT_PUBLIC_WSB_ONLINE=1 NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:$port \\"
  echo "  SUPABASE_SERVICE_ROLE_KEY=$key \\"
  echo "  WSB_MIN_PLAYERS=1 npm run build && npm run start"
  echo "Ctrl-C stops and deletes the containers."
  wait "$proxy"
  exit 0
fi
WSB_TEST_SUPABASE_URL="http://127.0.0.1:$port" WSB_TEST_SERVICE_KEY="$key" \
  npx vitest run tests/wsbSupabase.test.ts
