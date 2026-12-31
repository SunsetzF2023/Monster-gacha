-- =========================================================
-- 萬怪之一 · 伺服器權威背包、防複製贈送/交易、防作弊天梯（Phase 2 基礎架構）
-- 執行順序：在 setup.sql / hall.sql / arena.sql 之後於 Supabase SQL Editor 執行
-- =========================================================

-- 1. 伺服器權威卡牌背包（只有伺服器 RPC 可寫入，玩家只能讀取自己的卡）
create table if not exists public.mg_cards (
  id                   uuid primary key default gen_random_uuid(),
  owner_id             uuid not null references auth.users on delete cascade,
  monster_id           text not null,
  variant_id           text not null default 'base',
  seed                 bigint not null,
  card_no              text not null,
  locked_listing_id    bigint,
  created_at           timestamptz not null default now()
);
create index if not exists mg_cards_owner on public.mg_cards (owner_id, created_at desc);

alter table public.mg_cards enable row level security;
drop policy if exists "cards: read own" on public.mg_cards;
create policy "cards: read own" on public.mg_cards for select to authenticated
  using (owner_id = auth.uid());

-- 2. 封鎖不安全的直接 INSERT mg_gifts（防止玩家憑空偽造或複製卡片）
drop policy if exists "gifts: send to friend" on public.mg_gifts;

-- 改用伺服器驗證的贈送 RPC：必須真的擁有該卡片且未被上架鎖定，才能送出
create or replace function public.mg_send_gift_v2(p_to_id uuid, p_card_id uuid)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  c public.mg_cards%rowtype;
  my_name text;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_to_id = me then return json_build_object('ok', false, 'error', 'self'); end if;
  if not exists (select 1 from public.mg_friends where user_id = me and friend_id = p_to_id) then
    return json_build_object('ok', false, 'error', 'not_friend');
  end if;

  select * into c from public.mg_cards where id = p_card_id and owner_id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'not_owner'); end if;
  if c.locked_listing_id is not null then return json_build_object('ok', false, 'error', 'locked'); end if;

  delete from public.mg_cards where id = c.id;
  select name into my_name from public.mg_profiles where id = me;

  insert into public.mg_gifts (from_id, to_id, from_name, card)
  values (
    me,
    p_to_id,
    left(coalesce(my_name, '召喚師'), 16),
    jsonb_build_object('m', c.monster_id, 'v', c.variant_id, 's', c.seed, 'n', c.card_no)
  );
  return json_build_object('ok', true);
end $body$;
grant execute on function public.mg_send_gift_v2(uuid, uuid) to authenticated;

-- 3. 伺服器驗證的領取禮物（同時寫入 mg_cards，防止重複領取）
create or replace function public.mg_claim_gift_v2(gift_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  g public.mg_gifts%rowtype;
  new_id uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into g from public.mg_gifts where id = gift_id and to_id = me and claimed_at is null for update;
  if not found then return json_build_object('ok', false, 'error', 'gone'); end if;

  update public.mg_gifts set claimed_at = now() where id = g.id;
  insert into public.mg_cards (owner_id, monster_id, variant_id, seed, card_no)
  values (
    me,
    g.card->>'m',
    coalesce(g.card->>'v', 'base'),
    coalesce((g.card->>'s')::bigint, (random() * 4294967295)::bigint),
    coalesce(g.card->>'n', lpad((floor(random() * 9000000000) + 1000000000)::bigint::text, 10, '0'))
  )
  returning id into new_id;

  return json_build_object('ok', true, 'card_id', new_id, 'card', g.card);
end $body$;
grant execute on function public.mg_claim_gift_v2(bigint) to authenticated;

-- 4. 伺服器驗證的大廳上架（鎖定 mg_cards 實體，禁止前端傳假卡上架）
create or replace function public.mg_list_card_v2(p_card_id uuid, p_price bigint, p_tags jsonb, p_req text default null)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  c public.mg_cards%rowtype;
  my_name text;
  n int;
  new_id bigint;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_price is null or p_price < 1 or p_price > 10000000 then return json_build_object('ok', false, 'error', 'bad_price'); end if;

  if p_req is not null then
    select id into new_id from public.mg_listings where seller_id = me and req_id = p_req;
    if found then return json_build_object('ok', true, 'id', new_id, 'dedup', true); end if;
  end if;

  select count(*) into n from public.mg_listings where seller_id = me and status = 'open';
  if n >= 10 then return json_build_object('ok', false, 'error', 'limit'); end if;

  select * into c from public.mg_cards where id = p_card_id and owner_id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'not_owner'); end if;
  if c.locked_listing_id is not null then return json_build_object('ok', false, 'error', 'locked'); end if;

  select name into my_name from public.mg_profiles where id = me;
  insert into public.mg_listings (seller_id, seller_name, card, price, tags, req_id)
  values (
    me,
    left(coalesce(my_name, '召喚師'), 16),
    jsonb_build_object('m', c.monster_id, 'v', c.variant_id, 's', c.seed, 'n', c.card_no, 'cid', c.id),
    p_price,
    coalesce(p_tags, '{}'::jsonb),
    p_req
  )
  returning id into new_id;

  update public.mg_cards set locked_listing_id = new_id where id = c.id;
  return json_build_object('ok', true, 'id', new_id);
end $body$;
grant execute on function public.mg_list_card_v2(uuid, bigint, jsonb, text) to authenticated;
