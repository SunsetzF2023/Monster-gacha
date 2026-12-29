-- 萬怪之一 · 立繪直接發布（不用再推 GitHub）
-- 使用方法：先執行過 setup.sql 和 admin.sql，再到 SQL Editor → New query → 整份貼上 → Run
-- 可以重複執行。只新增內容，不會動到玩家資料。
--
-- 這份會自動建立儲存桶 monster-art，你不用去 Storage 頁面手動建立。

-- 1. 立繪清單：哪隻怪物用哪張圖
create table if not exists public.mg_art (
  mid        text primary key check (char_length(mid) between 2 and 60),   -- 怪物 id，例如 gi-tartaglia
  file       text not null check (file ~ '^[a-zA-Z0-9._-]{3,80}\.png$'),   -- 儲存桶裡的檔名
  ver        int  not null default 1 check (ver between 1 and 100000),
  updated_by uuid references auth.users on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.mg_art enable row level security;
revoke all on public.mg_art from authenticated, anon;       -- 一律走下面的函式，沒有人能直接改表

-- 2. 儲存桶：公開可讀、只收 PNG、單檔最大 60 KB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('monster-art', 'monster-art', true, 61440, array['image/png'])
on conflict (id) do update set public = true, file_size_limit = 61440, allowed_mime_types = array['image/png'];

-- 3. 儲存桶權限：所有人可讀；只有管理員（mg_admins 名單）能新增、覆蓋、刪除
drop policy if exists "art: public read"  on storage.objects;
drop policy if exists "art: admin write"  on storage.objects;
drop policy if exists "art: admin update" on storage.objects;
drop policy if exists "art: admin delete" on storage.objects;
create policy "art: public read"  on storage.objects for select using (bucket_id = 'monster-art');
create policy "art: admin write"  on storage.objects for insert to authenticated
  with check (bucket_id = 'monster-art' and exists (select 1 from public.mg_admins a where a.user_id = auth.uid()));
create policy "art: admin update" on storage.objects for update to authenticated
  using (bucket_id = 'monster-art' and exists (select 1 from public.mg_admins a where a.user_id = auth.uid()))
  with check (bucket_id = 'monster-art' and exists (select 1 from public.mg_admins a where a.user_id = auth.uid()));
create policy "art: admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'monster-art' and exists (select 1 from public.mg_admins a where a.user_id = auth.uid()));

-- 4. 所有人都能讀清單（遊戲啟動時用）
create or replace function public.mg_art_list()
returns table (mid text, file text, ver int)
language sql stable security definer set search_path = public as $body$
  select a.mid, a.file, a.ver from mg_art a order by a.mid;
$body$;

-- 5. 發布：圖片已經上傳到儲存桶之後，登記到清單（只有管理員）
create or replace function public.mg_art_publish(p_mid text, p_file text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); v int;
begin
  if me is null or not exists (select 1 from mg_admins where user_id = me) then return json_build_object('ok', false, 'error', 'not_admin'); end if;
  if p_mid is null or p_mid !~ '^[a-zA-Z0-9_-]{2,60}$' then return json_build_object('ok', false, 'error', 'bad_id'); end if;
  if p_file is null or p_file !~ '^[a-zA-Z0-9._-]{3,80}\.png$' then return json_build_object('ok', false, 'error', 'bad_file'); end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'monster-art' and o.name = p_file) then return json_build_object('ok', false, 'error', 'no_file'); end if;
  insert into mg_art (mid, file, ver, updated_by) values (p_mid, p_file, 1, me)
    on conflict (mid) do update set file = excluded.file, ver = mg_art.ver + 1, updated_by = me, updated_at = now()
    returning ver into v;
  return json_build_object('ok', true, 'ver', v);
end $body$;

-- 6. 還原：把這隻怪物換回原本的像素圖（只有管理員）。儲存桶裡的檔案保留，之後想恢復可以重新發布
create or replace function public.mg_art_remove(p_mid text)
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid();
begin
  if me is null or not exists (select 1 from mg_admins where user_id = me) then return json_build_object('ok', false, 'error', 'not_admin'); end if;
  delete from mg_art where mid = p_mid;
  return json_build_object('ok', true);
end $body$;

grant execute on function public.mg_art_list()               to anon, authenticated;
grant execute on function public.mg_art_publish(text, text)  to authenticated;
grant execute on function public.mg_art_remove(text)         to authenticated;
revoke execute on function public.mg_art_publish(text, text), public.mg_art_remove(text) from anon, public;
