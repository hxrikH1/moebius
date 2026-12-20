-- möbius beta: per-user daily usage counters and invite codes.
-- Edge Functions write here with the service role; users may only read their own row.

create table if not exists public.usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default (now() at time zone 'Europe/Berlin')::date,
  chats integer not null default 0,
  pdf_imports integer not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cache_read_tokens bigint not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.usage enable row level security;

drop policy if exists "usage: own rows readable" on public.usage;
create policy "usage: own rows readable"
  on public.usage for select
  to authenticated
  using (auth.uid() = user_id);
-- no insert/update/delete policy: only the service role (bypasses RLS) writes.

-- Atomic counter bump; returns the new daily count for the given kind.
create or replace function public.bump_usage(
  p_user_id uuid,
  p_kind text,              -- 'chat' | 'pdf'
  p_input_tokens bigint default 0,
  p_output_tokens bigint default 0,
  p_cache_read_tokens bigint default 0
) returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_day date := (now() at time zone 'Europe/Berlin')::date;
  v_count integer;
begin
  insert into public.usage (user_id, day, chats, pdf_imports, input_tokens, output_tokens, cache_read_tokens)
  values (
    p_user_id, v_day,
    case when p_kind = 'chat' then 1 else 0 end,
    case when p_kind = 'pdf' then 1 else 0 end,
    p_input_tokens, p_output_tokens, p_cache_read_tokens
  )
  on conflict (user_id, day) do update set
    chats = public.usage.chats + excluded.chats,
    pdf_imports = public.usage.pdf_imports + excluded.pdf_imports,
    input_tokens = public.usage.input_tokens + excluded.input_tokens,
    output_tokens = public.usage.output_tokens + excluded.output_tokens,
    cache_read_tokens = public.usage.cache_read_tokens + excluded.cache_read_tokens,
    updated_at = now()
  returning case when p_kind = 'chat' then chats else pdf_imports end into v_count;
  return v_count;
end;
$$;

revoke all on function public.bump_usage(uuid, text, bigint, bigint, bigint) from public, anon, authenticated;

-- Today's counters without writing (used for the limit check).
create or replace function public.usage_today(p_user_id uuid)
returns table (chats integer, pdf_imports integer)
language sql
security definer
set search_path = public
as $$
  select coalesce(u.chats, 0), coalesce(u.pdf_imports, 0)
  from (select 1) x
  left join public.usage u
    on u.user_id = p_user_id and u.day = (now() at time zone 'Europe/Berlin')::date;
$$;

revoke all on function public.usage_today(uuid) from public, anon, authenticated;

-- Invite codes for the beta. Redeemed server-side (redeem-invite function),
-- result lands in auth.users.raw_app_meta_data (not editable by the user).
create table if not exists public.invite_codes (
  code text primary key,
  label text,
  max_uses integer not null default 1,
  uses integer not null default 0,
  grants_pro boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.invite_codes enable row level security;
-- no policies: nobody but the service role touches this table.

create table if not exists public.invite_redemptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null references public.invite_codes (code),
  redeemed_at timestamptz not null default now()
);

alter table public.invite_redemptions enable row level security;

-- Redeem a code for a user: checks remaining uses, records it, returns grants_pro.
-- Raises 'invalid_code' or 'code_exhausted'. A user who already redeemed keeps their code.
create or replace function public.redeem_invite(p_user_id uuid, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.invite_codes%rowtype;
  v_existing text;
begin
  select code into v_existing from public.invite_redemptions where user_id = p_user_id;
  if v_existing is not null then
    select grants_pro into v_code.grants_pro from public.invite_codes where code = v_existing;
    return coalesce(v_code.grants_pro, false);
  end if;

  select * into v_code from public.invite_codes where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'invalid_code';
  end if;
  if v_code.uses >= v_code.max_uses then
    raise exception 'code_exhausted';
  end if;

  update public.invite_codes set uses = uses + 1 where code = v_code.code;
  insert into public.invite_redemptions (user_id, code) values (p_user_id, v_code.code);
  return v_code.grants_pro;
end;
$$;

revoke all on function public.redeem_invite(uuid, text) from public, anon, authenticated;
