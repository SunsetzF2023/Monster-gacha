begin;
alter table public.mg_guilds add column if not exists npc_host boolean not null default false;
insert into public.mg_guilds(name,badge,notice,npc_host) values
('星海議會','g1','NPC 戰團，歡迎召喚師加入',true),
('裂隙守望者','g2','NPC 戰團，歡迎召喚師加入',true),
('萬象書院','g3','NPC 戰團，歡迎召喚師加入',true),
('混沌獵人','g4','NPC 戰團，歡迎召喚師加入',true),
('黃昏騎士團','g5','NPC 戰團，歡迎召喚師加入',true),
('異界旅團','g6','NPC 戰團，歡迎召喚師加入',true),
('龍脈結社','g7','NPC 戰團，歡迎召喚師加入',true),
('月影商會','g8','NPC 戰團，歡迎召喚師加入',true),
('鐵壁同盟','g9','NPC 戰團，歡迎召喚師加入',true),
('流星劍閣','g10','NPC 戰團，歡迎召喚師加入',true),
('深淵觀測所','g11','NPC 戰團，歡迎召喚師加入',true),
('翡翠之森','g12','NPC 戰團，歡迎召喚師加入',true),
('破曉之刃','g1','NPC 戰團，歡迎召喚師加入',true),
('時空裁判所','g2','NPC 戰團，歡迎召喚師加入',true),
('七彩虹橋','g3','NPC 戰團，歡迎召喚師加入',true),
('霜火教團','g4','NPC 戰團，歡迎召喚師加入',true),
('雷鳴部落','g5','NPC 戰團，歡迎召喚師加入',true),
('古神遺民','g6','NPC 戰團，歡迎召喚師加入',true),
('史萊姆之家','g7','NPC 戰團，歡迎召喚師加入',true),
('歐皇俱樂部','g8','NPC 戰團，歡迎召喚師加入',true)
on conflict(name) do nothing;
create or replace function public.mg_guild_leave()
returns json language plpgsql security definer set search_path = public as $body$
declare me uuid := auth.uid(); m mg_guild_members%rowtype; n int;
begin
  select * into m from mg_guild_members where user_id = me;
  if not found then return json_build_object('ok', false, 'error', 'no_guild'); end if;
  select count(*) into n from mg_guild_members where guild_id = m.guild_id;
  if m.role = 'leader' and n > 1 then return json_build_object('ok', false, 'error', 'leader_must_transfer'); end if;
  delete from mg_guild_members where user_id = me;
  if n <= 1 and not exists (select 1 from mg_guilds where id=m.guild_id and npc_host) then delete from mg_guilds where id = m.guild_id; end if;
  return json_build_object('ok', true, 'dissolved', n <= 1 and not exists (select 1 from mg_guilds where id=m.guild_id and npc_host));
end $body$;
commit;
