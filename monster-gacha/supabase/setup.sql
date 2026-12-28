-- =========================================================
-- 萬怪之一 · Supabase 雲端存檔與好友
-- 使用方法：Supabase 後台 → SQL Editor → New query → 整段貼上 → Run
-- 可以重複執行（會跳過已存在的東西）
-- 所有表和函式都以 mg_ 開頭，不會影響專案裡原有的其他資料表
-- =========================================================

-- ---------- 1. 玩家資料（公開給好友看的部分） ----------
create table if not exists public.mg_profiles (
  id         uuid primary key references auth.users on delete cascade,
  username   text not null unique,                                 -- 登入帳號（小寫）
  uid        text not null unique check (uid ~ '^[0-9]{8}$'),      -- 遊戲內 8 位數 UID
  name       text not null default '' check (char_length(name) <= 16),
  lv         int  not null default 1,
  avatar     text,
  species    int  not null default 0,
  opened     int  not null default 0,
  showcase   jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------- 2. 存檔 ----------
create table if not exists public.mg_saves (
  user_id    uuid primary key references auth.users on delete cascade,
  data       jsonb not null check (octet_length(data::text) < 5000000),
  updated_at timestamptz not null default now()
);

-- ---------- 3. 好友（雙向各一筆） ----------
create table if not exists public.mg_friends (
  user_id    uuid not null references auth.users on delete cascade,
  friend_id  uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id)
);

-- ---------- 4. 禮物 ----------
create table if not exists public.mg_gifts (
  id         bigint generated always as identity primary key,
  from_id    uuid not null references auth.users on delete cascade,
  to_id      uuid not null references auth.users on delete cascade,
  from_name  text check (char_length(from_name) <= 16),
  card       jsonb not null check (octet_length(card::text) < 500),
  created_at timestamptz not null default now(),
  claimed_at timestamptz
);
create index if not exists mg_gifts_inbox on public.mg_gifts (to_id) where claimed_at is null;

-- ---------- 存檔時間由伺服器決定 ----------
create or replace function public.mg_touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists mg_saves_touch on public.mg_saves;
create trigger mg_saves_touch before insert or update on public.mg_saves for each row execute function public.mg_touch_updated_at();
drop trigger if exists mg_profiles_touch on public.mg_profiles;
create trigger mg_profiles_touch before update on public.mg_profiles for each row execute function public.mg_touch_updated_at();

-- ---------- 權限（Row Level Security） ----------
alter table public.mg_profiles enable row level security;
alter table public.mg_saves    enable row level security;
alter table public.mg_friends  enable row level security;
alter table public.mg_gifts    enable row level security;

drop policy if exists "profiles: read own"   on public.mg_profiles;
drop policy if exists "profiles: update own" on public.mg_profiles;
create policy "profiles: read own"   on public.mg_profiles for select to authenticated using (id = auth.uid());
create policy "profiles: update own" on public.mg_profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
-- 帳號與 UID 不能自己改，只能改顯示資料
revoke update on public.mg_profiles from authenticated, anon;
grant  update (name, lv, avatar, species, opened, showcase) on public.mg_profiles to authenticated;

drop policy if exists "saves: own" on public.mg_saves;
create policy "saves: own" on public.mg_saves for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "friends: read own" on public.mg_friends;
create policy "friends: read own" on public.mg_friends for select to authenticated using (user_id = auth.uid());

drop policy if exists "gifts: read mine" on public.mg_gifts;
drop policy if exists "gifts: send to friend" on public.mg_gifts;
create policy "gifts: read mine" on public.mg_gifts for select to authenticated using (to_id = auth.uid() or from_id = auth.uid());
create policy "gifts: send to friend" on public.mg_gifts for insert to authenticated with check (
  from_id = auth.uid() and exists (select 1 from public.mg_friends f where f.user_id = auth.uid() and f.friend_id = to_id)
);

-- ---------- 函式 ----------

-- 註冊後建立玩家資料；UID 被別人用掉時自動換一個，回傳最後的 UID
create or replace function public.mg_register_profile(p_username text, p_uid text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); u text := p_uid; existing text;
begin
  if me is null then raise exception 'not_logged_in'; end if;
  select uid into existing from mg_profiles where id = me;
  if existing is not null then return existing; end if;
  if u is null or u !~ '^[0-9]{8}$' then u := (10000000 + floor(random() * 90000000))::int::text; end if;
  while exists (select 1 from mg_profiles where uid = u) loop
    u := (10000000 + floor(random() * 90000000))::int::text;
  end loop;
  insert into mg_profiles (id, username, uid, name) values (me, lower(p_username), u, left(coalesce(p_name, ''), 16));
  return u;
end $$;

-- 用 UID 加好友（雙方同時成為好友）
create or replace function public.mg_add_friend(target_uid text)
returns json language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid; nm text;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select id, name into other, nm from mg_profiles where uid = target_uid;
  if other is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  if other = me then return json_build_object('ok', false, 'error', 'self'); end if;
  insert into mg_friends (user_id, friend_id) values (me, other), (other, me) on conflict do nothing;
  return json_build_object('ok', true, 'name', nm);
end $$;

-- 刪除好友（雙方同時移除）
create or replace function public.mg_remove_friend(target_uid text)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); other uuid;
begin
  select id into other from mg_profiles where uid = target_uid;
  delete from mg_friends where (user_id = me and friend_id = other) or (user_id = other and friend_id = me);
end $$;

-- 好友列表（不會洩漏登入帳號）
create or replace function public.mg_list_friends()
returns table (id uuid, uid text, name text, lv int, avatar text, species int, opened int, showcase jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.uid, p.name, p.lv, p.avatar, p.species, p.opened, p.showcase, p.updated_at
  from mg_friends f join mg_profiles p on p.id = f.friend_id
  where f.user_id = auth.uid()
  order by f.created_at;
$$;

-- 領取禮物（只能領一次）
create or replace function public.mg_claim_gift(gift_id bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  update mg_gifts set claimed_at = now()
   where id = gift_id and to_id = auth.uid() and claimed_at is null
   returning card into c;
  return c;
end $$;

grant execute on function public.mg_register_profile(text, text, text) to authenticated;
grant execute on function public.mg_add_friend(text)    to authenticated;
grant execute on function public.mg_remove_friend(text) to authenticated;
grant execute on function public.mg_list_friends()      to authenticated;
grant execute on function public.mg_claim_gift(bigint)  to authenticated;
revoke execute on function public.mg_register_profile(text, text, text), public.mg_add_friend(text), public.mg_remove_friend(text), public.mg_list_friends(), public.mg_claim_gift(bigint) from anon, public;
