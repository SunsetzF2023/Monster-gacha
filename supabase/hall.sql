-- 萬怪之一 · 召喚師大廳（玩家之間買賣卡片）與流星碎片
-- 使用方法：先執行過 setup.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到原有的玩家資料與存檔。

-- 1. 流星碎片：餘額存在伺服器，玩家無法自己修改
create table if not exists public.mg_wallet (
  user_id    uuid primary key references auth.users on delete cascade,
  stars      bigint not null default 0 check (stars >= 0),
  updated_at timestamptz not null default now()
);
alter table public.mg_wallet enable row level security;
drop policy if exists "wallet: read own" on public.mg_wallet;
create policy "wallet: read own" on public.mg_wallet for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.mg_wallet from authenticated, anon;

-- 2. 大廳的商品
create table if not exists public.mg_listings (
  id          bigint generated always as identity primary key,
  seller_id   uuid not null references auth.users on delete cascade,
  seller_name text check (char_length(seller_name) <= 16),
  card        jsonb not null check (octet_length(card::text) < 600),
  price       bigint not null check (price between 1 and 999999),
  tags        jsonb not null default '{}'::jsonb check (octet_length(tags::text) < 600),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '3 days'),
  status      text not null default 'open' check (status in ('open', 'sold', 'cancelled', 'expired')),
  buyer_id    uuid references auth.users on delete set null,
  closed_at   timestamptz,
  req_id      text
);
alter table public.mg_listings add column if not exists req_id text;
create unique index if not exists mg_listings_req on public.mg_listings (seller_id, req_id) where req_id is not null;
create index if not exists mg_listings_open   on public.mg_listings (status, expires_at, id desc);
create index if not exists mg_listings_seller on public.mg_listings (seller_id, status);

alter table public.mg_listings enable row level security;
drop policy if exists "listings: read open or mine" on public.mg_listings;
create policy "listings: read open or mine" on public.mg_listings for select to authenticated
  using (status = 'open' or seller_id = auth.uid() or buyer_id = auth.uid());
revoke insert, update, delete on public.mg_listings from authenticated, anon;

-- 3. 查詢自己的餘額（沒有帳戶就當作 0）
create or replace function public.mg_my_stars()
returns bigint language sql stable security definer set search_path = public as $body$
  select coalesce((select stars from mg_wallet where user_id = auth.uid()), 0);
$body$;

-- 4. 上架（程式會先把卡從玩家存檔移除，再呼叫這個函式；用上架編號防止重複）
drop function if exists public.mg_list_card(jsonb, bigint, jsonb, text);
create or replace function public.mg_list_card(p_card jsonb, p_price bigint, p_tags jsonb, p_seller_name text, p_req text default null)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); n int; new_id bigint;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  -- 同一個上架編號重複送來（例如網路斷線後重試），直接回覆上次的結果，不會重複上架
  if p_req is not null then
    select id into new_id from mg_listings where seller_id = me and req_id = p_req;
    if found then return json_build_object('ok', true, 'id', new_id, 'dup', true); end if;
  end if;
  if p_price is null or p_price < 1 or p_price > 999999 then return json_build_object('ok', false, 'error', 'bad_price'); end if;
  if p_card is null or jsonb_typeof(p_card) <> 'object' or p_card->>'m' is null then return json_build_object('ok', false, 'error', 'bad_card'); end if;
  update mg_listings set status = 'expired', closed_at = now() where status = 'open' and expires_at < now();
  select count(*) into n from mg_listings where seller_id = me and status = 'open';
  if n >= 10 then return json_build_object('ok', false, 'error', 'too_many'); end if;
  insert into mg_listings (seller_id, seller_name, card, price, tags, req_id)
    values (me, left(coalesce(p_seller_name, ''), 16), p_card, p_price, coalesce(p_tags, '{}'::jsonb), left(p_req, 40)) returning id into new_id;
  return json_build_object('ok', true, 'id', new_id);
end $body$;

-- 查詢某個上架編號有沒有成功（網路斷線時，用來確認卡有沒有真的上架）
create or replace function public.mg_listing_by_req(p_req text)
returns bigint language sql stable security definer set search_path = public as $body$
  select id from mg_listings where seller_id = auth.uid() and req_id = p_req;
$body$;

-- 5. 購買：一次完成「檢查餘額、扣款、賣家入帳（扣 5%）、標記售出、卡片寄到買家禮物箱」
create or replace function public.mg_buy_listing(p_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); l mg_listings%rowtype; bal bigint; fee bigint; my_name text;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into l from mg_listings where id = p_id for update;
  if not found or l.status <> 'open' then return json_build_object('ok', false, 'error', 'gone'); end if;
  if l.expires_at < now() then
    update mg_listings set status = 'expired', closed_at = now() where id = p_id;
    return json_build_object('ok', false, 'error', 'gone');
  end if;
  if l.seller_id = me then return json_build_object('ok', false, 'error', 'own'); end if;

  insert into mg_wallet (user_id) values (me) on conflict do nothing;
  select stars into bal from mg_wallet where user_id = me for update;
  if bal < l.price then return json_build_object('ok', false, 'error', 'poor', 'need', l.price, 'have', bal); end if;

  fee := floor(l.price * 0.05);
  update mg_wallet set stars = stars - l.price, updated_at = now() where user_id = me;
  insert into mg_wallet (user_id, stars) values (l.seller_id, l.price - fee)
    on conflict (user_id) do update set stars = mg_wallet.stars + (l.price - fee), updated_at = now();
  update mg_listings set status = 'sold', buyer_id = me, closed_at = now() where id = p_id;

  select name into my_name from mg_profiles where id = me;
  insert into mg_gifts (from_id, to_id, from_name, card) values (l.seller_id, me, left('大廳：' || coalesce(l.seller_name, ''), 16), l.card);
  return json_build_object('ok', true, 'price', l.price, 'left', bal - l.price);
end $body$;

-- 6. 下架（卡片退回自己的禮物箱）
create or replace function public.mg_cancel_listing(p_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); l mg_listings%rowtype;
begin
  select * into l from mg_listings where id = p_id for update;
  if not found or l.seller_id <> me or l.status <> 'open' then return json_build_object('ok', false, 'error', 'gone'); end if;
  update mg_listings set status = 'cancelled', closed_at = now() where id = p_id;
  insert into mg_gifts (from_id, to_id, from_name, card) values (me, me, '大廳退回', l.card);
  return json_build_object('ok', true);
end $body$;

-- 7. 過期的商品自動退回（每次有人開大廳就順便處理）
create or replace function public.mg_expire_listings()
returns int language plpgsql security definer set search_path = public as $body$
declare n int := 0; r record;
begin
  for r in select * from mg_listings where status = 'open' and expires_at < now() for update skip locked loop
    update mg_listings set status = 'expired', closed_at = now() where id = r.id;
    insert into mg_gifts (from_id, to_id, from_name, card) values (r.seller_id, r.seller_id, '大廳退回', r.card);
    n := n + 1;
  end loop;
  return n;
end $body$;

-- 8. 測試用：給自己加流星碎片（只有 mg_admins 名單裡的人能用）
create table if not exists public.mg_admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.mg_admins enable row level security;
revoke all on public.mg_admins from authenticated, anon;

create or replace function public.mg_grant_stars(p_amount bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from mg_admins where user_id = me) then return json_build_object('ok', false, 'error', 'not_admin'); end if;
  if p_amount is null or p_amount < 1 or p_amount > 1000000 then return json_build_object('ok', false, 'error', 'bad_amount'); end if;
  insert into mg_wallet (user_id, stars) values (me, p_amount)
    on conflict (user_id) do update set stars = mg_wallet.stars + p_amount, updated_at = now();
  return json_build_object('ok', true, 'stars', (select stars from mg_wallet where user_id = me));
end $body$;

-- 9. 權限
grant execute on function public.mg_my_stars()                              to authenticated;
grant execute on function public.mg_list_card(jsonb, bigint, jsonb, text, text) to authenticated;
grant execute on function public.mg_listing_by_req(text)                    to authenticated;
grant execute on function public.mg_buy_listing(bigint)                     to authenticated;
grant execute on function public.mg_cancel_listing(bigint)                  to authenticated;
grant execute on function public.mg_expire_listings()                       to authenticated;
grant execute on function public.mg_grant_stars(bigint)                     to authenticated;
revoke execute on function public.mg_my_stars(), public.mg_list_card(jsonb, bigint, jsonb, text, text), public.mg_listing_by_req(text), public.mg_buy_listing(bigint), public.mg_cancel_listing(bigint), public.mg_expire_listings(), public.mg_grant_stars(bigint) from anon, public;
