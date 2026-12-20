#!/bin/sh
# Smoke test for the "chat" function. Needs: SUPABASE_URL, SUPABASE_ANON_KEY, USER_JWT (a logged-in user's access token).
# Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... USER_JWT=... sh supabase/tests/chat-smoke.sh "Morgen 18 Uhr Training"
set -eu
MSG="${1:-Morgen 18 Uhr Training}"
TODAY=$(date +%F); NOW=$(date +%H:%M); WD=$(date +%A)
curl -sS -X POST "$SUPABASE_URL/functions/v1/chat" \
  -H "Authorization: Bearer $USER_JWT" -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" -H "Origin: http://localhost:8080" \
  --data-binary @- <<JSON
{"messages":[{"role":"user","content":$(printf '%s' "$MSG" | python3 -c 'import json,sys;print(json.dumps(sys.stdin.read()))')}],
 "today":"$TODAY","now":"$NOW","weekday":"$WD","tz":"Europe/Berlin","lang":"de",
 "events":[{"id":"e1","title":"Mathe","date":"$TODAY","start":"08:00","end":"09:30","category":"pflicht"}]}
JSON
echo
