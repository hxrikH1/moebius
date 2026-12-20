// möbius Edge Function "chat": checks login + invite + daily limit, asks Claude Haiku 5.5
// with the calendar tools, returns text and tool calls. Executes nothing, stores no content.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { adminClient, assertUnderLimit, bumpUsage, LIMITS, requireInvite, requireUser } from "../_shared/auth.ts";
import { corsHeaders, HttpError, json, MSG, pickLang } from "../_shared/http.ts";
import { SYSTEM_PROMPT, TOOLS } from "../_shared/tools.ts";

const MODEL = "claude-haiku-5-5";
const MAX_HISTORY = 10;
const MAX_EVENTS = 150;

type EventIn = { id: string; title: string; date: string; start: string; end: string; category: string };

type ChatBody = {
  messages: Anthropic.MessageParam[]; // history incl. the new user turn; may contain tool_use/tool_result blocks
  today: string; // JJJJ-MM-TT
  now: string; // HH:MM
  weekday: string; // e.g. "Sonntag"
  tz: string; // e.g. "Europe/Berlin"
  lang?: string;
  events?: EventIn[];
};

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

function cleanEvents(raw: unknown): EventIn[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_EVENTS).map((e) => ({
    id: String(e.id ?? ""),
    title: String(e.title ?? "").slice(0, 60),
    date: String(e.date ?? ""),
    start: String(e.start ?? ""),
    end: String(e.end ?? ""),
    category: String(e.category ?? ""),
  }));
}

function contextBlock(b: ChatBody, lang: string, events: EventIn[]): string {
  const lines = events.map((e) => `${e.id} | ${e.title} | ${e.date} ${e.start}–${e.end} | ${e.category}`);
  return [
    `Kontext:`,
    `heute: ${b.today} (${b.weekday}), jetzt ${b.now}, zeitzone ${b.tz}`,
    `sprache: ${lang}`,
    `termine (id | titel | datum von–bis | kategorie):`,
    lines.length ? lines.join("\n") : "(keine Termine in den nächsten 14 Tagen)",
  ].join("\n");
}

// Prepend the context to the last user message so the stable prefix (tools + system) stays cached.
function withContext(messages: Anthropic.MessageParam[], ctx: string): Anthropic.MessageParam[] {
  const out = messages.slice(-MAX_HISTORY);
  const idx = out.map((m) => m.role).lastIndexOf("user");
  if (idx === -1) throw new HttpError(400, "bad_request", "no user message");
  const last = out[idx];
  const blocks: Anthropic.ContentBlockParam[] = typeof last.content === "string"
    ? [{ type: "text", text: last.content }]
    : [...last.content];
  // Tool results must stay first in a user turn; the context goes after them, before free text.
  const firstText = blocks.findIndex((bl) => bl.type !== "tool_result");
  blocks.splice(firstText === -1 ? blocks.length : firstText, 0, { type: "text", text: ctx });
  out[idx] = { role: "user", content: blocks };
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  let lang = "de";
  try {
    const body = (await req.json()) as ChatBody;
    lang = pickLang(body.lang);
    if (!Array.isArray(body.messages) || !body.today || !body.now) {
      throw new HttpError(400, "bad_request", "messages, today and now are required");
    }

    const user = await requireUser(req);
    requireInvite(user);
    const admin = adminClient();
    const used = await assertUnderLimit(admin, user.id, "chat");

    const events = cleanEvents(body.events);
    const messages = withContext(body.messages, contextBlock(body, lang, events));

    const response = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 1024,
      output_config: { effort: "low" },
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      tools: TOOLS.map((t, i) => (i === TOOLS.length - 1 ? { ...t, cache_control: { type: "ephemeral" } } : t)),
      tool_choice: { type: "auto" },
      messages,
    });

    const count = await bumpUsage(admin, user.id, "chat", response.usage);

    if (response.stop_reason === "refusal") {
      return json(req, { text: MSG.refusal[pickLang(lang)], tool_calls: [], stop_reason: "refusal", usage: response.usage, limit: { used: count || used + 1, max: LIMITS.chat } });
    }

    const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    const tool_calls = response.content
      .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
      .map((b) => ({ id: b.id, name: b.name, input: b.input }));

    return json(req, {
      text,
      tool_calls,
      assistant_content: response.content, // the app sends this back unchanged when it answers freie_zeit_finden
      stop_reason: response.stop_reason,
      usage: {
        input_tokens: response.usage.input_tokens,
        output_tokens: response.usage.output_tokens,
        cache_read_input_tokens: response.usage.cache_read_input_tokens ?? 0,
        cache_creation_input_tokens: response.usage.cache_creation_input_tokens ?? 0,
      },
      limit: { used: count || used + 1, max: LIMITS.chat },
    });
  } catch (err) {
    const l = pickLang(lang);
    if (err instanceof HttpError) {
      return json(req, { error: err.code, message: MSG[err.code]?.[l] ?? err.message }, err.status);
    }
    console.error("chat failed:", err instanceof Error ? err.message : String(err));
    return json(req, { error: "server_error", message: MSG.server_error[l] }, 500);
  }
});
