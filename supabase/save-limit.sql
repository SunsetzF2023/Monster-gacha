-- 萬怪之一 · 提高雲端存檔大小上限（5 MB → 20 MB）
-- 玩家開很多包之後，存檔會變大；原本 5 MB 的上限會讓上傳被資料庫拒絕。
-- 使用方法：SQL Editor → New query → 整份貼上 → Run。可以重複執行，不會動到任何玩家資料。
alter table public.mg_saves drop constraint if exists mg_saves_data_check;
alter table public.mg_saves add constraint mg_saves_data_check check (octet_length(data::text) < 20000000);
