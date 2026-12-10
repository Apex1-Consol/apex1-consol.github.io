#!/usr/bin/env bash
# Deploys the edge functions changed by the last commit on main, then checks the new live version
# equals the README live-version marker (the PR set it to live+1; the version gate checked that).
# The token is only passed to the Supabase CLI and the Authorization header; nothing prints it.
set -uo pipefail
NO_VERIFY_JWT=" ai-generate ava "   # these check the user's JWT themselves
live_version() { curl -sS -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  "https://api.supabase.com/v1/projects/$PROJECT_REF/functions/$1" | jq -r '.version // empty'; }
fns=$(git diff --name-only HEAD~1 HEAD -- supabase/functions | grep -v '/README\.md$' | cut -d/ -f3 | grep -v '^_' | sort -u)
[ -z "$fns" ] && { echo "No function code changed."; exit 0; }
[ -n "${SUPABASE_ACCESS_TOKEN:-}" ] || { echo "FAIL: SUPABASE_ACCESS_TOKEN not available"; exit 1; }
bad=""
for fn in $fns; do
  [ -f "supabase/functions/$fn/index.ts" ] || { echo "SKIP $fn (removed)"; continue; }
  rec=$(grep -oP '<!--\s*live-version:\s*\K[0-9]+' "supabase/functions/$fn/README.md" 2>/dev/null | head -1)
  before=$(live_version "$fn")
  flag=""; [[ "$NO_VERIFY_JWT" == *" $fn "* ]] && flag="--no-verify-jwt"
  echo "Deploying $fn (live v${before:-?}, README v${rec:-?}) $flag"
  npx -y supabase@2 functions deploy "$fn" --project-ref "$PROJECT_REF" --use-api $flag || { echo "FAIL $fn: deploy failed"; bad="$bad $fn"; continue; }
  after=$(live_version "$fn")
  if [ -z "$rec" ]; then echo "WARN $fn: now v$after; add <!-- live-version: $after --> to its README.md"
  elif [ "$after" != "$rec" ]; then echo "FAIL $fn: live is now v$after but README says v$rec (update README.md)"; bad="$bad $fn"
  else echo "OK   $fn: v$after"; fi
done
[ -z "$bad" ] || { echo "Problems:$bad"; exit 1; }
