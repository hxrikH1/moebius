#!/bin/sh
# Pegel-Probe für die Sprachanzeige: chrome-headless-shell mit Fake-Mikro, Auswertung über das DevTools-Protokoll (echte Zeit, damit rAF und Audio laufen).
# Voraussetzung: python3 -m http.server 8080 im Repo-Ordner, Deno, Playwright-Chromium unter ~/Library/Caches/ms-playwright.
# Erwartung: {"ok":true,"stream":true,"live":true,"maxH":30,...}  (maxH 30 = Balken sind beim Piepton des Fake-Mikros voll ausgeschlagen)
set -eu
CH=$(ls -d "$HOME"/Library/Caches/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-mac-arm64/chrome-headless-shell | tail -1)
TMP=$(mktemp -d); PORT=9333
"$CH" --headless --disable-gpu --no-first-run --user-data-dir="$TMP/prof" --remote-debugging-port=$PORT --use-fake-device-for-media-stream --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required about:blank >/dev/null 2>&1 &
CPID=$!; sleep 1.5
deno run --quiet --allow-net=127.0.0.1 --allow-write="$TMP" "$(dirname "$0")/pegel-probe.ts" "http://127.0.0.1:8080/supabase/tests/ui-screens.html?scene=chat&sprach=1&pegel=1" "$TMP/pegel.png" 3800 || true
kill $CPID 2>/dev/null || true; echo "Screenshot: $TMP/pegel.png"
