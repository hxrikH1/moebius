// möbius Edge Function "chat": checks login + invite + daily limit, asks Claude Haiku 5.5
// with the calendar tools, returns text and tool calls. Executes nothing, stores no content.
import Anthropic from "npm:@anthropic-ai/sdk@1.23.0";
import { adminClient, assertUnderLimit, bumpUsage, LIMITS, requireInvite, requireUser } from "../_shared/auth.ts";
import { corsHeaders, HttpError, json, MSG, pickLang } from "../_shared/http.ts";
import { SYSTEM_PROMPT, TOOLS } from "../_shared/tools.ts";

const MODEL = "claude-haiku-5-5";
const MAX_OUTPUT_TOKENS = 4096; // thinking counts too
const MAX_MESSAGES = 24; // the app trims its own history (chat.js, kiKuerzen); cutting here would invalidate thinking blocks
const MAX_HISTORY_CHARS = 400_000;
const MAX_EVENTS = 150;
const MAX_PLANS = 20;

type EventIn = { id: string; title: string; date: string; start: string; end: string; category: string };
type PlanIn = { id: string; name: string; count: number; start: string; weekly: boolean };

type ChatBody = {
  messages: Anthropic.MessageParam[]; // history incl. the new user turn; may contain tool_use/tool_result blocks
  today: string; // JJJJ-MM-TT
  now: string; // HH:MM
  weekday: string; // e.g. "Sonntag"
  tz: string; // e.g. "Europe/Berlin"
  lang?: string;
  events?: EventIn[];
  plans?: PlanIn[]; // imported plans, for plan_verschieben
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

function cleanPlans(raw: unknown): PlanIn[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_PLANS).map((p) => ({
    id: String(p.id ?? ""),
    name: String(p.name ?? "").slice(0, 60),
    count: Number(p.count) || 0,
    start: String(p.start ?? ""),
    weekly: p.weekly === true,
  }));
}

// ISO calendar week of JJJJ-MM-TT, so "KW 51" in a message can be matched to dates.
function isoWeek(day: string): number {
  const d = new Date(`${day}T00:00:00Z`);
  if (isNaN(d.getTime())) return 0;
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  return Math.ceil(((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}

function contextBlock(b: ChatBody, lang: string, events: EventIn[], plans: PlanIn[]): string {
  const lines = events.map((e) => `${e.id} | ${e.title} | ${e.date} ${e.start}–${e.end} | ${e.category}`);
  const planLines = plans.map((p) => `${p.id} | ${p.name} | ${p.count} Termine${p.weekly ? ", jede Woche" : ""} | ab ${p.start} (KW ${isoWeek(p.start)})`);
  return [
    `Kontext:`,
    `heute: ${b.today} (${b.weekday}, KW ${isoWeek(b.today)}), jetzt ${b.now}, zeitzone ${b.tz}`,
    `sprache: ${lang}`,
    `eingelesene pläne (plan_id | name | umfang | beginn):`,
    planLines.length ? planLines.join("\n") : "(keine)",
    `termine (id | titel | datum von–bis | kategorie):`,
    lines.length ? lines.join("\n") : "(keine Termine in dieser Woche und den nächsten 14 Tagen)",
  ].join("\n");
}

// Claude signs its thinking against everything before it, so a message must never change once it was sent.
// The context is added to a new question exactly once; the app stores the returned user_content and sends it
// back unchanged. Tool results get no context: the question of the same round already carries it.
function pinContext(messages: Anthropic.MessageParam[], ctx: string): { messages: Anthropic.MessageParam[]; userContent: Anthropic.ContentBlockParam[] | null } {
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") throw new HttpError(400, "bad_request", "no user message");
  const blocks: Anthropic.ContentBlockParam[] = typeof last.content === "string" ? [{ type: "text", text: last.content }] : last.content;
  if (blocks.some((b) => b.type === "tool_result")) return { messages, userContent: null };
  const userContent: Anthropic.ContentBlockParam[] = [{ type: "text", text: ctx }, ...blocks];
  return { messages: [...messages.slice(0, -1), { role: "user", content: userContent }], userContent };
}

// Safety net for a history that changed anyway (e.g. an old app version): the same messages without thinking.
function withoutThinking(messages: Anthropic.MessageParam[]): Anthropic.MessageParam[] {
  return messages.map((m) => {
    if (m.role !== "assistant" || typeof m.content === "string") return m;
    const kept = m.content.filter((b) => b.type !== "thinking" && b.type !== "redacted_thinking");
    return { role: m.role, content: kept.length ? kept : [{ type: "text", text: "…" }] };
  });
}

function isThinkingMismatch(err: unknown): boolean {
  return err instanceof Anthropic.BadRequestError && /thinking/i.test(err.message) && /signature|different conversation/i.test(err.message);
}

function ask(messages: Anthropic.MessageParam[]) {
  return anthropic.messages.create({
    model: MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    output_config: { effort: "low" },
    system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
    tools: TOOLS.map((t, i) => (i === TOOLS.length - 1 ? { ...t, cache_control: { type: "ephemeral" } } : t)),
    tool_choice: { type: "auto" },
    messages,
  });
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
    if (body.messages.length > MAX_MESSAGES || JSON.stringify(body.messages).length > MAX_HISTORY_CHARS) {
      throw new HttpError(400, "bad_request", "history too long");
    }

    const user = await requireUser(req);
    requireInvite(user);
    const admin = adminClient();
    const used = await assertUnderLimit(admin, user.id, "chat");

    const events = cleanEvents(body.events);
    const { messages, userContent } = pinContext(body.messages, contextBlock(body, lang, events, cleanPlans(body.plans)));

    const response = await ask(messages).catch((err) => {
      if (!isThinkingMismatch(err)) throw err;
      console.error("chat: thinking blocks rejected, retrying without them");
      return ask(withoutThinking(messages));
    });

    const count = await bumpUsage(admin, user.id, "chat", response.usage);

    if (response.stop_reason === "refusal") {
      return json(req, { text: MSG.refusal[pickLang(lang)], tool_calls: [], stop_reason: "refusal", usage: response.usage, limit: { used: count || used + 1, max: LIMITS.chat } });
    }

    if (response.stop_reason === "max_tokens") {
      // counters only, never chat content; a cut-off answer may hold half a tool call
      console.error(`chat truncated: output_tokens=${response.usage.output_tokens} max=${MAX_OUTPUT_TOKENS}`);
      throw new HttpError(422, "answer_too_long", "output truncated");
    }

    const text = response.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
    const tool_calls = response.content
      .filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use")
      .map((b) => ({ id: b.id, name: b.name, input: b.input }));

    return json(req, {
      text,
      tool_calls,
      assistant_content: response.content, // the app sends both back unchanged with the next message
      user_content: userContent,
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
