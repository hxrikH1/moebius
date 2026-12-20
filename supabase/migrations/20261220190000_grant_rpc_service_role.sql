-- The Edge Functions call these RPCs with the service role. "revoke all from public" in the first
-- migration left only the owner with EXECUTE, so the functions failed with "permission denied".
grant execute on function public.bump_usage(uuid, text, bigint, bigint, bigint) to service_role;
grant execute on function public.usage_today(uuid) to service_role;
grant execute on function public.redeem_invite(uuid, text) to service_role;
