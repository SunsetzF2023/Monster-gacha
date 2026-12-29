-- 萬怪之一 · 試煉大賽、混沌入侵、開包爭鋒、戰團（v33）
-- 使用方法：先執行過 setup.sql、chat.sql、arena.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增表和函式，不會動到原有的玩家資料與存檔。
--
-- 這份只負責「大家要一起看的東西」：排行榜、戰團成員、戰團經驗、戰團戰積分。
-- 卡包獎勵、消耗的卡包（體力）都在玩家自己的存檔裡處理，和開包、市場一樣。

-- =========================================================
-- 共用：目前的賽季編號（和遊戲裡 Date.now() 算法一致）
--   試煉：每 3 天一期；混沌入侵、開包爭鋒、戰團週：每 7 天一期
-- =========================================================
create or replace function public.mg_season(p_days int)
returns int language sql stable as $body$
  select floor(extract(epoch from now()) / (86400 * p_days))::int;
$body$;

-- =========================================================
-- 1. 限時試煉大賽：每期最佳層數
-- =========================================================
create table if not exists public.mg_trial_best (
  user_id uuid not null references auth.users on delete cascade,
  season  int  not null,
  stage   int  not null default 0,
  power   int  not null default 0,
  at      timestamptz not null default now(),
  primary key (user_id, season)
);
create index if not exists mg_trial_best_rank on public.mg_trial_best (season, stage desc, at);
alter table public.mg_trial_best enable row level security;
revoke all on public.mg_trial_best from authenticated, anon;

create or replace function public.mg_trial_submit(p_stage int, p_power int)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); s int := mg_season(3); cur mg_trial_best%rowtype;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_stage is null or p_stage < 1 or p_stage > 500 then return json_build_object('ok', false, 'error', 'bad_stage'); end if;
  select * into cur from mg_trial_best where user_id = me and season = s;
  if found and now() - cur.at < interval '3 seconds' then return json_build_object('ok', false, 'error', 'too_fast'); end if;
  if found and p_stage > cur.stage + 1 then return json_build_object('ok', false, 'error', 'skip'); end if;      -- 一次只能往上一層
  if not found and p_stage > 1 then return json_build_object('ok', false, 'error', 'skip'); end if;
  insert into mg_trial_best (user_id, season, stage, power, at) values (me, s, p_stage, least(greatest(coalesce(p_power, 0), 0), 3000), now())
    on conflict (user_id, season) do update set stage = greatest(mg_trial_best.stage, excluded.stage), power = excluded.power, at = now();
  return json_build_object('ok', true, 'season', s);
end $body$;

create or replace function public.mg_trial_board(p_season int)
returns table (id uuid, name text, lv int, avatar text, stage int, power int, me boolean)
language sql stable security definer set search_path = public as $body$
  select p.id, p.name, p.lv, p.avatar, t.stage, t.power, t.user_id = auth.uid()
  from mg_trial_best t join mg_profiles p on p.id = t.user_id
  where t.season = coalesce(p_season, mg_season(3))
  order by t.stage desc, t.at asc limit 50;
$body$;

-- =========================================================
-- 2. 戰團
-- =========================================================
create table if not exists public.mg_guilds (
  id         bigint generated always as identity primary key,
  name       text not null unique check (char_length(btrim(name)) between 2 and 12),
  badge      text not null default 'g1' check (badge ~ '^g[0-9]{1,2}$'),
  notice     text not null default '' check (char_length(notice) <= 120),
  exp        int  not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.mg_guild_members (
  user_id     uuid primary key references auth.users on delete cascade,
  guild_id    bigint not null references public.mg_guilds on delete cascade,
  role        text not null default 'member' check (role in ('leader', 'elite', 'member')),
  contrib     int  not null default 0,
  build_day   date,
  builds      text[] not null default '{}',
  war_day     date,
  war_hits    int  not null default 0,
  war_targets uuid[] not null default '{}',
  joined_at   timestamptz not null default now()
);
create index if not exists mg_guild_members_g on public.mg_guild_members (guild_id);
create table if not exists public.mg_guild_week (
  guild_id  bigint not null references public.mg_guilds on delete cascade,
  week      int not null,
  war_pts   int not null default 0,
  chaos_dmg bigint not null default 0,
  builds    int not null default 0,
  primary key (guild_id, week)
);
create table if not exists public.mg_member_week (
  user_id uuid not null references auth.users on delete cascade,
  week    int not null,
  contrib int not null default 0,
  primary key (user_id, week)
);
alter table public.mg_guilds        enable row level security;
alter table public.mg_guild_members enable row level security;
alter table public.mg_guild_week    enable row level security;
alter table public.mg_member_week   enable row level security;
revoke all on public.mg_guilds, public.mg_guild_members, public.mg_guild_week, public.mg_member_week from authenticated, anon;

-- 戰團等級：經驗 → 等級（最高 30），人數上限 20 + 等級
create or replace function public.mg_guild_lv(p_exp int)
returns int language sql immutable as $body$ select least(30, 1 + floor(sqrt(greatest(p_exp, 0) / 150.0))::int); $body$;

create or replace function public.mg_guild_add_week(p_gid bigint, p_war int, p_dmg bigint, p_builds int)
returns void language sql security definer set search_path = public as $body$
  insert into mg_guild_week (guild_id, week, war_pts, chaos_dmg, builds) values (p_gid, mg_season(7), p_war, p_dmg, p_builds)
  on conflict (guild_id, week) do update set war_pts = mg_guild_week.war_pts + p_war, chaos_dmg = mg_guild_week.chaos_dmg + p_dmg, builds = mg_guild_week.builds + p_builds;
$body$;
create or replace function public.mg_member_add_week(p_uid uuid, p_c int)
returns void language sql security definer set search_path = public as $body$
  insert into mg_member_week (user_id, week, contrib) values (p_uid, mg_season(7), p_c)
  on conflict (user_id, week) do update set contrib = mg_member_week.contrib + p_c;
  update mg_guild_members set contrib = contrib + p_c where user_id = p_uid;
$body$;

-- 建立戰團（自己會成為戰團長）
create or replace function public.mg_guild_create(p_name text, p_badge text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); gid bigint; nm text := btrim(coalesce(p_name, ''));
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if exists (select 1 from mg_guild_members where user_id = me) then return json_build_object('ok', false, 'error', 'in_guild'); end if;
  if char_length(nm) < 2 or char_length(nm) > 12 then return json_build_object('ok', false, 'error', 'bad_name'); end if;
  if exists (select 1 from mg_guilds where lower(name) = lower(nm)) then return json_build_object('ok', false, 'error', 'name_taken'); end if;
  insert into mg_guilds (name, badge) values (nm, case when p_badge ~ '^g[0-9]{1,2}$' then p_badge else 'g1' end) returning id into gid;
  insert into mg_guild_members (user_id, guild_id, role) values (me, gid, 'leader');
  return json_build_object('ok', true, 'id', gid);
end $body$;

create or replace function public.mg_guild_join(p_gid bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); g mg_guilds%rowtype; n int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if exists (select 1 from mg_guild_members where user_id = me) then return json_build_object('ok', false, 'error', 'in_guild'); end if;
  select * into g from mg_guilds where id = p_gid for update;
  if not found then return json_build_object('ok', false, 'error', 'not_found'); end if;
  select count(*) into n from mg_guild_members where guild_id = p_gid;
  if n >= 20 + mg_guild_lv(g.exp) then return json_build_object('ok', false, 'error', 'full'); end if;
  insert into mg_guild_members (user_id, guild_id, role) values (me, p_gid, 'member');
  return json_build_object('ok', true);
end $body$;

-- 離開：戰團長要先轉讓；只剩自己時，戰團解散
create or replace function public.mg_guild_leave()
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; n int;
begin
  select * into m from mg_guild_members where user_id = me;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  select count(*) into n from mg_guild_members where guild_id = m.guild_id;
  if m.role = 'leader' and n > 1 then return json_build_object('ok', false, 'error', 'leader_must_transfer'); end if;
  delete from mg_guild_members where user_id = me;
  if n <= 1 then delete from mg_guilds where id = m.guild_id; end if;
  return json_build_object('ok', true, 'dissolved', n <= 1);
end $body$;

-- 管理：kick 踢出、elite 升為尖兵、member 降為士卒、leader 轉讓戰團長、notice 修改公告
create or replace function public.mg_guild_manage(p_action text, p_target uuid, p_text text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; t mg_guild_members%rowtype; ne int;
begin
  select * into m from mg_guild_members where user_id = me;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  if p_action = 'notice' then
    if m.role not in ('leader', 'elite') then return json_build_object('ok', false, 'error', 'no_right'); end if;
    update mg_guilds set notice = left(coalesce(p_text, ''), 120) where id = m.guild_id;
    return json_build_object('ok', true);
  end if;
  select * into t from mg_guild_members where user_id = p_target and guild_id = m.guild_id;
  if not found or p_target = me then return json_build_object('ok', false, 'error', 'bad_target'); end if;
  if p_action = 'kick' then
    if not (m.role = 'leader' or (m.role = 'elite' and t.role = 'member')) then return json_build_object('ok', false, 'error', 'no_right'); end if;
    delete from mg_guild_members where user_id = p_target;
  elsif p_action = 'elite' then
    if m.role <> 'leader' then return json_build_object('ok', false, 'error', 'no_right'); end if;
    select count(*) into ne from mg_guild_members where guild_id = m.guild_id and role = 'elite';
    if ne >= 5 then return json_build_object('ok', false, 'error', 'elite_full'); end if;
    update mg_guild_members set role = 'elite' where user_id = p_target;
  elsif p_action = 'member' then
    if m.role <> 'leader' then return json_build_object('ok', false, 'error', 'no_right'); end if;
    update mg_guild_members set role = 'member' where user_id = p_target;
  elsif p_action = 'leader' then
    if m.role <> 'leader' then return json_build_object('ok', false, 'error', 'no_right'); end if;
    update mg_guild_members set role = 'elite' where user_id = me;
    update mg_guild_members set role = 'leader' where user_id = p_target;
  else return json_build_object('ok', false, 'error', 'bad_action'); end if;
  return json_build_object('ok', true);
end $body$;

-- 每日建設：dust（碎片）、pack（卡包）各一次；消耗由遊戲扣除
create or replace function public.mg_guild_build(p_kind text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; e int; c int;
begin
  select * into m from mg_guild_members where user_id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  if p_kind not in ('dust', 'pack') then return json_build_object('ok', false, 'error', 'bad_kind'); end if;
  if m.build_day is distinct from current_date then m.builds := '{}'; end if;
  if p_kind = any(m.builds) then return json_build_object('ok', false, 'error', 'done_today'); end if;
  e := case when p_kind = 'dust' then 100 else 80 end; c := case when p_kind = 'dust' then 10 else 8 end;
  update mg_guild_members set build_day = current_date, builds = array_append(m.builds, p_kind) where user_id = me;
  update mg_guilds set exp = exp + e where id = m.guild_id;
  perform mg_member_add_week(me, c);
  perform mg_guild_add_week(m.guild_id, 0, 0, 1);
  return json_build_object('ok', true, 'exp', e, 'contrib', c);
end $body$;

-- 我的戰團：資料、成員、本週進度
create or replace function public.mg_guild_me()
returns json language plpgsql stable security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; g mg_guilds%rowtype; wk int := mg_season(7);
begin
  select * into m from mg_guild_members where user_id = me;
  if not found then return json_build_object('ok', true, 'guild', null); end if;
  select * into g from mg_guilds where id = m.guild_id;
  return json_build_object('ok', true, 'week', wk,
    'guild', json_build_object('id', g.id, 'name', g.name, 'badge', g.badge, 'notice', g.notice, 'exp', g.exp, 'lv', mg_guild_lv(g.exp),
      'cap', 20 + mg_guild_lv(g.exp)),
    'my', json_build_object('role', m.role, 'contrib', m.contrib,
      'builds', case when m.build_day = current_date then m.builds else '{}'::text[] end,
      'war_hits', case when m.war_day = current_date then m.war_hits else 0 end),
    'week_stat', coalesce((select json_build_object('war_pts', w.war_pts, 'chaos_dmg', w.chaos_dmg, 'builds', w.builds) from mg_guild_week w where w.guild_id = g.id and w.week = wk),
                          json_build_object('war_pts', 0, 'chaos_dmg', 0, 'builds', 0)),
    'members', (select json_agg(json_build_object('id', p.id, 'uid', p.uid, 'name', p.name, 'lv', p.lv, 'avatar', p.avatar, 'power', p.arena_power,
                  'role', x.role, 'contrib', x.contrib, 'week', coalesce(mw.contrib, 0),
                  'seen_ago', greatest(0, extract(epoch from (now() - p.last_seen)))::int)
                order by case x.role when 'leader' then 0 when 'elite' then 1 else 2 end, coalesce(mw.contrib, 0) desc, x.contrib desc)
                from mg_guild_members x join mg_profiles p on p.id = x.user_id
                left join mg_member_week mw on mw.user_id = x.user_id and mw.week = wk
                where x.guild_id = g.id));
end $body$;

-- 搜尋／列出戰團（含本週戰團戰積分與混沌傷害）
create or replace function public.mg_guild_list(p_q text)
returns table (id bigint, name text, badge text, notice text, lv int, members int, cap int, war_pts int, chaos_dmg bigint)
language sql stable security definer set search_path = public as $body$
  select g.id, g.name, g.badge, g.notice, mg_guild_lv(g.exp),
         (select count(*)::int from mg_guild_members m where m.guild_id = g.id), 20 + mg_guild_lv(g.exp),
         coalesce(w.war_pts, 0), coalesce(w.chaos_dmg, 0)
  from mg_guilds g left join mg_guild_week w on w.guild_id = g.id and w.week = mg_season(7)
  where coalesce(p_q, '') = '' or g.name ilike '%' || p_q || '%'
  order by coalesce(w.war_pts, 0) desc, g.exp desc limit 30;
$body$;

-- 戰團戰：可以攻打的其他戰團成員（隨機 8 位）
create or replace function public.mg_gwar_targets()
returns table (id uuid, name text, lv int, avatar text, showcase jsonb, power int, guild text, badge text)
language sql stable security definer set search_path = public as $body$
  select p.id, p.name, p.lv, p.avatar, p.showcase, p.arena_power, g.name, g.badge
  from mg_guild_members x join mg_profiles p on p.id = x.user_id join mg_guilds g on g.id = x.guild_id
  where x.guild_id <> coalesce((select guild_id from mg_guild_members where user_id = auth.uid()), -1)
    and p.arena_power > 0
  order by random() limit 8;
$body$;

-- 戰團戰結算：每天 5 次、同一個對手每天一次；勝 +10、敗 +2（參與分）
create or replace function public.mg_gwar_hit(p_target uuid, p_win boolean)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; tg bigint; pts int;
begin
  select * into m from mg_guild_members where user_id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  select guild_id into tg from mg_guild_members where user_id = p_target;
  if tg is null or tg = m.guild_id then return json_build_object('ok', false, 'error', 'bad_target'); end if;
  if m.war_day is distinct from current_date then m.war_hits := 0; m.war_targets := '{}'; end if;
  if m.war_hits >= 5 then return json_build_object('ok', false, 'error', 'daily_cap'); end if;
  if p_target = any(m.war_targets) then return json_build_object('ok', false, 'error', 'repeat'); end if;
  pts := case when p_win then 10 else 2 end;
  update mg_guild_members set war_day = current_date, war_hits = m.war_hits + 1, war_targets = array_append(m.war_targets, p_target) where user_id = me;
  perform mg_guild_add_week(m.guild_id, pts, 0, 0);
  perform mg_member_add_week(me, case when p_win then 5 else 1 end);
  return json_build_object('ok', true, 'pts', pts, 'left', 4 - m.war_hits);
end $body$;

-- =========================================================
-- 3. 混沌入侵：每週全服一起打，累積傷害
-- =========================================================
create table if not exists public.mg_chaos (
  user_id  uuid not null references auth.users on delete cascade,
  week     int not null,
  dmg      bigint not null default 0,
  hits     int not null default 0,
  day      date,
  day_hits int not null default 0,
  last     timestamptz,
  primary key (user_id, week)
);
alter table public.mg_chaos enable row level security;
revoke all on public.mg_chaos from authenticated, anon;

create or replace function public.mg_chaos_hit(p_dmg bigint)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); wk int := mg_season(7); c mg_chaos%rowtype; d bigint := least(greatest(coalesce(p_dmg, 0), 0), 60000); gid bigint;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  insert into mg_chaos (user_id, week) values (me, wk) on conflict do nothing;
  select * into c from mg_chaos where user_id = me and week = wk for update;
  if c.day is distinct from current_date then c.day_hits := 0; end if;
  if c.day_hits >= 5 then return json_build_object('ok', false, 'error', 'daily_cap'); end if;
  if c.last is not null and now() - c.last < interval '3 seconds' then return json_build_object('ok', false, 'error', 'too_fast'); end if;
  update mg_chaos set dmg = dmg + d, hits = hits + 1, day = current_date, day_hits = c.day_hits + 1, last = now() where user_id = me and week = wk;
  select guild_id into gid from mg_guild_members where user_id = me;
  if gid is not null then perform mg_guild_add_week(gid, 0, d, 0); perform mg_member_add_week(me, greatest(1, (d / 2000)::int)); end if;
  return json_build_object('ok', true, 'dmg', c.dmg + d, 'left', 4 - c.day_hits);
end $body$;

create or replace function public.mg_chaos_board(p_week int)
returns json language sql stable security definer set search_path = public as $body$
  select json_build_object(
    'total', coalesce((select sum(dmg) from mg_chaos where week = coalesce(p_week, mg_season(7))), 0),
    'players', coalesce((select json_agg(r) from (select p.id, p.name, p.lv, p.avatar, c.dmg, c.user_id = auth.uid() as me
                         from mg_chaos c join mg_profiles p on p.id = c.user_id where c.week = coalesce(p_week, mg_season(7)) order by c.dmg desc limit 30) r), '[]'::json),
    'guilds', coalesce((select json_agg(r) from (select g.id, g.name, g.badge, w.chaos_dmg as dmg from mg_guild_week w join mg_guilds g on g.id = w.guild_id
                        where w.week = coalesce(p_week, mg_season(7)) and w.chaos_dmg > 0 order by w.chaos_dmg desc limit 20) r), '[]'::json),
    'me', (select json_build_object('dmg', c.dmg, 'today', case when c.day = current_date then c.day_hits else 0 end)
           from mg_chaos c where c.user_id = auth.uid() and c.week = coalesce(p_week, mg_season(7))));
$body$;

-- =========================================================
-- 4. 開包爭鋒：每週比誰開的卡包多
-- =========================================================
create table if not exists public.mg_race (
  user_id   uuid not null references auth.users on delete cascade,
  week      int not null,
  opens     int not null default 0,
  day       date,
  day_opens int not null default 0,
  last      timestamptz,
  primary key (user_id, week)
);
create index if not exists mg_race_rank on public.mg_race (week, opens desc);
alter table public.mg_race enable row level security;
revoke all on public.mg_race from authenticated, anon;

create or replace function public.mg_race_add(p_n int)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); wk int := mg_season(7); r mg_race%rowtype; n int := least(greatest(coalesce(p_n, 0), 0), 1000);
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if n = 0 then return json_build_object('ok', false, 'error', 'zero'); end if;
  insert into mg_race (user_id, week) values (me, wk) on conflict do nothing;
  select * into r from mg_race where user_id = me and week = wk for update;
  if r.last is not null and now() - r.last < interval '2 seconds' then return json_build_object('ok', false, 'error', 'too_fast'); end if;
  if r.day is distinct from current_date then r.day_opens := 0; end if;
  if r.day_opens + n > 5000 then n := greatest(0, 5000 - r.day_opens); end if;                       -- 每天最多計 5,000 包
  update mg_race set opens = opens + n, day = current_date, day_opens = r.day_opens + n, last = now() where user_id = me and week = wk;
  return json_build_object('ok', true, 'opens', r.opens + n, 'today', r.day_opens + n);
end $body$;

create or replace function public.mg_race_board(p_week int)
returns json language sql stable security definer set search_path = public as $body$
  select json_build_object(
    'players', coalesce((select json_agg(x) from (select p.id, p.name, p.lv, p.avatar, r.opens, r.user_id = auth.uid() as me
                         from mg_race r join mg_profiles p on p.id = r.user_id where r.week = coalesce(p_week, mg_season(7)) order by r.opens desc limit 50) x), '[]'::json),
    'me', (select json_build_object('opens', r.opens, 'today', case when r.day = current_date then r.day_opens else 0 end,
                  'rank', 1 + (select count(*) from mg_race q where q.week = r.week and q.opens > r.opens))
           from mg_race r where r.user_id = auth.uid() and r.week = coalesce(p_week, mg_season(7))));
$body$;

-- =========================================================
-- 權限
-- =========================================================
grant execute on function public.mg_trial_submit(int, int)            to authenticated;
grant execute on function public.mg_trial_board(int)                  to authenticated;
grant execute on function public.mg_guild_create(text, text)          to authenticated;
grant execute on function public.mg_guild_join(bigint)                to authenticated;
grant execute on function public.mg_guild_leave()                     to authenticated;
grant execute on function public.mg_guild_manage(text, uuid, text)    to authenticated;
grant execute on function public.mg_guild_build(text)                 to authenticated;
grant execute on function public.mg_guild_me()                        to authenticated;
grant execute on function public.mg_guild_list(text)                  to authenticated;
grant execute on function public.mg_gwar_targets()                    to authenticated;
grant execute on function public.mg_gwar_hit(uuid, boolean)           to authenticated;
grant execute on function public.mg_chaos_hit(bigint)                 to authenticated;
grant execute on function public.mg_chaos_board(int)                  to authenticated;
grant execute on function public.mg_race_add(int)                     to authenticated;
grant execute on function public.mg_race_board(int)                   to authenticated;
revoke execute on function public.mg_guild_add_week(bigint, int, bigint, int), public.mg_member_add_week(uuid, int) from anon, authenticated, public;
revoke execute on function public.mg_trial_submit(int, int), public.mg_trial_board(int), public.mg_guild_create(text, text), public.mg_guild_join(bigint),
  public.mg_guild_leave(), public.mg_guild_manage(text, uuid, text), public.mg_guild_build(text), public.mg_guild_me(), public.mg_guild_list(text),
  public.mg_gwar_targets(), public.mg_gwar_hit(uuid, boolean), public.mg_chaos_hit(bigint), public.mg_chaos_board(int),
  public.mg_race_add(int), public.mg_race_board(int) from anon, public;
