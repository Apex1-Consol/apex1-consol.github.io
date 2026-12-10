#!/usr/bin/env bash
# Fails closed. A PR that changes function code must set README live-version to live+1 (deploy-functions.yml deploys it on merge). Runs from main only; reads the PR through the GitHub API as data; never fetches or runs PR code.
# The token is only sent in the Authorization header; nothing here prints it or the API response.
set -uo pipefail
post() { gh api -X POST "repos/$REPO/statuses/$HEAD_SHA" -f state="$1" -f context=function-version-gate \
  -f description="${2:0:140}" -f target_url="$RUN_URL" >/dev/null; }
fail() { echo "FAIL: $1"; post failure "$1"; exit 1; }
post pending "Checking live edge function versions"
[ "$HEAD_REPO" = "$REPO" ] || fail "PRs from forks are not checked"
[ -n "${SUPABASE_ACCESS_TOKEN:-}" ] || fail "SUPABASE_ACCESS_TOKEN not available"
# PR diff via the GitHub API (three-dot compare = changes since the merge base). No PR code is fetched or run.
files=$(gh api "repos/$REPO/compare/$BASE_SHA...$HEAD_SHA" --jq '.files[].filename') || fail "could not read PR diff"
fns=$(printf '%s\n' "$files" | grep '^supabase/functions/' | cut -d/ -f3 | grep -v '^_' | sort -u)
[ -z "$fns" ] && { echo "No edge functions changed."; post success "No edge functions changed"; exit 0; }
bad=""
for fn in $fns; do
  gh api "repos/$REPO/contents/supabase/functions/$fn?ref=$HEAD_SHA" --silent 2>/dev/null || { echo "SKIP $fn (removed)"; continue; }
  rec=$(gh api -H "Accept: application/vnd.github.raw" "repos/$REPO/contents/supabase/functions/$fn/README.md?ref=$HEAD_SHA" 2>/dev/null \
    | grep -oP '<!--\s*live-version:\s*\K[0-9]+' | head -1)
  [ -n "$rec" ] || { echo "FAIL $fn: no live-version marker in README.md"; bad="$bad $fn"; continue; }
  code=$(curl -sS -o resp.json -w '%{http_code}' -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
    "https://api.supabase.com/v1/projects/$PROJECT_REF/functions/$fn" || echo 000)
  live=$(jq -r '.version // empty' resp.json 2>/dev/null); rm -f resp.json
  if [ "$code" != 200 ] || ! [[ "$live" =~ ^[0-9]+$ ]]; then echo "FAIL $fn: live version unreadable (HTTP $code)"; bad="$bad $fn"
  else
    # Code changed in this PR: it is deployed on merge, so the README must already say live+1.
    want=$live
    printf '%s\n' "$files" | grep "^supabase/functions/$fn/" | grep -qv '/README\.md$' && want=$((live + 1))
    if [ "$live" -gt "$rec" ]; then echo "FAIL $fn: live v$live newer than repo v$rec (deployed outside repo: reconcile)"; bad="$bad $fn"
    elif [ "$rec" -ne "$want" ]; then echo "FAIL $fn: README says v$rec, expected v$want (live v$live$([ "$want" -gt "$live" ] && echo ', +1 for the deploy on merge'))"; bad="$bad $fn"
    else echo "OK   $fn: README v$rec (live v$live)"; fi
  fi
done
[ -z "$bad" ] || fail "Version mismatch or unreadable:$bad"
post success "Live versions match the repo"
