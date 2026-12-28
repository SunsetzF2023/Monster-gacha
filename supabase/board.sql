-- 萬怪之一 · 勝場榜
-- 使用方法：先執行過 setup.sql 和 chat.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增欄位與函式，不會動到原有的玩家資料與存檔。

alter table public.mg_profiles
  add column if not exists wins      int not null default 0,
  add column if not exists losses    int not null default 0,
  add column if not exists btl_last  timestamptz,
  add column if not exists btl_day   date,
  add column if not exists btl_day_n int not null default 0;
create index if not exists mg_profiles_wins on public.mg_profiles (wins desc);

-- 回報一場對戰結果。兩場之間至少隔 6 秒，每天最多計 300 場，避免有人用程式灌勝場
create or replace function public.mg_report_battle(p_win boolean)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); p mg_profiles%rowtype;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  select * into p from mg_profiles where id = me for update;
  if not found then return json_build_object('ok', false, 'error', 'no_profile'); end if;
  if p.btl_last is not null and now() - p.btl_last < interval '6 seconds' then
    return json_build_object('ok', false, 'error', 'too_fast', 'wins', p.wins);
  end if;
  if p.btl_day is distinct from current_date then p.btl_day := current_date; p.btl_day_n := 0; end if;
  if p.btl_day_n >= 300 then
    update mg_profiles set btl_day = p.btl_day, btl_day_n = p.btl_day_n where id = me;
    return json_build_object('ok', false, 'error', 'daily_cap', 'wins', p.wins);
  end if;
  update mg_profiles
     set wins = wins + (case when p_win then 1 else 0 end),
         losses = losses + (case when p_win then 0 else 1 end),
         btl_last = now(), btl_day = p.btl_day, btl_day_n = p.btl_day_n + 1
   where id = me;
  return json_build_object('ok', true, 'wins', p.wins + (case when p_win then 1 else 0 end));
end $body$;

-- 勝場榜：前 30 名（不含 UID 與登入帳號）
create or replace function public.mg_leaderboard()
returns table (id uuid, name text, lv int, avatar text, wins int, losses int, showcase jsonb, seen_ago int)
language sql stable security definer set search_path = public as $body$
  select p.id, p.name, p.lv, p.avatar, p.wins, p.losses, p.showcase,
         greatest(0, extract(epoch from (now() - p.last_seen)))::int
  from mg_profiles p
  where p.wins > 0
  order by p.wins desc, p.losses asc, p.id
  limit 30;
$body$;

-- 我自己的勝敗與名次（榜單外的人也看得到自己排第幾）
create or replace function public.mg_my_rank()
returns json language sql stable security definer set search_path = public as $body$
  select json_build_object('wins', p.wins, 'losses', p.losses,
         'rank', 1 + (select count(*) from mg_profiles q where q.wins > p.wins))
  from mg_profiles p where p.id = auth.uid();
$body$;

grant execute on function public.mg_report_battle(boolean) to authenticated;
grant execute on function public.mg_leaderboard()          to authenticated;
grant execute on function public.mg_my_rank()              to authenticated;
revoke execute on function public.mg_report_battle(boolean), public.mg_leaderboard(), public.mg_my_rank() from anon, public;
