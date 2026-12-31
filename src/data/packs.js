import { addPacks } from "./registry.js";

/* =========================================================
   卡包
   n 名稱 | c [亮色, 暗色] | ic 封面怪物 id | icv 封面形態 | d 說明
   cards 張數（預設 3）
   ── 篩選 ──
   games    只開這些遊戲         k        只開 critter 小動物 / boss 頭目
   sprites  只開這些外形          scenes   只開這些場景的怪物
   forms    "special" 只開特殊形態，或 ["mini","giant"] 指定形態
   formMult 形態機率倍率，例如 { shadow:5 }
   ── 機率 ──
   min 最低稀有度 | rates 固定機率 | mult 機率倍率 | gold 其中一張必出 SSR+
   exact:1  機率直接決定「最終」稀有度（含形態加成），例如必出 UR
   ── 玩法 ──
   mode "twin" 同一隻怪物的兩種形態
   theme:1  主題包（升級時輪流送）
   name:"rebirth" / "past" 輸入名字的命運包（不放進背包，免費無限次）
   look 外觀：gd 金屬 / rb 彩虹 / cs 星空
   ⚠ 卡包的代號（例如 basic）發布後不要改
   ========================================================= */
addPacks({
  /* ---------- 基本 ---------- */
  basic:    { n:"基礎包",     c:["#6a58c8","#211858"], ic:"dq-slime",          d:"所有怪物與形態，機率隨等級提升" },

  /* ---------- 主題 ---------- */
  terraria: { n:"泰拉瑞亞包", c:["#4bb06a","#123a22"], ic:"ter-eoc",           d:"泰拉瑞亞的怪物、頭目與小動物", games:["泰拉瑞亞"], theme:1 },
  pvz:      { n:"殭屍包",     c:["#8cc34a","#284e16"], ic:"pvz-cone",          d:"植物大戰殭屍的殭屍們", games:["植物大戰殭屍"], theme:1 },
  angry:    { n:"憤怒鳥包",   c:["#ef5350","#5a0d0d"], ic:"ab-king",           d:"豬島的居民與憤怒的鳥", games:["憤怒鳥"], theme:1 },
  dq:       { n:"勇者包",     c:["#4a8af0","#10285e"], ic:"dq-king",           d:"勇者鬥惡龍的史萊姆家族", games:["勇者鬥惡龍"], theme:1 },
  clash:    { n:"部落包",     c:["#f5b23c","#5e3206"], ic:"coc-goblin",        d:"部落衝突與皇室戰爭", games:["部落衝突","皇室戰爭"], theme:1 },
  craft:    { n:"方塊包",     c:["#9a7a50","#2a2016"], ic:"mc-creeper",        d:"Minecraft 的生物", games:["Minecraft"], theme:1 },
  genshin:  { n:"提瓦特包",   c:["#7ec8e3","#1a3a5a"], ic:"gi-slime-pyro",     d:"原神的史萊姆、丘丘人與魔物", games:["原神"], theme:1 },
  pokemon:  { n:"寶可夢包",   c:["#ffd93b","#c0392b"], ic:"pk-pikachu",        d:"寶可夢GO 的寶可夢", games:["寶可夢GO"], theme:1 },
  cats:     { n:"貓咪包",     c:["#f4f1ec","#8a7a6a"], ic:"bc-cat",            d:"貓咪大戰爭的貓咪與敵人", games:["貓咪大戰爭"], theme:1 },
  kungfu:   { n:"功夫包",     c:["#e0533c","#4a1208"], ic:"kfp-po",            d:"功夫熊貓的翡翠宮與反派", games:["功夫熊貓"], theme:1 },
  space:    { n:"星際包",     c:["#3a4fa0","#080c22"], ic:"au-impostor",       d:"太空與星際戰場", games:["Among Us","星際戰士"], theme:1 },

  /* ---------- 類別 ---------- */
  critter:  { n:"小動物包",   c:["#ff9ec4","#a83a6e"], ic:"ter-bunny",         d:"兔兔、小魚、小鳥……還有金色的牠們", k:"critter" },
  boss:     { n:"頭目包",     c:["#a02a3a","#1a0508"], ic:"ter-moonlord",      d:"只會開出頭目，1 張（多為 SSR，有機會 E、L、UR）", k:"boss", cards:1, rates:{ SSR:75, E:20, L:4.2, UR:.7, M:.1 } },
  slime:    { n:"史萊姆包",   c:["#5ecb4a","#1a5a2a"], ic:"ter-slime-green",   d:"所有遊戲的史萊姆，一次 4 隻", sprites:["blob","kingblob"], cards:4 },
  night:    { n:"午夜包",     c:["#2a2a6a","#05051a"], ic:"ter-demon-eye", icv:"shadow", d:"只開黑夜與地底的怪物，暗影形態機率 ×5", scenes:["night","cave","dungeon","hell","space","corrupt","crimson"], formMult:{ shadow:5 } },

  /* ---------- 形態 ---------- */
  variant:  { n:"變異包",     c:["#3fd0c0","#14305a"], ic:"ter-slime-rainbow", icv:"cosmic", d:"只開特殊形態：迷你、巨型、異色、暗影……", forms:"special", look:"cs" },
  mini:     { n:"迷你包",     c:["#9be06a","#2f6a1a"], ic:"ter-bunny", icv:"mini", d:"5 隻迷你怪物", forms:["mini"], cards:5 },
  ancient:  { n:"遠古包",     c:["#b09a78","#3a2e20"], ic:"ter-golem", icv:"ancient", d:"只開遠古形態（最低 SR）", forms:["ancient"] },
  twin:     { n:"雙子包",     c:["#ff9e6b","#5a1a3a"], ic:"ab-red", icv:"shiny", d:"同一隻怪物的兩種不同形態", mode:"twin" },

  /* ---------- 玩法 ---------- */
  lucky:    { n:"幸運包",     c:["#5fd0a0","#0f5a3e"], ic:"ter-slime-rainbow", d:"SR 機率 ×2，SSR 以上機率 ×3", mult:{ SR:2, SSR:3, E:3, L:3, UR:3, M:3 } },
  africa:   { n:"非酋包",     c:["#9a8a78","#2e241c"], ic:"ab-pig",            d:"5 張幾乎都是 N……但有 1% 機率出 L 以上", cards:5, rates:{ N:90, R:9, L:.9, UR:.1 } },
  gamble:   { n:"賭狗包",     c:["#3a3a3a","#0a0a0a"], ic:"ter-mimic",         d:"1 張：85% 是 N，15% 一搏 SSR 以上（0.3% UR）", cards:1, rates:{ N:85, SSR:10, E:3.5, L:1.2, UR:.3 }, exact:1 },

  /* ---------- 高級 ---------- */
  gold:     { n:"黃金包",     c:["#ffe08a","#8a5a08"], ic:"ter-gold-bunny",    d:"3 張，其中 1 張必定 SSR 以上（有機會 E、L）", gold:1, look:"gd" },
  super:    { n:"超稀有包",   c:["#a46cf0","#26094e"], ic:"ter-eol",           d:"3 張，每張都是 SR 以上", min:"SR" },
  legend:   { n:"傳說包",     c:["#ff5fa2","#3a0a4a"], ic:"ter-fishron",       d:"1 張，必定是 L 以上（7.5% UR）", cards:1, rates:{ L:92, UR:7.5, M:.5 }, exact:1, look:"rb" },

  /* ---------- 命運包（輸入名字，免費無限次，不進圖鑑） ---------- */
  rebirth:  { n:"轉世包",     c:["#7be0ff","#2a3a8a"], ic:"ter-eol",           cards:1, d:"輸入任何名字，看看他會轉世成哪個世界的怪物", name:"rebirth", rates:{ N:40, R:28, SR:17, SSR:9, E:4, L:1.5, UR:.4, M:.1 }, look:"cs" },
  past:     { n:"前世包",     c:["#c9a46a","#3a2410"], ic:"ter-cultist",       cards:1, d:"輸入任何名字，看看他的前世是什麼怪物", name:"past", rates:{ N:40, R:28, SR:17, SSR:9, E:4, L:1.5, UR:.4, M:.1 } }
});
