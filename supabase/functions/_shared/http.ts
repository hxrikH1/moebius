// Shared HTTP helpers for möbius Edge Functions: CORS allowlist + JSON responses.

const ALLOWED_ORIGINS = new Set(["https://komplexitaet.online", "https://www.komplexitaet.online"]);
const LOCAL_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = ALLOWED_ORIGINS.has(origin) || LOCAL_RE.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : "https://komplexitaet.online",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export type Lang = "de" | "en" | "it";

export function pickLang(v: unknown): Lang {
  return v === "en" || v === "it" ? v : "de";
}

// User-facing messages in the app's three languages.
export const MSG: Record<string, Record<Lang, string>> = {
  not_logged_in: {
    de: "Bitte melde dich an, um möbius zu fragen.",
    en: "Please sign in to ask möbius.",
    it: "Accedi per chiedere a möbius.",
  },
  invite_required: {
    de: "Dafür brauchst du einen Einladungscode. Trag ihn unter ⋯ ein.",
    en: "This needs an invite code. Enter it under ⋯.",
    it: "Serve un codice d'invito. Inseriscilo sotto ⋯.",
  },
  chat_limit: {
    de: "Für heute hast du die 30 Nachrichten an möbius aufgebraucht. Morgen geht es weiter.",
    en: "You've used today's 30 messages to möbius. More tomorrow.",
    it: "Hai usato i 30 messaggi di oggi per möbius. Si continua domani.",
  },
  pdf_limit: {
    de: "Für heute sind 10 Pläne eingelesen. Morgen geht es weiter.",
    en: "Today's 10 plan imports are used up. More tomorrow.",
    it: "I 10 piani di oggi sono stati importati. Si continua domani.",
  },
  refusal: {
    de: "Das kann möbius nicht beantworten. Frag mich zu deinem Plan.",
    en: "möbius can't answer that. Ask me about your plan.",
    it: "möbius non può rispondere a questo. Chiedimi del tuo piano.",
  },
  invalid_code: {
    de: "Diesen Einladungscode gibt es nicht.",
    en: "This invite code does not exist.",
    it: "Questo codice d'invito non esiste.",
  },
  code_exhausted: {
    de: "Dieser Einladungscode ist schon aufgebraucht.",
    en: "This invite code has already been used up.",
    it: "Questo codice d'invito è già esaurito.",
  },
  pdf_too_big: {
    de: "Der Plan ist zu groß: höchstens 10 Seiten und 5 MB.",
    en: "The plan is too large: at most 10 pages and 5 MB.",
    it: "Il piano è troppo grande: al massimo 10 pagine e 5 MB.",
  },
  plan_too_long: {
    de: "Dein Plan hat zu viele Termine auf einmal. Lies ihn in Teilen ein.",
    en: "Your plan has too many events at once. Import it in parts.",
    it: "Il tuo piano ha troppi eventi in una volta. Importalo in più parti.",
  },
  answer_too_long: {
    de: "Das war zu viel auf einmal. Frag mich bitte in kleineren Schritten.",
    en: "That was too much at once. Please ask me in smaller steps.",
    it: "Era troppo in una volta. Chiedimelo in passi più piccoli.",
  },
  bad_request: {
    de: "Die Anfrage war unvollständig. Bitte noch einmal versuchen.",
    en: "The request was incomplete. Please try again.",
    it: "La richiesta era incompleta. Riprova.",
  },
  server_error: {
    de: "möbius ist gerade nicht erreichbar. Versuch es gleich noch einmal.",
    en: "möbius is unavailable right now. Please try again shortly.",
    it: "möbius non è raggiungibile al momento. Riprova tra poco.",
  },
};
