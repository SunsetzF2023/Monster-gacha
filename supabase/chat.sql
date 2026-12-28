-- 萬怪之一 · 好友聊天、在線狀態、離線留言
-- 使用方法：先執行過 setup.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到原有的玩家資料與存檔。

-- 1. 在線狀態：最後一次上線時間
alter table public.mg_profiles add column if not exists last_seen timestamptz not null default now();

-- 2. 留言
create table if not exists public.mg_messages (
  id         bigint generated always as identity primary key,
  from_id    uuid not null references auth.users on delete cascade,
  to_id      uuid not null references auth.users on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index if not exists mg_messages_pair   on public.mg_messages (from_id, to_id, id desc);
create index if not exists mg_messages_unread on public.mg_messages (to_id) where read_at is null;

alter table public.mg_messages enable row level security;
drop policy if exists "messages: read mine" on public.mg_messages;
create policy "messages: read mine" on public.mg_messages for select to authenticated
  using (from_id = auth.uid() or to_id = auth.uid());
-- 玩家只能讀，不能直接寫入；寫入一律走下面的函式（會檢查是不是好友、有沒有洗頻）
revoke insert, update, delete on public.mg_messages from authenticated, anon;

-- 3. 函式

-- 回報「我在線上」（時間由伺服器決定，無法偽造）
create or replace function public.mg_ping()
returns void language plpgsql security definer set search_path = public as $body$
begin
  update mg_profiles set last_seen = now() where id = auth.uid();
end $body$;

-- 好友列表：多了「幾秒前在線」。重新建立，因為回傳欄位變了
drop function if exists public.mg_list_friends();
create function public.mg_list_friends()
returns table (id uuid, uid text, name text, lv int, avatar text, species int, opened int, showcase jsonb, updated_at timestamptz, seen_ago int)
language sql stable security definer set search_path = public as $body$
  select p.id, p.uid, p.name, p.lv, p.avatar, p.species, p.opened, p.showcase, p.updated_at,
         greatest(0, extract(epoch from (now() - p.last_seen)))::int
  from mg_friends f join mg_profiles p on p.id = f.friend_id
  where f.user_id = auth.uid()
  order by f.created_at;
$body$;

-- 傳送留言：只能傳給好友；10 秒內最多 6 則；留言保留 30 天
create or replace function public.mg_send_message(target_uid text, msg text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); other uuid; b text := btrim(coalesce(msg, '')); new_id bigint; ts timestamptz;
begin
  if me is null then return json_build_object('ok', false, 'error', 'not_logged_in'); end if;
  if b = '' then return json_build_object('ok', false, 'error', 'empty'); end if;
  select id into other from mg_profiles where uid = target_uid;
  if other is null or not exists (select 1 from mg_friends where user_id = me and friend_id = other) then
    return json_build_object('ok', false, 'error', 'not_friend');
  end if;
  if (select count(*) from mg_messages where from_id = me and created_at > now() - interval '10 seconds') >= 6 then
    return json_build_object('ok', false, 'error', 'slow_down');
  end if;
  insert into mg_messages (from_id, to_id, body) values (me, other, left(b, 500)) returning id, created_at into new_id, ts;
  delete from mg_messages where created_at < now() - interval '30 days' and (from_id = me or to_id = me);
  update mg_profiles set last_seen = now() where id = me;
  return json_build_object('ok', true, 'id', new_id, 'created_at', ts);
end $body$;

-- 把某個好友傳給我的留言標成已讀
create or replace function public.mg_mark_read(friend_uid text)
returns int language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); other uuid; n int;
begin
  select id into other from mg_profiles where uid = friend_uid;
  update mg_messages set read_at = now() where to_id = me and from_id = other and read_at is null;
  get diagnostics n = row_count;
  return n;
end $body$;

-- 4. 權限
grant execute on function public.mg_ping()                   to authenticated;
grant execute on function public.mg_list_friends()           to authenticated;
grant execute on function public.mg_send_message(text, text) to authenticated;
grant execute on function public.mg_mark_read(text)          to authenticated;
revoke execute on function public.mg_ping(), public.mg_list_friends(), public.mg_send_message(text, text), public.mg_mark_read(text) from anon, public;
