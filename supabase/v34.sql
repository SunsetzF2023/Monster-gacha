-- 萬怪之一 · v34
-- 先執行過 arena.sql、events.sql、hall.sql，再整份貼上執行。可以重複執行，不動玩家存檔。

-- 1. 天梯：打比你弱的對手不再減分（比你強 20% 以上仍然 ×1.3）
do $body$
declare src text; fixed text;
begin
  select pg_get_functiondef('public.mg_arena_result(boolean, numeric, numeric, text, int, int)'::regprocedure) into src;
  fixed := replace(src, 'case when ratio < 0.6 then 0 when ratio < 0.8 then 0.5 when ratio >= 1.2 then 1.3 else 1 end', 'case when ratio >= 1.2 then 1.3 else 1 end');
  fixed := replace(fixed, 'if ratio < 0.6 then why := ''weak''; end if;', '');
  if fixed <> src then execute fixed; raise notice '天梯：已移除減分'; else raise notice '天梯：已經改過了'; end if;
end $body$;

-- 2. 限時試煉 v2：不消耗卡包，比「本期戰勝幾位對手」；玩家的試煉隊伍存在伺服器，讓別人也能挑戰
alter table public.mg_trial_best add column if not exists wins int not null default 0;
alter table public.mg_trial_best add column if not exists team jsonb;
create table if not exists public.mg_trial_beat (
  user_id uuid not null references auth.users on delete cascade,
  season  int  not null,
  opp     text not null,
  at      timestamptz not null default now(),
  primary key (user_id, season, opp)
);
alter table public.mg_trial_beat enable row level security;
revoke all on public.mg_trial_beat from authenticated, anon;
drop function if exists public.mg_trial_submit(int, int);
drop function if exists public.mg_trial_board(int);

create or replace function public.mg_trial_team(p_team jsonb, p_power int)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); s int := mg_season(3);
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_team is null or jsonb_typeof(p_team) <> 'array' or jsonb_array_length(p_team) > 3 or octet_length(p_team::text) > 1200 then return json_build_object('ok', false, 'error', 'bad_team'); end if;
  insert into mg_trial_best (user_id, season, team, power, at) values (me, s, p_team, least(greatest(coalesce(p_power, 0), 0), 3000), now())
    on conflict (user_id, season) do update set team = excluded.team, power = excluded.power;
  return json_build_object('ok', true);
end $body$;

create or replace function public.mg_trial_win(p_opp text, p_team jsonb, p_power int)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); s int := mg_season(3); cur mg_trial_best%rowtype; n int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_opp is null or p_opp !~ '^(npc:[0-9]{1,4}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' or p_opp = me::text then return json_build_object('ok', false, 'error', 'bad_opp'); end if;
  if p_team is not null and (jsonb_typeof(p_team) <> 'array' or octet_length(p_team::text) > 1200) then p_team := null; end if;
  select * into cur from mg_trial_best where user_id = me and season = s;
  if found and cur.at is not null and now() - cur.at < interval '3 seconds' and cur.wins > 0 then return json_build_object('ok', false, 'error', 'too_fast'); end if;
  insert into mg_trial_beat (user_id, season, opp) values (me, s, p_opp) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return json_build_object('ok', false, 'error', 'repeat'); end if;
  insert into mg_trial_best (user_id, season, wins, team, power, at) values (me, s, 1, p_team, least(greatest(coalesce(p_power, 0), 0), 3000), now())
    on conflict (user_id, season) do update set wins = mg_trial_best.wins + 1, team = coalesce(excluded.team, mg_trial_best.team), power = excluded.power, at = now();
  return json_build_object('ok', true);
end $body$;

create or replace function public.mg_trial_board(p_season int)
returns table (id uuid, name text, lv int, avatar text, wins int, power int, team jsonb, me boolean)
language sql stable security definer set search_path = public as $body$
  select p.id, p.name, p.lv, p.avatar, t.wins, t.power, t.team, t.user_id = auth.uid()
  from mg_trial_best t join mg_profiles p on p.id = t.user_id
  where t.season = coalesce(p_season, mg_season(3))
  order by t.wins desc, t.at asc limit 50;
$body$;

-- 3. 戰團戰：也可以挑戰人機戰團的成員（npc:編號）
alter table public.mg_guild_members add column if not exists war_t text[] not null default '{}';
create or replace function public.mg_gwar_hit2(p_target text, p_win boolean)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; tg bigint; pts int;
begin
  select * into m from mg_guild_members where user_id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  if p_target ~ '^npc:[0-9]{1,4}$' then null;
  elsif p_target ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select guild_id into tg from mg_guild_members where user_id = p_target::uuid;
    if tg is null or tg = m.guild_id then return json_build_object('ok', false, 'error', 'bad_target'); end if;
  else return json_build_object('ok', false, 'error', 'bad_target'); end if;
  if m.war_day is distinct from current_date then m.war_hits := 0; m.war_t := '{}'; end if;
  if m.war_hits >= 5 then return json_build_object('ok', false, 'error', 'daily_cap'); end if;
  if p_target = any(m.war_t) then return json_build_object('ok', false, 'error', 'repeat'); end if;
  pts := case when p_win then 10 else 2 end;
  update mg_guild_members set war_day = current_date, war_hits = m.war_hits + 1, war_t = array_append(m.war_t, p_target) where user_id = me;
  perform mg_guild_add_week(m.guild_id, pts, 0, 0);
  perform mg_member_add_week(me, case when p_win then 5 else 1 end);
  return json_build_object('ok', true, 'pts', pts, 'left', 4 - m.war_hits);
end $body$;

-- 4. 大廳：向人機召喚師買卡（扣流星碎片；同一件商品每人只能買一次）
create table if not exists public.mg_npc_buys (
  user_id uuid not null references auth.users on delete cascade,
  key     text not null,
  price   bigint not null,
  at      timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.mg_npc_buys enable row level security;
revoke all on public.mg_npc_buys from authenticated, anon;
create or replace function public.mg_buy_npc(p_key text, p_price bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); bal bigint; n int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_key is null or p_key !~ '^npc-[0-9]{1,9}-[0-9]{1,3}$' or p_price is null or p_price < 1 or p_price > 10000000 then return json_build_object('ok', false, 'error', 'bad'); end if;
  insert into mg_wallet (user_id) values (me) on conflict do nothing;
  select stars into bal from mg_wallet where user_id = me for update;
  if bal < p_price then return json_build_object('ok', false, 'error', 'poor', 'need', p_price, 'have', bal); end if;
  insert into mg_npc_buys (user_id, key, price) values (me, p_key, p_price) on conflict do nothing;
  get diagnostics n = row_count;
  if n = 0 then return json_build_object('ok', false, 'error', 'gone'); end if;
  update mg_wallet set stars = stars - p_price, updated_at = now() where user_id = me;
  return json_build_object('ok', true, 'left', bal - p_price);
end $body$;

grant execute on function public.mg_trial_team(jsonb, int)        to authenticated;
grant execute on function public.mg_trial_win(text, jsonb, int)   to authenticated;
grant execute on function public.mg_trial_board(int)              to authenticated;
grant execute on function public.mg_gwar_hit2(text, boolean)      to authenticated;
grant execute on function public.mg_buy_npc(text, bigint)         to authenticated;
revoke execute on function public.mg_trial_team(jsonb, int), public.mg_trial_win(text, jsonb, int), public.mg_trial_board(int),
  public.mg_gwar_hit2(text, boolean), public.mg_buy_npc(text, bigint) from anon, public;
