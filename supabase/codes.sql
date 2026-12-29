-- 萬怪之一 · 兌換碼
-- 使用方法：先執行過 setup.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到原有的玩家資料與存檔。

-- 1. 兌換碼（開發者在 Table Editor 直接新增、修改）
create table if not exists public.mg_codes (
  code          text primary key check (code = upper(btrim(code)) and char_length(code) between 3 and 40),
  title         text not null default '',                              -- 顯示給玩家看的名稱，例如「新手千抽」
  rewards       jsonb not null check (jsonb_typeof(rewards) = 'object'),  -- 例如 {"basic":1000,"gold":10}
  max_uses      int,                                                   -- 全服總共可用幾次；空白 = 不限
  per_user      int not null default 1 check (per_user >= 1),          -- 每個帳號可以領幾次
  new_only_days int,                                                   -- 只有註冊幾天內的帳號能領；空白 = 不限（新手碼填 7）
  starts_at     timestamptz,                                           -- 開始時間；空白 = 馬上生效（節日碼用）
  expires_at    timestamptz,                                           -- 到期時間；空白 = 不過期
  active        boolean not null default true,                         -- 關掉就失效
  used          int not null default 0,                                -- 已被使用的次數（系統自動記）
  created_at    timestamptz not null default now()
);
alter table public.mg_codes enable row level security;
revoke all on public.mg_codes from authenticated, anon;     -- 玩家完全看不到、也改不了兌換碼表

-- 2. 兌換紀錄
create table if not exists public.mg_code_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users on delete cascade,
  code       text not null,
  title      text not null default '',
  rewards    jsonb not null,
  delivered  boolean not null default false,                    -- 玩家的手機已經確認收到獎勵
  created_at timestamptz not null default now()
);
alter table public.mg_code_log add column if not exists delivered boolean not null default false;
create index if not exists mg_code_log_user on public.mg_code_log (user_id, id desc);
create index if not exists mg_code_log_code on public.mg_code_log (code, user_id);
alter table public.mg_code_log enable row level security;
drop policy if exists "codelog: read mine" on public.mg_code_log;
create policy "codelog: read mine" on public.mg_code_log for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.mg_code_log from authenticated, anon;

-- 3. 輸入錯誤次數（防止有人用程式暴力猜碼）
create table if not exists public.mg_code_try (
  user_id uuid primary key references auth.users on delete cascade,
  fails   int not null default 0,
  since   timestamptz not null default now(),
  locked_until timestamptz
);
alter table public.mg_code_try enable row level security;
revoke all on public.mg_code_try from authenticated, anon;

-- 4. 兌換：檢查、記錄、回傳獎勵，全部在這一個動作裡完成
create or replace function public.mg_redeem_code(p_code text)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid(); c mg_codes%rowtype; k text := upper(btrim(coalesce(p_code, '')));
  t mg_code_try%rowtype; reg timestamptz; mine int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if k = '' then return json_build_object('ok', false, 'error', 'empty'); end if;

  -- 暴力猜碼保護：10 分鐘內錯 8 次，鎖 15 分鐘
  insert into mg_code_try (user_id) values (me) on conflict do nothing;
  select * into t from mg_code_try where user_id = me for update;
  if t.locked_until is not null and t.locked_until > now() then
    return json_build_object('ok', false, 'error', 'locked', 'wait', greatest(1, ceil(extract(epoch from (t.locked_until - now())) / 60)::int));
  end if;
  if now() - t.since > interval '10 minutes' then update mg_code_try set fails = 0, since = now(), locked_until = null where user_id = me; t.fails := 0; end if;

  select * into c from mg_codes where code = k for update;
  if not found or not c.active then
    update mg_code_try set fails = fails + 1, locked_until = case when fails + 1 >= 8 then now() + interval '15 minutes' else null end where user_id = me;
    return json_build_object('ok', false, 'error', 'invalid');
  end if;
  if c.starts_at is not null and c.starts_at > now() then return json_build_object('ok', false, 'error', 'not_started'); end if;
  if c.expires_at is not null and c.expires_at < now() then return json_build_object('ok', false, 'error', 'expired'); end if;

  if c.new_only_days is not null then
    select created_at into reg from auth.users where id = me;
    if reg is null or now() - reg > make_interval(days => c.new_only_days) then
      return json_build_object('ok', false, 'error', 'not_new', 'days', c.new_only_days);
    end if;
  end if;
  if c.max_uses is not null and c.used >= c.max_uses then return json_build_object('ok', false, 'error', 'sold_out'); end if;
  select count(*) into mine from mg_code_log where user_id = me and code = k;
  if mine >= c.per_user then return json_build_object('ok', false, 'error', 'already'); end if;

  update mg_codes set used = used + 1 where code = k;
  insert into mg_code_log (user_id, code, title, rewards) values (me, k, c.title, c.rewards);
  update mg_code_try set fails = 0, locked_until = null where user_id = me;
  return json_build_object('ok', true, 'title', c.title, 'rewards', c.rewards, 'log_id', (select max(id) from mg_code_log where user_id = me and code = k));
end $body$;

-- 玩家的手機收到獎勵之後，回報「已收到」
create or replace function public.mg_code_delivered(p_log_id bigint)
returns void language sql security definer set search_path = public as $body$
  update mg_code_log set delivered = true where id = p_log_id and user_id = auth.uid();
$body$;

-- 如果兌換時剛好斷線（伺服器記了、手機沒收到），下次開遊戲會用這個把「還沒確認收到」的找回來補發
create or replace function public.mg_code_pending()
returns table (id bigint, code text, title text, rewards jsonb)
language sql stable security definer set search_path = public as $body$
  select l.id, l.code, l.title, l.rewards from mg_code_log l where l.user_id = auth.uid() and not l.delivered order by l.id limit 20;
$body$;

-- 5. 我的兌換紀錄（最近 50 筆）
create or replace function public.mg_my_codes()
returns table (code text, title text, rewards jsonb, created_at timestamptz)
language sql stable security definer set search_path = public as $body$
  select l.code, l.title, l.rewards, l.created_at from mg_code_log l where l.user_id = auth.uid() order by l.id desc limit 50;
$body$;

grant execute on function public.mg_redeem_code(text)     to authenticated;
grant execute on function public.mg_my_codes()            to authenticated;
grant execute on function public.mg_code_delivered(bigint) to authenticated;
grant execute on function public.mg_code_pending()        to authenticated;
revoke execute on function public.mg_redeem_code(text), public.mg_my_codes(), public.mg_code_delivered(bigint), public.mg_code_pending() from anon, public;

-- 6. 範例兌換碼（可以直接在 Table Editor 改，或整列刪掉）
insert into public.mg_codes (code, title, rewards, max_uses, per_user, new_only_days) values
  ('NEWBIE1000', '新手千抽', '{"basic":1000}'::jsonb, null, 1, 7),
  ('NEWBIE10000', '新手萬抽', '{"basic":10000}'::jsonb, null, 1, 7)
on conflict (code) do nothing;
