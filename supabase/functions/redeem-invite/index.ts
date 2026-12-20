// möbius Edge Function "redeem-invite": checks an invite code server-side and marks the user
// in app_metadata (invite_ok, pro). app_metadata cannot be edited by the user.
import { adminClient, requireUser } from "../_shared/auth.ts";
import { corsHeaders, HttpError, json, MSG, pickLang } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "method" }, 405);

  let lang = "de";
  try {
    const body = (await req.json()) as { code?: string; lang?: string };
    lang = pickLang(body.lang);
    const code = String(body.code ?? "").trim();
    if (!code) throw new HttpError(400, "invalid_code", "code required");

    const user = await requireUser(req);
    const admin = adminClient();

    const { data, error } = await admin.rpc("redeem_invite", { p_user_id: user.id, p_code: code });
    if (error) {
      const known = error.message.includes("invalid_code") ? "invalid_code" : error.message.includes("code_exhausted") ? "code_exhausted" : null;
      if (known) throw new HttpError(400, known, error.message);
      throw new HttpError(500, "server_error", `redeem_invite: ${error.message}`);
    }
    const grantsPro = data === true;

    const { error: updErr } = await admin.auth.admin.updateUserById(user.id, {
      app_metadata: { ...(user.app_metadata ?? {}), invite_ok: true, pro: grantsPro, invite_redeemed_at: new Date().toISOString() },
    });
    if (updErr) throw new HttpError(500, "server_error", `updateUser: ${updErr.message}`);

    return json(req, { ok: true, pro: grantsPro });
  } catch (err) {
    const l = pickLang(lang);
    if (err instanceof HttpError) {
      return json(req, { error: err.code, message: MSG[err.code]?.[l] ?? err.message }, err.status);
    }
    console.error("redeem-invite failed:", err instanceof Error ? err.message : String(err));
    return json(req, { error: "server_error", message: MSG.server_error[l] }, 500);
  }
});
