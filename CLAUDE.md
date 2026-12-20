# möbius – Regeln für Claude Code in diesem Repo

Stand 20.12.2026. Branch `ki-mvp`: Umbau der Browser-PWA zum MVP mit Login, KI-Chat und PDF-Einlesen per KI.

## Was zählt, was nicht
- **Nur die Browser-PWA unter `docs/moebius/`** (GitHub Pages, läuft unter komplexitaet.online/moebius). Termine bleiben auf dem Gerät (IndexedDB in `db.js`).
- **Die Python-Version unter `moebius/`, `run.py`, `schema.sql`, `tests/` fassen wir nicht an.**
- Die Startseite `docs/index.html` + `docs/home.js` (Warteliste) bleibt, bis der Launch sie ablöst.

## Entscheidung vom 20.12.2026 (Henrik)
- **Unterbau bleibt:** `db.js` (IndexedDB), `engine.js` (Termine, freie Zeiten, .ics), `pdf-parser.js` + `vendor/pdf.*` (Vorlagen-PDF kostenlos), `billing.js` + `tiers.js` + `paddle-env.js` (Paddle, Stufen Standard und Pro), drei Sprachen EN/DE/IT (`L10N` in `app.js`, `tr()` in `engine.js`).
- **Oberfläche wird neu:** Design und Bedienung kommen aus Henriks Prototyp `~/Documents/möbius/prototyp/index.html` und dem Design-System `~/Documents/möbius/design-system/` (foundations.md, components.md). Festlegungen: `~/Documents/möbius/design/mockup-v2/DECISIONS.md`. Der Prototyp ist nur Deutsch: jeder neue Text braucht EN, DE und IT.
- Pro-Stufe: Wer mit gültigem Einladungscode kommt (Warteliste verspricht „Pro kostenlos, für immer“), bekommt Pro ohne Paddle-Kauf.

## Backend
- **Supabase** (Projekt in Frankfurt, eu-central-1): Auth per E-Mail-Code (`signInWithOtp` + `verifyOtp`, KEIN Magic Link), Edge Functions in Deno/TypeScript unter `supabase/functions/`, Datenbank-Migrationen unter `supabase/migrations/`.
- **KI:** Claude Haiku 5.5, Modell-ID `claude-haiku-5-5`, über das offizielle SDK `npm:@anthropic-ai/sdk`. `output_config: { effort: "low" }`, Werkzeuge mit `strict: true`, `tool_choice: { type: "auto" }`, Prompt-Caching auf Systemprompt und Werkzeugen. Die Funktion führt nichts aus; sie gibt Text und Werkzeug-Aufrufe an die App zurück, die App zeigt Karten und speichert erst nach Tippen.
- E-Mail-Versand für Login-Codes über Brevo (SMTP in Supabase eingetragen).
- Supabase-JS liegt lokal unter `docs/moebius/vendor/`, keine CDN. Supabase-URL und anon-Key stehen in `docs/moebius/config.js` (öffentlich, das ist in Ordnung).

## Niemals
- Schlüssel ins Repo (`ANTHROPIC_API_KEY`, Service-Role-Key, SMTP-Passwort). Sie gehören in `supabase secrets` bzw. ins Supabase-Dashboard. `.env*` ist ignoriert.
- Chat-Inhalte oder PDF-Dateien auf dem Server speichern oder loggen. Nur Zähler in `usage`.
- Einladungscode aus `user_metadata` vertrauen (vom Nutzer änderbar). Codes stehen in einer Tabelle, die Funktion prüft dagegen und schreibt das Ergebnis in `app_metadata`.

## Kostenbremsen (Beta)
| Bremse | Wert |
|---|---|
| Monatslimit Anthropic Console | 10 $ |
| Chats pro Nutzer und Tag | 30 |
| PDF-Importe pro Nutzer und Tag | 10 |
| `max_tokens` Chat / PDF | 1024 / 4096 |
| PDF: Seiten / Größe | 10 / 5 MB |
| Zugang | nur mit Einladungscode |
| Gleiche PDF | SHA-256-Hash in IndexedDB, Ergebnis wiederverwenden |

## Arbeitsweise
- Sprache im Code: englische Bezeichner (wie im Repo), Kommentare kurz. Antworten an Henrik auf Deutsch.
- Kein Docker auf dem Mac: Funktionen per `supabase functions deploy` hochladen und mit `curl` testen, nicht lokal starten.
- Versionierte JS-Dateien (`?v=Datum`) gegen den Cache des Service Workers.
- Tests kurz halten: ein Chrome-Durchlauf DE, großer Test nur bei Änderungen an allen Sprachen.
