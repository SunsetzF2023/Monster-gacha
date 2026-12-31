-- 萬怪之一 · 玩家意見反饋與開發者回覆系統
-- 使用方法：到 Supabase SQL Editor → New query → 整份貼上 → Run
-- 依賴：setup.sql 與 admin.sql（mg_admins / mg_is_admin）

create table if not exists public.mg_feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users on delete set null,
  uid text not null default '',
  name text not null default '',
  category text not null default 'other',
  content text not null,
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'open',
  reply text,
  replied_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists mg_feedback_user_idx on public.mg_feedback (user_id, created_at desc);
create index if not exists mg_feedback_status_idx on public.mg_feedback (status, created_at desc);

alter table public.mg_feedback enable row level security;

drop policy if exists "feedback_select_own_or_admin" on public.mg_feedback;
create policy "feedback_select_own_or_admin" on public.mg_feedback
  for select to authenticated
  using (user_id = auth.uid() or public.mg_is_admin());

-- 玩家送出反饋（登入後可用，每小時最多 5 則）
create or replace function public.mg_feedback_submit(
  p_uid text,
  p_name text,
  p_category text,
  p_content text,
  p_meta jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $body$
declare
  v_uid uuid := auth.uid();
  v_cnt int;
  v_id bigint;
  v_cat text := coalesce(nullif(trim(p_category), ''), 'other');
  v_txt text := trim(coalesce(p_content, ''));
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'error', 'not_logged_in');
  end if;
  if char_length(v_txt) < 2 or char_length(v_txt) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'bad_length');
  end if;
  if v_cat not in ('bug', 'suggest', 'balance', 'other') then
    v_cat := 'other';
  end if;

  select count(*) into v_cnt
  from public.mg_feedback
  where user_id = v_uid and created_at > now() - interval '1 hour';
  if v_cnt >= 5 then
    return jsonb_build_object('ok', false, 'error', 'rate_limit');
  end if;

  insert into public.mg_feedback (user_id, uid, name, category, content, meta)
  values (v_uid, left(coalesce(p_uid, ''), 20), left(coalesce(p_name, ''), 32), v_cat, v_txt, coalesce(p_meta, '{}'::jsonb))
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$body$;

grant execute on function public.mg_feedback_submit(text, text, text, text, jsonb) to authenticated;
revoke execute on function public.mg_feedback_submit(text, text, text, text, jsonb) from anon, public;

-- 玩家查詢自己的反饋與開發者回覆
create or replace function public.mg_feedback_mine()
returns jsonb
language sql
stable
security definer
set search_path = public
as $body$
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  from (
    select id, category, content, status, reply, replied_at, created_at
    from public.mg_feedback
    where user_id = auth.uid()
    order by created_at desc
    limit 30
  ) t;
$body$;

grant execute on function public.mg_feedback_mine() to authenticated;
revoke execute on function public.mg_feedback_mine() from anon, public;

-- 開發者（管理員）讀取玩家反饋列表
create or replace function public.mg_feedback_admin_list(p_status text default 'all')
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $body$
begin
  if not public.mg_is_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  return jsonb_build_object(
    'ok', true,
    'items', coalesce((
      select jsonb_agg(row_to_json(t))
      from (
        select id, uid, name, category, content, meta, status, reply, replied_at, created_at
        from public.mg_feedback
        where (p_status = 'all' or p_status is null or status = p_status)
        order by case when status = 'open' then 0 else 1 end, created_at desc
        limit 100
      ) t
    ), '[]'::jsonb)
  );
end;
$body$;

grant execute on function public.mg_feedback_admin_list(text) to authenticated;
revoke execute on function public.mg_feedback_admin_list(text) from anon, public;

-- 開發者（管理員）回覆反饋
create or replace function public.mg_feedback_reply(
  p_id bigint,
  p_reply text,
  p_status text default 'replied'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $body$
declare
  v_reply text := trim(coalesce(p_reply, ''));
  v_st text := case when p_status in ('open', 'replied', 'resolved') then p_status else 'replied' end;
begin
  if not public.mg_is_admin() then
    return jsonb_build_object('ok', false, 'error', 'forbidden');
  end if;
  if char_length(v_reply) < 1 or char_length(v_reply) > 1000 then
    return jsonb_build_object('ok', false, 'error', 'bad_length');
  end if;

  update public.mg_feedback
  set reply = v_reply,
      status = v_st,
      replied_at = now()
  where id = p_id;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'not_found');
  end if;
  return jsonb_build_object('ok', true);
end;
$body$;

grant execute on function public.mg_feedback_reply(bigint, text, text) to authenticated;
revoke execute on function public.mg_feedback_reply(bigint, text, text) from anon, public;
