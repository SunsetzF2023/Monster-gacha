-- =========================================================
-- 萬怪之一 · Phase 2 伺服器權威抽卡種子、熔煉、交易結算與天梯校驗
-- 請在執行過 server_authoritative.sql 後於 Supabase SQL Editor 執行
-- =========================================================

-- 1. 伺服器列出我的所有卡牌（登入同步用）
create or replace function public.mg_my_cards()
returns json language sql stable security definer set search_path = public as $body$
  select coalesce(json_agg(json_build_object(
    'cid', id, 'm', monster_id, 'v', variant_id, 'sd', seed, 'no', card_no, 'locked', locked_listing_id is not null
  ) order by created_at asc), '[]'::json)
  from public.mg_cards
  where owner_id = auth.uid();
$body$;
grant execute on function public.mg_my_cards() to authenticated;

-- 2. 舊玩家首次升級遷移：只有當 mg_cards 為空時，匯入現有存檔卡片并回傳伺服器 UUID 映射
create or replace function public.mg_sync_cards_init(p_cards jsonb)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  cnt int;
  r jsonb;
  new_id uuid;
  out_map jsonb := '{}'::jsonb;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select count(*) into cnt from public.mg_cards where owner_id = me;
  if cnt > 0 then
    return json_build_object('ok', true, 'already', true);
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_cards, '[]'::jsonb)) limit 5000 loop
    insert into public.mg_cards (owner_id, monster_id, variant_id, seed, card_no)
    values (
      me,
      r->>'m',
      coalesce(r->>'v', 'base'),
      coalesce((r->>'sd')::bigint, (floor(random() * 4294967295))::bigint),
      coalesce(r->>'no', lpad((floor(random() * 9000000000) + 1000000000)::bigint::text, 10, '0'))
    )
    returning id into new_id;
    if r ? 'u' then
      out_map := out_map || jsonb_build_object(r->>'u', new_id);
    end if;
  end loop;

  return json_build_object('ok', true, 'map', out_map);
end $body$;
grant execute on function public.mg_sync_cards_init(jsonb) to authenticated;

-- 3. 伺服器鑄造新抽到的卡片：種子 (seed) 與編號 (card_no) 由伺服器隨機生成，防止前端偽造滿個體值
create or replace function public.mg_mint_cards(p_cards jsonb)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  r jsonb;
  new_id uuid;
  sd bigint;
  cno text;
  res jsonb := '[]'::jsonb;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if jsonb_array_length(coalesce(p_cards, '[]'::jsonb)) > 300 then
    return json_build_object('ok', false, 'error', 'too_many');
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_cards, '[]'::jsonb)) loop
    sd := (floor(random() * 4294967295))::bigint;
    cno := lpad((floor(random() * 9000000000) + 1000000000)::bigint::text, 10, '0');
    insert into public.mg_cards (owner_id, monster_id, variant_id, seed, card_no)
    values (me, r->>'m', coalesce(r->>'v', 'base'), sd, cno)
    returning id into new_id;
    res := res || jsonb_build_object('u', r->'u', 'cid', new_id, 'sd', sd, 'no', cno);
  end loop;

  return json_build_object('ok', true, 'cards', res);
end $body$;
grant execute on function public.mg_mint_cards(jsonb) to authenticated;

-- 4. 伺服器刪除已熔煉的卡片（未鎖定且屬於自己）
create or replace function public.mg_smelt_cards(p_card_ids uuid[])
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  del_cnt int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  delete from public.mg_cards
  where owner_id = me and id = any(p_card_ids) and locked_listing_id is null;
  get diagnostics del_cnt = row_count;
  return json_build_object('ok', true, 'deleted', del_cnt);
end $body$;
grant execute on function public.mg_smelt_cards(uuid[]) to authenticated;

-- 5. 伺服器驗證購買大廳商品：轉移流星碎片並把卡片寄到買家禮物箱（原鎖定記錄清除）
create or replace function public.mg_buy_listing_v2(p_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  l public.mg_listings%rowtype;
  bal bigint;
  fee bigint;
  cid uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into l from public.mg_listings where id = p_id for update;
  if not found or l.status <> 'open' or l.expires_at < now() then
    return json_build_object('ok', false, 'error', 'gone');
  end if;
  if l.seller_id = me then return json_build_object('ok', false, 'error', 'own'); end if;

  select stars into bal from public.mg_wallet where user_id = me for update;
  bal := coalesce(bal, 0);
  if bal < l.price then
    return json_build_object('ok', false, 'error', 'poor', 'need', l.price, 'have', bal);
  end if;

  fee := floor(l.price * 0.05);
  update public.mg_wallet set stars = stars - l.price, updated_at = now() where user_id = me;
  insert into public.mg_wallet (user_id, stars) values (l.seller_id, l.price - fee)
    on conflict (user_id) do update set stars = mg_wallet.stars + (l.price - fee), updated_at = now();
  update public.mg_listings set status = 'sold', buyer_id = me, closed_at = now() where id = p_id;

  if l.card ? 'cid' then
    cid := (l.card->>'cid')::uuid;
    delete from public.mg_cards where id = cid and locked_listing_id = p_id;
  end if;

  insert into public.mg_gifts (from_id, to_id, from_name, card)
  values (l.seller_id, me, left('大廳：' || coalesce(l.seller_name, ''), 16), l.card);

  return json_build_object('ok', true, 'price', l.price, 'left', bal - l.price);
end $body$;
grant execute on function public.mg_buy_listing_v2(bigint) to authenticated;

-- 6. 伺服器驗證下架：解鎖並刪除原鎖定卡，退回禮物箱（領取時重新寫入 mg_cards）
create or replace function public.mg_cancel_listing_v2(p_id bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  l public.mg_listings%rowtype;
  cid uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into l from public.mg_listings where id = p_id for update;
  if not found or l.seller_id <> me or l.status <> 'open' then
    return json_build_object('ok', false, 'error', 'gone');
  end if;

  update public.mg_listings set status = 'cancelled', closed_at = now() where id = p_id;
  if l.card ? 'cid' then
    cid := (l.card->>'cid')::uuid;
    delete from public.mg_cards where id = cid and locked_listing_id = p_id;
  end if;
  insert into public.mg_gifts (from_id, to_id, from_name, card) values (me, me, '大廳退回', l.card);
  return json_build_object('ok', true);
end $body$;
grant execute on function public.mg_cancel_listing_v2(bigint) to authenticated;

-- 7. 伺服器驗證天梯防守隊戰力：必須提供真實擁有的 mg_cards UUID
create or replace function public.mg_arena_set_team_v2(p_card_ids uuid[], p_power int)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid();
  owned_cnt int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if coalesce(array_length(p_card_ids, 1), 0) < 1 or array_length(p_card_ids, 1) > 3 then
    return json_build_object('ok', false, 'error', 'bad_team');
  end if;
  select count(*) into owned_cnt from public.mg_cards
  where owner_id = me and id = any(p_card_ids) and locked_listing_id is null;
  if owned_cnt <> array_length(p_card_ids, 1) then
    return json_build_object('ok', false, 'error', 'not_owner');
  end if;

  perform public.mg_arena_set_power(p_power);
  return json_build_object('ok', true);
end $body$;
grant execute on function public.mg_arena_set_team_v2(uuid[], int) to authenticated;
