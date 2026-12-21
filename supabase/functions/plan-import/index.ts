// möbius Edge Function "plan-import": turns a plan (timetable, shift plan, training plan) into
// calendar entries. Stage 2: the app sends extracted text. Stage 3: the app sends page images.
// Uses Claude Haiku 5.5 with structured outputs; repeats are returned as weekly rules, not as
// single dates. Stores nothing. Limits: 10 pages/images, ~5 MB payload, 10 imports per user and day.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { adminClient, assertUnderLimit, bumpUsage, LIMITS, requireInvite, requireUser } from "../_shared/auth.ts";
import { corsHeaders, HttpError, json, MSG, pickLang } from "../_shared/http.ts";

const MODEL = "claude-haiku-5-5";
const MAX_PAGES = 10;
const MAX_TEXT_CHARS = 60_000; // ~15k tokens
const MAX_IMAGE_B64 = 1_400_000; // ~1 MB per image after client-side downscale
const MAX_TOTAL_BYTES = 5 * 1024 * 1024;
// Thinking counts too: a normal timetable (29 entries) needs 5k-7.5k. Above ~21k the SDK requires streaming.
const MAX_OUTPUT_TOKENS = 16_000;

type ImageIn = { media_type: "image/jpeg" | "image/png" | "image/webp"; data: string };
type Body = {
  lang?: string;
  today: string; // JJJJ-MM-TT, anchors relative dates
  text?: string;
  images?: ImageIn[];
  file_name?: string;
};

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

const SYSTEM = `Du liest Pläne (Stundenpläne, Schichtpläne, Trainingspläne, Vorlesungspläne) und wandelst sie in Kalendereinträge um. Du bekommst den Text oder Seitenbilder eines Plans sowie das heutige Datum.

Regeln:
- Jeder Eintrag hat titel (kurz), kategorie (pflicht: Schule, Uni, Arbeit, Schicht, Prüfung, Arzt · sport: Training, Spiel, Lauf, Gym, Physio · privat: alles andere), start und ende als HH:MM (24 Stunden), notizen (Raum, Lehrkraft, Ort, Gruppe, sonst leer) und unsicher (true, wenn Zeit, Tag oder Titel nicht eindeutig lesbar sind).
- Wiederholt sich etwas jede Woche (typisch für Stundenpläne), gib EINEN Eintrag mit wiederholung "woechentlich" und wochentag 0 (Montag) bis 6 (Sonntag) zurück, datum null. Fasse gleiche Fächer am gleichen Tag und gleicher Zeit zu einem Eintrag zusammen. Liste niemals 40 Einzeltermine, wenn eine Wochenregel reicht.
- Steht ein Eintrag an einem konkreten Datum (Schichtplan, Spieltag, Klausur), gib wiederholung "einmal", datum JJJJ-MM-TT und wochentag null. Fehlt das Jahr, nimm das Jahr, das zum heutigen Datum passt (nächstes Vorkommen).
- Doppelstunden oder direkt aufeinanderfolgende gleiche Blöcke werden zu einem Eintrag mit der Gesamtzeit.
- Fehlt eine Endzeit: Schule 45 Minuten je Stunde, Uni 90 Minuten, Training 90 Minuten, Schicht 8 Stunden.
- Zeitraster ("1. Stunde 8:00–8:45") beachten: Einträge in Stundenraster in Uhrzeiten umrechnen.
- Erfinde nichts. Was nicht lesbar ist, bekommt unsicher true und einen Hinweis in warnungen.
- plan_titel kurz (z. B. "Stundenplan 10b", "Schichtplan Januar", "Trainingsplan U23"), plan_typ passend.
- Freitexte in der Sprache des Plans.`;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["plan_titel", "plan_typ", "gueltig_von", "gueltig_bis", "eintraege", "warnungen"],
  properties: {
    plan_titel: { type: "string" },
    plan_typ: { type: "string", enum: ["stundenplan", "schichtplan", "trainingsplan", "sonstiges"] },
    gueltig_von: { type: ["string", "null"], description: "JJJJ-MM-TT oder null" },
    gueltig_bis: { type: ["string", "null"], description: "JJJJ-MM-TT oder null" },
    eintraege: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["titel", "kategorie", "wiederholung", "wochentag", "datum", "start", "ende", "notizen", "unsicher"],
        properties: {
          titel: { type: "string" },
          kategorie: { type: "string", enum: ["pflicht", "sport", "privat"] },
          wiederholung: { type: "string", enum: ["woechentlich", "einmal"] },
          wochentag: { type: ["integer", "null"], description: "0 Montag … 6 Sonntag, nur bei woechentlich" },
          datum: { type: ["string", "null"], description: "JJJJ-MM-TT, nur bei einmal" },
          start: { type: "string", description: "HH:MM" },
          ende: { type: "string", description: "HH:MM" },
          notizen: { type: "string" },
          unsicher: { type: "boolean" },
        },
      },
    },
    warnungen: { type: "array", items: { type: "string" } },
  },
} as const;

type Entry = {
  titel: string; kategorie: string; wiederholung: string; wochentag: number | null; datum: string | null;
  start: string; ende: string; notizen: string; unsicher: boolean;
};
type Plan = { plan_titel: string; plan_typ: string; gueltig_von: string | null; gueltig_bis: string | null; eintraege: Entry[]; warnungen: string[] };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Structured outputs guarantee the shape; this guards the values the schema can't constrain.
function sanitize(plan: Plan): Plan {
  const entries: Entry[] = [];
  for (const e of plan.eintraege) {
    const weekly = e.wiederholung === "woechentlich";
    const okDay = weekly ? Number.isInteger(e.wochentag) && e.wochentag! >= 0 && e.wochentag! <= 6 : true;
    const okDate = weekly ? true : typeof e.datum === "string" && DATE_RE.test(e.datum);
    const okTime = TIME_RE.test(e.start) && TIME_RE.test(e.ende) && e.start < e.ende;
    if (!okDay || !okDate || !okTime) {
      plan.warnungen.push(`Eintrag übersprungen (unlesbar): ${e.titel} ${e.start}–${e.ende}`);
      continue;
    }
    entries.push({ ...e, titel: e.titel.trim().slice(0, 60), notizen: e.notizen.trim().slice(0, 200), wochentag: weekly ? e.wochentag : null, datum: weekly ? null : e.datum });
  }
  return { ...plan, eintraege: entries };
}

function buildContent(body: Body): Anthropic.ContentBlockParam[] {
  const blocks: Anthropic.ContentBlockParam[] = [];
  const images = Array.isArray(body.images) ? body.images : [];
  const text = typeof body.text === "string" ? body.text : "";
  if (!images.length && !text.trim()) throw new HttpError(400, "bad_request", "text or images required");
  if (images.length > MAX_PAGES) throw new HttpError(400, "pdf_too_big", `max ${MAX_PAGES} pages`);
  if (text.length > MAX_TEXT_CHARS) throw new HttpError(400, "pdf_too_big", "text too long");
  let total = text.length;
  for (const img of images) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(img.media_type) || typeof img.data !== "string") {
      throw new HttpError(400, "bad_request", "bad image");
    }
    if (img.data.length > MAX_IMAGE_B64) throw new HttpError(400, "pdf_too_big", "image too large");
    total += img.data.length;
    blocks.push({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
  }
  if (total > MAX_TOTAL_BYTES) throw new HttpError(400, "pdf_too_big", "payload too large");
  const intro = `Heute ist ${body.today}.${body.file_name ? ` Dateiname: ${String(body.file_name).slice(0, 80)}.` : ""}`;
  blocks.push({ type: "text", text: text.trim() ? `${intro}\n\nText des Plans:\n${text}` : `${intro}\n\nDer Plan folgt als Seitenbilder.` });
  return blocks;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  let lang = "de";
  try {
    const body = (await req.json()) as Body;
    lang = pickLang(body.lang);
    if (!body.today || !DATE_RE.test(body.today)) throw new HttpError(400, "bad_request", "today required");

    const user = await requireUser(req);
    requireInvite(user);
    const admin = adminClient();
    const used = await assertUnderLimit(admin, user.id, "pdf");
    const content = buildContent(body);

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: MAX_OUTPUT_TOKENS,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    });

    const count = await bumpUsage(admin, user.id, "pdf", response.usage);

    if (response.stop_reason === "refusal") throw new HttpError(422, "refusal", "model refused");
    if (response.stop_reason === "max_tokens") {
      // counters only, never plan content
      console.error(`plan-import truncated: output_tokens=${response.usage.output_tokens} max=${MAX_OUTPUT_TOKENS} images=${body.images?.length ?? 0} text_chars=${body.text?.length ?? 0}`);
      throw new HttpError(422, "plan_too_long", "output truncated");
    }

    const raw = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("");
    const plan = sanitize(JSON.parse(raw) as Plan);

    return json(req, {
      plan,
      usage: {
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
        cache_read_input_tokens: response.usage.cache_read_input_tokens ?? 0,
        cache_creation_input_tokens: response.usage.cache_creation_input_tokens ?? 0,
      },
      limit: { used: count || used + 1, max: LIMITS.pdf },
    });
  } catch (err) {
    const l = pickLang(lang);
    if (err instanceof HttpError) return json(req, { error: err.code, message: MSG[err.code]?.[l] ?? err.message }, err.status);
    console.error("plan-import failed:", err instanceof Error ? err.message : String(err));
    return json(req, { error: "server_error", message: MSG.server_error[l] }, 500);
  }
});
