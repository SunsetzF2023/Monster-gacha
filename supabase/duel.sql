-- 萬怪之一 · 玩家對戰紀錄與自動加好友
-- 使用方法：先執行過 setup.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增表和函式，不會動到原有的玩家資料與存檔。
--
-- ・真人玩家之間的每一場對戰（天梯、好友挑戰）都會記錄，就算還不是好友也一樣
-- ・挑戰之後，雙方自動成為好友
-- ・聊天室上方會顯示兩人之間的對戰戰績

-- 1. 對戰紀錄（a = 發起挑戰的人，b = 被挑戰的人）
create table if not exists public.mg_duels (
  id         bigint generated always as identity primary key,
  a          uuid not null references auth.users on delete cascade,
  b          uuid not null references auth.users on delete cascade,
  a_win      boolean not null,
  a_hp       numeric not null default 0,
  b_hp       numeric not null default 0,
  kind       text not null default 'friend' check (kind in ('arena', 'friend')),
  created_at timestamptz not null default now(),
  check (a <> b)
);
create index if not exists mg_duels_ab on public.mg_duels (a, b, id desc);
create index if not exists mg_duels_ba on public.mg_duels (b, a, id desc);
alter table public.mg_duels enable row level security;
revoke all on public.mg_duels from authenticated, anon;      -- 一律經由下面的函式讀寫

-- 2. 記錄一場對戰，並讓雙方自動成為好友
create or replace function public.mg_duel_record(p_opp uuid, p_win boolean, p_hp numeric, p_enemy_hp numeric, p_kind text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); n int; added int;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if p_opp is null or p_opp = me then return json_build_object('ok', false, 'error', 'bad_opp'); end if;
  if not exists (select 1 from mg_profiles where id = p_opp) then return json_build_object('ok', false, 'error', 'bad_opp'); end if;
  if exists (select 1 from mg_duels where a = me and created_at > now() - interval '3 seconds') then
    return json_build_object('ok', false, 'error', 'too_fast');
  end if;
  select count(*) into n from mg_duels where a = me and created_at > now() - interval '1 day';
  if n >= 300 then return json_build_object('ok', false, 'error', 'daily_cap'); end if;

  insert into mg_duels (a, b, a_win, a_hp, b_hp, kind)
    values (me, p_opp, coalesce(p_win, false),
            least(greatest(coalesce(p_hp, 0), 0), 1), least(greatest(coalesce(p_enemy_hp, 0), 0), 1),
            case when p_kind = 'arena' then 'arena' else 'friend' end);

  insert into mg_friends (user_id, friend_id) values (me, p_opp), (p_opp, me) on conflict do nothing;
  get diagnostics added = row_count;
  delete from mg_duels where (a = me or b = me) and created_at < now() - interval '180 days';
  return json_build_object('ok', true, 'new_friend', added > 0);
end $body$;

-- 3. 我和某位玩家的對戰戰績（從「我」的角度）：總勝敗與最近 10 場
create or replace function public.mg_duel_vs(p_uid text)
returns json language plpgsql stable security definer set search_path = public as $body$
declare me uuid := auth.uid(); other uuid;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select id into other from mg_profiles where uid = p_uid;
  if other is null then return json_build_object('ok', false, 'error', 'not_found'); end if;
  return (
    with d as (
      select id, created_at, kind,
             (a = me) as mine,                                         -- true = 我發起的挑戰
             case when a = me then a_win else not a_win end as win,    -- 從我的角度：我贏了沒
             case when a = me then a_hp else b_hp end as hp
      from mg_duels where (a = me and b = other) or (a = other and b = me)
    )
    select json_build_object('ok', true,
      'wins',   (select count(*) from d where win),
      'losses', (select count(*) from d where not win),
      'recent', coalesce((select json_agg(json_build_object('win', win, 'mine', mine, 'hp', hp, 'kind', kind, 'at', created_at) order by id desc)
                          from (select * from d order by id desc limit 10) r), '[]'::json))
  );
end $body$;

grant execute on function public.mg_duel_record(uuid, boolean, numeric, numeric, text) to authenticated;
grant execute on function public.mg_duel_vs(text)                                       to authenticated;
revoke execute on function public.mg_duel_record(uuid, boolean, numeric, numeric, text), public.mg_duel_vs(text) from anon, public;
