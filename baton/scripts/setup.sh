#!/usr/bin/env bash
# One-command local setup for Baton. Run from anywhere:  bash baton/scripts/setup.sh
# Needs: Node 20+, Docker Desktop (running). Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
fail() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

say "1/5 Checking tools"
command -v node >/dev/null || fail "Node isn't installed. Get the LTS version from https://nodejs.org, then run this again."
major=$(node -p 'process.versions.node.split(".")[0]')
[ "$major" -ge 20 ] || fail "Node $major found; Baton needs Node 20 or newer. Install the LTS from https://nodejs.org."
command -v docker >/dev/null || fail "Docker isn't installed. Install Docker Desktop from https://www.docker.com/products/docker-desktop/, open it, then run this again."
docker info >/dev/null 2>&1 || fail "Docker is installed but not running. Open Docker Desktop, wait for it to say it's running, then run this again."
echo "Node $(node -v), Docker OK"

say "2/5 Installing packages"
npm install --no-fund --no-audit

say "3/5 Starting the local database (first time downloads a few GB; takes a few minutes)"
npx --yes supabase start -x studio,imgproxy,edge-runtime,logflare,vector,supavisor,realtime,postgres-meta

say "4/5 Writing .env.local"
if [ -f .env.local ]; then
  echo ".env.local already exists, leaving it alone."
else
  npx --yes supabase status -o json 2>/dev/null | node -e '
    let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
      const j = JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1));
      const v = require("web-push").generateVAPIDKeys();
      const env = [
        "# Local development only. Written by scripts/setup.sh",
        `NEXT_PUBLIC_SUPABASE_URL=${j.API_URL}`,
        `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${j.PUBLISHABLE_KEY || j.ANON_KEY}`,
        `SUPABASE_SECRET_KEY=${j.SECRET_KEY || j.SERVICE_ROLE_KEY}`,
        "NEXT_PUBLIC_CLUB_SLUG=helensburgh",
        `NEXT_PUBLIC_VAPID_PUBLIC_KEY=${v.publicKey}`,
        `VAPID_PRIVATE_KEY=${v.privateKey}`,
        "VAPID_SUBJECT=mailto:you@example.com",
        "",
      ].join("\n");
      require("fs").writeFileSync(".env.local", env);
      console.log("Wrote .env.local");
    });'
fi

say "5/5 Ready"
cat <<'MSG'
Starting Baton now. When it says "Ready":
  App:            http://localhost:3000   (sign in as nat@example.com)
  Sign-in codes:  http://127.0.0.1:54324  (the 6-digit code arrives here)
Stop with Ctrl+C. Next time, just run:  npm run dev   (from the baton folder, with Docker open)
MSG
exec npm run dev
