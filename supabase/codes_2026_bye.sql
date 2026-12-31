-- 萬怪之一 · 2026 年末感謝內測（阿雲老師、小花老師等摯友）與跨年兌換碼（共 9 組）
-- 使用方法：到 Supabase SQL Editor → New query → 整份貼上 → Run
-- 所有帳號皆可領取（不限註冊天數），每個帳號每組限領 1 次。

insert into public.mg_codes (code, title, rewards, max_uses, per_user, new_only_days, active) values
  ('AYUN2026',     '感謝阿雲老師內測回饋', '{"basic":1000,"gold":10,"lucky":10}'::jsonb, null, 1, null, true),
  ('AYUN8888',     '阿雲老師跨年豪禮',     '{"basic":2026,"super":5,"legend":1}'::jsonb,  null, 1, null, true),
  ('CLOUD2026',    '雲端相伴・告別 2026',  '{"variant":10,"gold":5,"boss":3}'::jsonb,    null, 1, null, true),

  ('XIAOHUA2026',  '感謝小花老師內測回饋', '{"basic":1000,"gold":10,"lucky":10}'::jsonb, null, 1, null, true),
  ('FLOWER8888',   '小花老師繁花盛開禮',   '{"basic":2026,"super":5,"legend":1}'::jsonb,  null, 1, null, true),
  ('BETAHERO2026', '內測先鋒・摯友同行',   '{"critter":10,"variant":8,"gold":5}'::jsonb, null, 1, null, true),

  ('BYE2026',      '再見 2026・跨年狂歡',  '{"basic":2026,"gold":6,"lucky":6}'::jsonb,   null, 1, null, true),
  ('HELLO2027',    '迎接 2027・萬象更新',  '{"basic":2027,"super":5,"variant":5}'::jsonb, null, 1, null, true),
  ('NEWYEAR10000', '跨年萬抽大放送',       '{"basic":10000,"legend":2}'::jsonb,           null, 1, null, true)
on conflict (code) do update set
  title = excluded.title,
  rewards = excluded.rewards,
  new_only_days = excluded.new_only_days,
  active = true;
