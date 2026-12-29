-- 萬怪之一 · 信箱（開發團隊的信、好友送卡紀錄、歷史）
-- 使用方法：先執行過 setup.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到原有的玩家資料與存檔。
--
-- 開發者發信：Supabase 後台 → Table Editor → mg_mail → Insert row
--   to_uid      收信玩家的 UID（遊戲裡「我的」頁面看得到），空白 = 發給所有人
--   title       標題
--   body        內容
--   rewards     附件，例如 {"basic":100,"gold":5}（卡包代號見 README），沒有附件就填 {}
--   （expires_at 不用填，系統自動設成發信後 30 天）

-- 1. 信件
create table if not exists public.mg_mail (
  id         bigint generated always as identity primary key,
  to_uid     text,                                                       -- 空白 = 全服信件
  to_id      uuid references auth.users on delete cascade,               -- 系統依 to_uid 自動填
  from_id    uuid references auth.users on delete set null,              -- 好友送卡時填寫；開發團隊的信不填
  kind       text not null default 'dev' check (kind in ('dev', 'friend', 'hall', 'system')),
  from_name  text not null default '開發團隊' check (char_length(from_name) <= 40),
  title      text not null default '' check (char_length(title) <= 60),
  body       text not null default '' check (char_length(body) <= 1000),
  rewards    jsonb not null default '{}'::jsonb check (jsonb_typeof(rewards) = 'object'),   -- 卡包附件
  card       jsonb check (card is null or octet_length(card::text) < 600),                  -- 卡片附件（好友送卡、大廳）
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '30 days')
);
create index if not exists mg_mail_to    on public.mg_mail (to_id, id desc);
create index if not exists mg_mail_all   on public.mg_mail (id desc) where to_uid is null and to_id is null;
alter table public.mg_mail enable row level security;
revoke all on public.mg_mail from authenticated, anon;          -- 玩家不能直接讀寫，一律走下面的函式

-- 開發者填 to_uid 之後，自動換成對應的帳號；到期時間最多 30 天
create or replace function public.mg_mail_fill()
returns trigger language plpgsql security definer set search_path = public as $body$
begin
  if new.to_uid is not null and new.to_uid <> '' then
    select id into new.to_id from mg_profiles where uid = new.to_uid;
    if new.to_id is null and new.kind = 'dev' then raise exception '找不到 UID %，請確認收信玩家的 UID', new.to_uid; end if;
  else new.to_uid := null; end if;
  if new.expires_at is null or new.expires_at > now() + interval '30 days' then new.expires_at := now() + interval '30 days'; end if;
  return new;
end $body$;
drop trigger if exists mg_mail_fill_t on public.mg_mail;
create trigger mg_mail_fill_t before insert on public.mg_mail for each row execute function public.mg_mail_fill();

-- 2. 領取紀錄（每一封信、每一個玩家，最多領一次）
create table if not exists public.mg_mail_claim (
  mail_id    bigint not null references public.mg_mail on delete cascade,
  user_id    uuid   not null references auth.users on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (mail_id, user_id)
);
alter table public.mg_mail_claim enable row level security;
revoke all on public.mg_mail_claim from authenticated, anon;

-- 3. 玩家的信箱：我收到的信（個人信件 + 發信之後才註冊的我可以看到的全服信件）
--    status：unread 還沒領 / claimed 已領取；超過期限的信只在「已領取」時留著當歷史，沒領的就消失
create or replace function public.mg_mailbox(p_limit int default 80)
returns table (id bigint, kind text, from_name text, title text, body text, rewards jsonb, card jsonb, created_at timestamptz, expires_at timestamptz, claimed_at timestamptz)
language sql stable security definer set search_path = public as $body$
  select m.id, m.kind, m.from_name, m.title, m.body, m.rewards, m.card, m.created_at, m.expires_at, c.claimed_at
  from mg_mail m
  left join mg_mail_claim c on c.mail_id = m.id and c.user_id = auth.uid()
  where (m.to_id = auth.uid()
         or (m.to_id is null and m.to_uid is null
             and m.created_at >= (select created_at from auth.users where id = auth.uid())))    -- 全服信件：只給發信之後才註冊的人
    and (c.claimed_at is not null or m.expires_at > now())
  order by m.id desc
  limit least(greatest(coalesce(p_limit, 80), 1), 200);
$body$;

-- 4. 領取一封信：標記已領取，回傳附件（卡包／卡片）；同一封信同一個人只能領一次
create or replace function public.mg_mail_claim(p_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_mail%rowtype; reg timestamptz;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into m from mg_mail where id = p_id;
  if not found then return json_build_object('ok', false, 'error', 'gone'); end if;
  select created_at into reg from auth.users where id = me;
  if not (m.to_id = me or (m.to_id is null and m.to_uid is null and m.created_at >= reg)) then return json_build_object('ok', false, 'error', 'gone'); end if;
  if m.expires_at <= now() then return json_build_object('ok', false, 'error', 'expired'); end if;
  insert into mg_mail_claim (mail_id, user_id) values (p_id, me) on conflict do nothing;
  if not found then return json_build_object('ok', false, 'error', 'already'); end if;
  return json_build_object('ok', true, 'kind', m.kind, 'from_name', m.from_name, 'title', m.title, 'rewards', m.rewards, 'card', m.card);
end $body$;

-- 5. 未領取的信有幾封（主頁角標用）
create or replace function public.mg_mail_unread()
returns int language sql stable security definer set search_path = public as $body$
  select count(*)::int from mg_mail m
  where (m.to_id = auth.uid() or (m.to_id is null and m.to_uid is null and m.created_at >= (select created_at from auth.users where id = auth.uid())))
    and m.expires_at > now()
    and not exists (select 1 from mg_mail_claim c where c.mail_id = m.id and c.user_id = auth.uid());
$body$;

-- 6. 禮物歷史：好友送的卡、大廳買到／退回的卡，已經領過的紀錄（直接讀原本的禮物表，不重複存）
--    from_id 有值 = 好友送的；from_name 以「大廳」開頭 = 大廳相關
create or replace function public.mg_gift_history(p_limit int default 80)
returns table (id bigint, from_name text, card jsonb, created_at timestamptz, claimed_at timestamptz, from_me boolean)
language sql stable security definer set search_path = public as $body$
  select g.id, g.from_name, g.card, g.created_at, g.claimed_at, (g.from_id = auth.uid() and g.to_id <> auth.uid()) as from_me
  from mg_gifts g
  where (g.to_id = auth.uid() and g.claimed_at is not null) or (g.from_id = auth.uid() and g.to_id <> auth.uid())
  order by g.created_at desc
  limit least(greatest(coalesce(p_limit, 80), 1), 200);
$body$;

grant execute on function public.mg_mailbox(int)                       to authenticated;
grant execute on function public.mg_mail_claim(bigint)                 to authenticated;
grant execute on function public.mg_mail_unread()                      to authenticated;
grant execute on function public.mg_gift_history(int)                  to authenticated;
revoke execute on function public.mg_mailbox(int), public.mg_mail_claim(bigint), public.mg_mail_unread(), public.mg_gift_history(int) from anon, public;
