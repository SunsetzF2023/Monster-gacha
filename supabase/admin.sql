-- 萬怪之一 · 開發者（管理員）身分
-- 使用方法：先執行過 setup.sql 和 hall.sql（mg_admins 表在 hall.sql 建立），再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到玩家資料。
--
-- 之後要新增管理員：在最下面的 insert 那段，把 UID 換成對方的 8 位數 UID 再執行一次就好。

-- 1. 確保 mg_admins 表存在（玩家完全看不到、改不了）
create table if not exists public.mg_admins (user_id uuid primary key references auth.users on delete cascade);
alter table public.mg_admins enable row level security;
revoke all on public.mg_admins from authenticated, anon;

-- 2. 我是不是管理員？（遊戲啟動、登入後會問一次，是的話設定頁才會出現「立繪工具」）
--    判斷完全在資料庫裡，手機上改不了；沒登入回傳 false
create or replace function public.mg_is_admin()
returns boolean language sql stable security definer set search_path = public as $body$
  select exists (select 1 from mg_admins where user_id = auth.uid());
$body$;

grant execute on function public.mg_is_admin() to authenticated;
revoke execute on function public.mg_is_admin() from anon, public;

-- 3. 把指定 UID 的玩家加進管理員名單（用 UID 比用帳號名稱穩）
--    找不到這個 UID 時會直接報錯，不會默默失敗
do $body$
declare target text := '57372273'; pid uuid;
begin
  select id into pid from public.mg_profiles where uid = target;
  if pid is null then raise exception '找不到 UID %，請確認這個帳號已經在遊戲裡註冊並登入過一次', target; end if;
  insert into public.mg_admins (user_id) values (pid) on conflict do nothing;
  raise notice '已加入管理員：UID %（帳號 %）', target, (select username from public.mg_profiles where id = pid);
end $body$;
