"""End-to-end verification of the GitHub Pages bundle (`docs/` root + `docs/moebius/` subpage)."""

from __future__ import annotations

import os
import shutil
import subprocess

import pytest

from moebius import config

DOCS_DIR = os.path.join(config.ROOT_DIR, "docs")
SUBPAGE_DIR = os.path.join(DOCS_DIR, "moebius")


def test_github_pages_root_and_moebius_subpage_completeness():
    assert os.path.isfile(os.path.join(DOCS_DIR, "CNAME"))
    assert os.path.isfile(os.path.join(DOCS_DIR, ".nojekyll"))
    assert os.path.isfile(os.path.join(DOCS_DIR, "index.html"))
    assert os.path.isfile(os.path.join(DOCS_DIR, "home.js"))
    assert os.path.isfile(os.path.join(DOCS_DIR, "logo.svg"))
    assert os.path.isfile(os.path.join(DOCS_DIR, "apple-touch-icon.png"))

    with open(os.path.join(DOCS_DIR, "CNAME"), "r", encoding="utf-8") as f:
        assert f.read().strip() == "komplexitaet.online"

    with open(os.path.join(DOCS_DIR, "index.html"), "r", encoding="utf-8") as f:
        root_html = f.read()
        # Waitlist landing page: the PWA is not linked directly any more
        assert "./moebius/" not in root_html
        assert 'id="wlForm"' in root_html
        assert "#warteliste" in root_html
        assert "./home.js" in root_html
        assert 'data-website-id="da000558-03a2-4d14-8da5-45f7fdf9e470"' in root_html

    with open(os.path.join(DOCS_DIR, "home.js"), "r", encoding="utf-8") as f:
        home_js = f.read()
        assert "Auf die Warteliste" in home_js
        assert "Join the waitlist" in home_js
        assert "In lista d’attesa" in home_js
        assert "contact@rehform.pro" in home_js

    for lang in ("de", "en", "it"):
        assert os.path.isfile(os.path.join(DOCS_DIR, "video", f"demo_{lang}.mp4"))
        assert os.path.isfile(os.path.join(DOCS_DIR, "video", f"poster_{lang}.jpg"))

    with open(os.path.join(SUBPAGE_DIR, "index.html"), "r", encoding="utf-8") as f:
        pwa_html = f.read()
        assert 'data-website-id="da000558-03a2-4d14-8da5-45f7fdf9e470"' in pwa_html
        assert "api-gateway.umami.dev" in pwa_html
        assert "./billing.js" in pwa_html
        assert "https://cdn.paddle.com" in pwa_html
        assert "https://buy.paddle.com" in pwa_html

    required_subpage = [
        "index.html",
        "style.css",
        "paddle-env.js",
        "tiers.js",
        "db.js",
        "engine.js",
        "pdf-parser.js",
        "billing.js",
        "app.js",
        "pricing/index.html",
        "pricing/pricing.js",
        "welcome/index.html",
        "welcome/welcome.js",
        "sw.js",
        "manifest.webmanifest",
        "icon-180.png",
        "icon-192.png",
        "icon-512.png",
        "icon-maskable-512.png",
        "vendor/pdf.min.mjs",
        "vendor/pdf.worker.mjs",
        "templates/weekly_plan_template_en.pdf",
        "templates/weekly_plan_template_it.pdf",
        "templates/weekly_plan_template_de.pdf",
    ]
    for rel in required_subpage:
        full = os.path.join(SUBPAGE_DIR, rel)
        assert os.path.isfile(full), f"Missing /moebius/ subpage asset: {rel}"

    # Verify zero server-side API keys (`pdl_`) and zero frontend price math in pricing.js
    for rel in ("paddle-env.js", "tiers.js", "billing.js", "pricing/pricing.js", "welcome/welcome.js"):
        with open(os.path.join(SUBPAGE_DIR, rel), "r", encoding="utf-8") as f:
            txt = f.read()
            assert "pdl_sdbx_" not in txt and "pdl_live_" not in txt
    with open(os.path.join(SUBPAGE_DIR, "pricing", "pricing.js"), "r", encoding="utf-8") as f:
        pricing_src = f.read()
        assert "Intl.NumberFormat" not in pricing_src
        assert "formattedTotals" in pricing_src

    # Verify public legal pages (/terms, /privacy, /refund) and 1-click contact@rehform.pro footer links
    for slug, expected_terms in (
        ("terms", ("REHFORM", "Paddle", "mailto:contact@rehform.pro")),
        ("privacy", ("REHFORM", "IndexedDB", "Paddle", "mailto:contact@rehform.pro")),
        ("refund", ("REHFORM", "14", "7-day", "mailto:contact@rehform.pro")),
    ):
        legal_path = os.path.join(DOCS_DIR, slug, "index.html")
        assert os.path.isfile(legal_path), f"Missing legal page: docs/{slug}/index.html"
        with open(legal_path, "r", encoding="utf-8") as f:
            legal_html = f.read()
        for needle in expected_terms:
            assert needle.lower() in legal_html.lower(), f"Missing {needle!r} in docs/{slug}/index.html"

    footer_pages = [
        os.path.join(DOCS_DIR, "index.html"),
        os.path.join(SUBPAGE_DIR, "index.html"),
        os.path.join(SUBPAGE_DIR, "pricing", "index.html"),
        os.path.join(SUBPAGE_DIR, "welcome", "index.html"),
        os.path.join(SUBPAGE_DIR, "account", "index.html"),
    ]
    for page_path in footer_pages:
        with open(page_path, "r", encoding="utf-8") as f:
            html = f.read()
        assert "REHFORM" in html, f"Missing REHFORM in {page_path}"
        assert "mailto:contact@rehform.pro" in html, f"Missing support mailto in {page_path}"
        assert "terms/" in html, f"Missing /terms link in {page_path}"
        assert "privacy/" in html, f"Missing /privacy link in {page_path}"
        assert "refund/" in html, f"Missing /refund link in {page_path}"


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js not installed")
def test_client_side_js_pdf_parser_and_trilingual_engine():
    js_test = r"""
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { createRequire } from 'node:module';
import * as pdfjsLib from './docs/moebius/vendor/pdf.min.mjs';

const require = createRequire(import.meta.url);
const DB = require('./docs/moebius/db.js');
const E = require('./docs/moebius/engine.js');
const PDF = require('./docs/moebius/pdf-parser.js');
const { TIERS } = require('./docs/moebius/tiers.js');
globalThis.MOEBIUS_TIERS = TIERS;
const BILL = require('./docs/moebius/billing.js');

// Verify fail-loudly when __MOEBIUS_PADDLE_ENV__ is missing
assert.throws(() => BILL.getEnvConfig(), /missing/);
globalThis.__MOEBIUS_PADDLE_ENV__ = { environment: 'sandbox', clientToken: 'test_6f5fe2b208786ebca39536996f9', countryCode: 'OTHERS' };
assert.strictEqual(BILL.getEnvConfig().countryCode, null);
assert.strictEqual(TIERS.length, 2);
assert.strictEqual(BILL.resolvePriceId('month', 'Pro'), TIERS[1].priceId.month);
assert.strictEqual(BILL.resolvePriceId('year', 'Pro'), TIERS[1].priceId.year);

// Verify Paddle Retain pwCustomer accepts ONLY `ctm_...` IDs (rejects internal IDs or emails)
globalThis.__MOEBIUS_PADDLE_ENV__ = {
  environment: 'production',
  clientToken: 'live_6f5fe2b208786ebca39536996f9',
  paddleCustomerId: 'athlete@komplexitaet.online'
};
assert.strictEqual(BILL.getEnvConfig().paddleCustomerId, null);

globalThis.__MOEBIUS_PADDLE_ENV__ = {
  environment: 'production',
  clientToken: 'live_6f5fe2b208786ebca39536996f9',
  paddleCustomerId: 'ctm_01m9r3e7rpsgrf1yts1v0j7ytz'
};
assert.strictEqual(BILL.getEnvConfig().paddleCustomerId, 'ctm_01m9r3e7rpsgrf1yts1v0j7ytz');

// 1. Parse EN, IT, and DE template PDFs 100% in JavaScript
for (const lang of ['en', 'it', 'de']) {
  const buf = fs.readFileSync(path.join('docs', 'moebius', 'templates', `weekly_plan_template_${lang}.pdf`));
  const parsed = await PDF.parsePlanPdf(new Uint8Array(buf), pdfjsLib, E);
  assert.strictEqual(parsed.monday, '2026-12-07', lang);
  assert.strictEqual(parsed.iso_week, 50, lang);
  assert.strictEqual(parsed.season, '2026/27', lang);
  assert.deepStrictEqual(parsed.warnings, [], `Warnings in ${lang}: ${JSON.stringify(parsed.warnings)}`);
  assert.ok(parsed.events.length >= 18, `Too few events in ${lang}`);

  const thu = parsed.events.filter(e => e.date === '2026-12-10');
  assert.strictEqual(thu[0].meet, '09:45', `${lang} meet time`);
  assert.ok(thu.some(e => e.category === 'club' && e.half_day === 'afternoon'), `${lang} afternoon club`);

  const sat = parsed.events.filter(e => e.date === '2026-12-12');
  assert.ok(sat.some(e => e.category === 'match' && e.meet === '13:45'), `${lang} match`);
  assert.ok(sat.some(e => e.category === 'u23'), `${lang} u23`);
}

// 2. Test Trilingual Chat Engine (EN, DE, IT) + Recurrence + Backup + iCal
await DB.init();
const rEn = E.interpretChat('Tomorrow 10 to 11 recovery run', [], '2026-12-07', 540, { ...DB.DEFAULT_SETTINGS, language: 'en' });
assert.strictEqual(rEn.action.type, 'event');
assert.strictEqual(rEn.action.event.date, '2026-12-08');

const rDe = E.interpretChat('Jeden Dienstag 19:00 Yoga', [], '2026-12-07', 540, { ...DB.DEFAULT_SETTINGS, language: 'de' });
assert.strictEqual(rDe.action.type, 'series');
assert.strictEqual(rDe.action.events.length, 4);

const rIt = E.interpretChat('Domani dalle 15 alle 16:30 fisioterapia', [], '2026-12-07', 540, { ...DB.DEFAULT_SETTINGS, language: 'it' });
assert.strictEqual(rIt.action.type, 'event');
assert.strictEqual(rIt.action.event.start, '15:00');
assert.strictEqual(rIt.action.event.end, '16:30');

const created = await DB.createEvent({ ...rIt.action.event, category: 'personal', source: 'personal' });
const ics = E.exportIcs(DB.listEvents(), 'möbius');
assert.ok(ics.includes('BEGIN:VCALENDAR') && ics.includes('Fisioterapia'));
assert.ok(!ics.includes('BEGIN:VALARM'));

// 3. Test Standard vs Pro Entitlements, Custom PDF Profile, Batch VALARM .ics & Backup Persistence
assert.strictEqual(DB.isPro(), false);
assert.strictEqual(BILL.hasFeature('standard', 'multi_week_load_chart'), false);
assert.strictEqual(BILL.hasFeature('pro', 'multi_week_load_chart'), true);
assert.strictEqual(BILL.validateTransactionId('txn_01h8xyz1234567890abcdef'), true);
assert.strictEqual(BILL.validateTransactionId('invalid_code'), false);

const sampleProfEvents = [
  { title: 'Cryo Chamber', category: 'club', hidden: false },
  { title: 'U17 Optional', category: 'training', hidden: false }
];
E.applyPdfProfile(sampleProfEvents, {
  rules: [{ keyword: 'cryo', category: 'medical' }],
  auto_mute: ['u17']
});
assert.strictEqual(sampleProfEvents[0].category, 'individual');
assert.strictEqual(sampleProfEvents[1].hidden, true);

await DB.activatePro({ source: 'paddle', transaction_id: 'txn_01h8xyz1234567890abcdef' });
assert.strictEqual(DB.isPro(), true);

const proIcs = E.exportIcs(DB.listEvents(), 'möbius Pro', { categoryFilter: 'personal', alarmMinutes: 15 });
assert.ok(proIcs.includes('BEGIN:VALARM') && proIcs.includes('TRIGGER:-PT15M'));

const snap = DB.exportBackup();
await DB.resetAll();
assert.strictEqual(DB.listEvents().length, 0);
assert.strictEqual(DB.isPro(), false);
await DB.importBackup(snap);
assert.strictEqual(DB.listEvents().length, 1);
assert.strictEqual(DB.listEvents()[0].id, created.id);
assert.strictEqual(DB.isPro(), true);
assert.strictEqual(DB.getEntitlement().transaction_id, 'txn_01h8xyz1234567890abcdef');
console.log('ALL_JS_CHECKS_PASSED');
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", js_test],
        cwd=config.ROOT_DIR,
        capture_output=True,
        text=True,
        timeout=30,
    )
    assert proc.returncode == 0, f"Node test failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
    assert "ALL_JS_CHECKS_PASSED" in proc.stdout
