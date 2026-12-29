-- 萬怪之一 · 召喚師天梯（積分天梯、最強戰力、防刷分）
-- 使用方法：先執行過 setup.sql、chat.sql、board.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增欄位、表和函式，不會動到原有的玩家資料與存檔。

-- 0. 清掉之前另一個版本留下的同名函式（如果沒執行過就會自動略過）
drop function if exists public.mg_arena_result(boolean, numeric, text, integer, integer);
drop function if exists public.mg_arena_board();

-- 1. 積分與戰力
alter table public.mg_profiles
  add column if not exists arena_points int not null default 0,
  add column if not exists arena_power  int not null default 0,
  add column if not exists arena_last   timestamptz;
create index if not exists mg_profiles_arena_points on public.mg_profiles (arena_points desc);
create index if not exists mg_profiles_arena_power  on public.mg_profiles (arena_power desc);

-- 2. 對戰紀錄（防刷分用：最近打過誰、今天打了幾場）
create table if not exists public.mg_arena_log (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users on delete cascade,
  opp        text not null,
  win        boolean not null,
  delta      int not null,
  my_power   int not null default 0,
  opp_power  int not null default 0,
  hp         numeric not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists mg_arena_log_user on public.mg_arena_log (user_id, id desc);
alter table public.mg_arena_log enable row level security;
revoke all on public.mg_arena_log from authenticated, anon;

-- 3. 保護：積分、戰力只能經由下面的函式修改（玩家用一般的資料更新改不動）
create or replace function public.mg_arena_guard()
returns trigger language plpgsql as $body$
begin
  if coalesce(current_setting('mg.arena', true), '') <> 'on' then
    new.arena_points := old.arena_points;
    new.arena_power  := old.arena_power;
    new.arena_last   := old.arena_last;
  end if;
  return new;
end $body$;
drop trigger if exists mg_arena_guard_t on public.mg_profiles;
create trigger mg_arena_guard_t before update on public.mg_profiles for each row execute function public.mg_arena_guard();

-- 4. 回報我的防守隊戰力（打開天梯、換防守隊時）
create or replace function public.mg_arena_set_power(p_power int)
returns void language plpgsql security definer set search_path = public as $body$
begin
  if auth.uid() is null then return; end if;
  perform set_config('mg.arena', 'on', true);
  update mg_profiles set arena_power = least(greatest(coalesce(p_power, 0), 0), 3000) where id = auth.uid();
  perform set_config('mg.arena', '', true);
end $body$;

-- 5. 結算一場天梯對戰：加減幾分由伺服器決定
--    勝：滿血 50、75% 以上 30、50%~75% 20、50% 以下 15；對手戰力 ≥ 你的 120% ×1.3、60%~80% ×0.5、不到 60% 不給分
--    敗：依表現扣 10~30（把對手打得越殘扣越少；對手強扣得少，對手弱扣得多）
--    防刷分：兩場至少隔 8 秒、每天最多 100 場、最近 5 場打過的對手不計分
create or replace function public.mg_arena_result(p_win boolean, p_hp numeric, p_enemy_hp numeric, p_opp text, p_power int, p_enemy_power int)
returns json language plpgsql security definer set search_path = public as $body$
declare
  me uuid := auth.uid(); p mg_profiles%rowtype; oid uuid; stored int;
  mpow int; opow int; ratio numeric; hp numeric; ehp numeric; base int; d int; newp int; why text := ''; n_today int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into p from mg_profiles where id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'no_profile'); end if;
  if p_opp is null or p_opp !~ '^(npc:[0-9]{1,4}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$' then return json_build_object('ok', false, 'error', 'bad_opp'); end if;
  if p.arena_last is not null and now() - p.arena_last < interval '8 seconds' then
    return json_build_object('ok', false, 'error', 'too_fast', 'points', p.arena_points);
  end if;
  select count(*) into n_today from mg_arena_log where user_id = me and created_at > now() - interval '1 day';
  if n_today >= 100 then return json_build_object('ok', false, 'error', 'daily_cap', 'points', p.arena_points); end if;
  if exists (select 1 from (select l.opp from mg_arena_log l where l.user_id = me order by l.id desc limit 5) r where r.opp = p_opp) then
    return json_build_object('ok', false, 'error', 'repeat', 'points', p.arena_points);
  end if;

  mpow := least(greatest(coalesce(p_power, 1), 1), 3000);
  opow := least(greatest(coalesce(p_enemy_power, 1), 1), 3000);
  if p_opp !~ '^npc:' then                                   -- 真人對手：戰力不能比伺服器記的更高
    select id, arena_power into oid, stored from mg_profiles where id = p_opp::uuid;
    if oid is null or oid = me then return json_build_object('ok', false, 'error', 'bad_opp'); end if;
    if stored > 0 then opow := least(opow, stored); end if;
  end if;
  ratio := opow::numeric / mpow;
  hp  := least(greatest(coalesce(p_hp, 0), 0), 1);
  ehp := least(greatest(coalesce(p_enemy_hp, 0), 0), 1);

  if p_win then
    base := case when hp >= 0.995 then 50 when hp >= 0.75 then 30 when hp >= 0.5 then 20 else 15 end;
    d := round(base * (case when ratio < 0.6 then 0 when ratio < 0.8 then 0.5 when ratio >= 1.2 then 1.3 else 1 end));
    if ratio < 0.6 then why := 'weak'; end if;
  else
    base := 30 - round(20 * (1 - ehp))::int + floor(random() * 7)::int - 3;
    d := -least(30, greatest(10, round(base * (case when ratio >= 1.2 then 0.7 when ratio < 0.8 then 1.3 else 1 end))::int));
  end if;

  newp := greatest(0, p.arena_points + d);
  perform set_config('mg.arena', 'on', true);
  update mg_profiles set arena_points = newp, arena_power = mpow, arena_last = now() where id = me;
  perform set_config('mg.arena', '', true);
  insert into mg_arena_log (user_id, opp, win, delta, my_power, opp_power, hp) values (me, p_opp, p_win, newp - p.arena_points, mpow, opow, hp);
  delete from mg_arena_log where user_id = me and created_at < now() - interval '3 days';
  return json_build_object('ok', true, 'delta', newp - p.arena_points, 'points', newp, 'why', why);
end $body$;

-- 6. 我的天梯資料
create or replace function public.mg_arena_me()
returns json language sql stable security definer set search_path = public as $body$
  select json_build_object(
    'points', p.arena_points, 'power', p.arena_power,
    'real_above', (select count(*) from mg_profiles q where q.arena_points > p.arena_points),
    'today', (select count(*) from mg_arena_log l where l.user_id = p.id and l.created_at > now() - interval '1 day'),
    'recent', coalesce((select json_agg(r.opp) from (select l.opp from mg_arena_log l where l.user_id = p.id order by l.id desc limit 5) r), '[]'::json))
  from mg_profiles p where p.id = auth.uid();
$body$;

-- 7. 真人召喚師名單：points = 積分前 30、power = 戰力前 30、near = 積分和我接近的 30 位（不含 UID 與登入帳號）
create or replace function public.mg_arena_list(p_mode text, p_points int default 0)
returns table (id uuid, name text, lv int, avatar text, showcase jsonb, seen_ago int, points int, power int)
language sql stable security definer set search_path = public as $body$
  select p.id, p.name, p.lv, p.avatar, p.showcase,
         greatest(0, extract(epoch from (now() - p.last_seen)))::int,
         p.arena_points, p.arena_power
  from mg_profiles p
  where p.arena_power > 0
    and (p_mode <> 'near' or (p.id <> auth.uid() and abs(p.arena_points - coalesce(p_points, 0)) <= 400))
  order by (case when p_mode = 'near' then abs(p.arena_points - coalesce(p_points, 0)) else 0 end) asc,
           (case when p_mode = 'power' then p.arena_power else 0 end) desc,
           p.arena_points desc, p.arena_power desc, p.id
  limit 30;
$body$;

grant execute on function public.mg_arena_set_power(int)                                  to authenticated;
grant execute on function public.mg_arena_result(boolean, numeric, numeric, text, int, int) to authenticated;
grant execute on function public.mg_arena_me()                                             to authenticated;
grant execute on function public.mg_arena_list(text, int)                                  to authenticated;
revoke execute on function public.mg_arena_set_power(int), public.mg_arena_result(boolean, numeric, numeric, text, int, int), public.mg_arena_me(), public.mg_arena_list(text, int) from anon, public;
