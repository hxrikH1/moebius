// Login check + usage counters. The user's JWT comes in the Authorization header;
// writes go through the service role (bypasses RLS) via SECURITY DEFINER functions.
import { createClient, type SupabaseClient, type User } from "npm:@supabase/supabase-js@2.120.1";
import { HttpError } from "./http.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export function adminClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });
}

export async function requireUser(req: Request): Promise<User> {
  const auth = req.headers.get("Authorization") ?? "";
  if (!auth.startsWith("Bearer ")) throw new HttpError(401, "not_logged_in", "missing bearer token");
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) throw new HttpError(401, "not_logged_in", "invalid session");
  return data.user;
}

export function requireInvite(user: User): void {
  const meta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (meta.invite_ok !== true) throw new HttpError(403, "invite_required", "no invite redeemed");
}

export const LIMITS = { chat: 30, pdf: 10 } as const;
export type UsageKind = keyof typeof LIMITS;

export async function assertUnderLimit(admin: SupabaseClient, userId: string, kind: UsageKind): Promise<number> {
  const { data, error } = await admin.rpc("usage_today", { p_user_id: userId }).single();
  if (error) throw new HttpError(500, "server_error", `usage_today: ${error.message}`);
  const row = data as { chats: number; pdf_imports: number };
  const used = kind === "chat" ? row.chats : row.pdf_imports;
  if (used >= LIMITS[kind]) throw new HttpError(429, kind === "chat" ? "chat_limit" : "pdf_limit", "daily limit reached");
  return used;
}

export async function bumpUsage(
  admin: SupabaseClient,
  userId: string,
  kind: UsageKind,
  usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number | null },
): Promise<number> {
  const { data, error } = await admin.rpc("bump_usage", {
    p_user_id: userId,
    p_kind: kind,
    p_input_tokens: usage.input_tokens,
    p_output_tokens: usage.output_tokens,
    p_cache_read_tokens: usage.cache_read_input_tokens ?? 0,
  });
  if (error) console.error("bump_usage failed:", error.message); // never block the reply on a counter
  return typeof data === "number" ? data : 0;
}
