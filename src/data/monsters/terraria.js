import { addGame } from "../registry.js";

/* 泰拉瑞亞
   欄位說明見 angry-birds.js */
addGame("泰拉瑞亞", {
  scene: "field", place: "森林",
  monsters: [
    /* ---------- 小動物 ---------- */
    { id:"ter-bunny",          n:"兔兔",     r:"N",   t:"bunny",     c:["#f4f1ec","#ffc1d3","#ff8fb1"], d:"森林裡最常見的小可愛，常常被史萊姆欺負。", k:"critter", acc:["flower"] },
    { id:"ter-squirrel",       n:"松鼠",     r:"N",   t:"bunny",     c:["#a0663a","#d9a06a","#3a2a1a"], d:"抱著橡實在樹林間跑來跑去。", k:"critter", acc:["leaf#a0663a@7,-1"] },
    { id:"ter-mouse",          n:"老鼠",     r:"N",   t:"bunny",     c:["#9e9e9e","#d7c4c4","#ff8fb1"], d:"住在地下洞穴，對乳酪特別敏感。", k:"critter", s:"cave", p:"地下洞穴" },
    { id:"ter-bird",           n:"小鳥",     r:"N",   t:"bird",      c:["#4a90d9","#cfe6ff","#ffb300"], d:"清晨會停在樹梢上唱歌。", k:"critter", acc:["leaf@6,-2"] },
    { id:"ter-goldfish",       n:"金魚",     r:"N",   t:"fish",      c:["#ff8a1f","#ffc070","#ffdd99"], d:"下雨天會跑到陸地上散步。", k:"critter", s:"ocean", p:"池塘", acc:["drop@2,-1"] },
    { id:"ter-frog",           n:"青蛙",     r:"N",   t:"frog",      c:["#5cb85c","#b9e48a","#000"], d:"呱。叢林裡的合唱團成員。", k:"critter", s:"jungle", p:"叢林" },
    { id:"ter-butterfly",      n:"蝴蝶",     r:"R",   t:"butterfly", c:["#4fc3f7","#ffffff","#ff7043"], d:"白天在花叢中飛舞，可以用蟲網抓。", k:"critter", p:"花叢" },
    { id:"ter-gold-frog",      n:"黃金青蛙", r:"SR",  t:"frog",      c:["#ffd54f","#fff1b8","#000"], d:"全身金光閃閃，呱聲也比較高級。", k:"critter", gold:1, s:"jungle", p:"叢林" },
    { id:"ter-gold-squirrel",  n:"黃金松鼠", r:"SSR", t:"bunny",     c:["#ffd54f","#fff1b8","#c98a00"], d:"金色的松鼠，橡實也想換成金的。", k:"critter", gold:1 },
    { id:"ter-gold-goldfish",  n:"黃金金魚", r:"SSR", t:"fish",      c:["#ffd54f","#fff1b8","#ffb300"], d:"金魚中的金魚，游過的水都會發光。", k:"critter", gold:1, s:"ocean", p:"池塘" },
    { id:"ter-gold-butterfly", n:"黃金蝴蝶", r:"SSR", t:"butterfly", c:["#ffd54f","#fff8d0","#ff9800"], d:"翅膀灑下的鱗粉據說是金粉。", k:"critter", gold:1, p:"花叢" },
    { id:"ter-gold-bunny",     n:"黃金兔兔", r:"M",  t:"bunny",     c:["#ffd54f","#fff1b8","#ff9800"], d:"全身閃著金光的兔子，一萬億隻裡才有那麼幾隻。", k:"critter", gold:1, q:"……你也是來找我的嗎？" },

    /* ---------- 史萊姆 ---------- */
    { id:"ter-slime-green",   n:"綠史萊姆",   r:"N",   t:"blob", c:["#5ecb4a","#a6ea8c","#000"], d:"新手村的第一個敵人，會掉凝膠。" },
    { id:"ter-slime-blue",    n:"藍史萊姆",   r:"N",   t:"blob", c:["#4f86f7","#9ab8ff","#000"], d:"比綠色的稍微壯一點點。" },
    { id:"ter-slime-purple",  n:"紫史萊姆",   r:"R",   t:"blob", c:["#9b59d0","#caa2f0","#000"], d:"跳得又高又遠的史萊姆。", acc:["spikes#7b3fa0"] },
    { id:"ter-slime-red",     n:"紅史萊姆",   r:"R",   t:"blob", c:["#e04848","#f59a9a","#000"], d:"住在地下的紅色凝膠。", s:"cave", p:"地下洞穴", acc:["gem"] },
    { id:"ter-slime-yellow",  n:"黃史萊姆",   r:"R",   t:"blob", c:["#f0c53a","#fbe38a","#000"], d:"在洞穴深處閃著黃光。", s:"cave", p:"地下洞穴", acc:["bolt"] },
    { id:"ter-slime-ice",     n:"冰史萊姆",   r:"R",   t:"blob", c:["#8fd8ff","#e0f6ff","#000"], d:"冷冰冰的，摸起來像果凍冰棒。", s:"snow", p:"雪原", acc:["snow"] },
    { id:"ter-slime-sand",    n:"沙史萊姆",   r:"R",   t:"blob", c:["#e5c07b","#f5deb0","#000"], d:"在沙漠裡被曬得有點乾。", s:"desert", p:"沙漠", acc:["rock#e5c07b"] },
    { id:"ter-slime-jungle",  n:"叢林史萊姆", r:"R",   t:"blob", c:["#7ec850","#c5ef9a","#000"], d:"身上沾滿了叢林的苔蘚。", s:"jungle", p:"叢林", acc:["leaf"] },
    { id:"ter-slime-black",   n:"黑史萊姆",   r:"SR",  t:"blob", c:["#2b2b33","#55556a","#fff"], d:"在黑暗中幾乎看不見。", s:"cave", p:"地下洞穴", acc:["glasses#444444"] },
    { id:"ter-slime-rainbow", n:"彩虹史萊姆", r:"SR",  t:"blob", c:["#ff6b9d","#7be0ff","#000"], d:"顏色會不停變換的大史萊姆。", acc:["halo#ff9ef0"] },
    { id:"ter-pinky",         n:"粉紅史萊姆", r:"SSR", t:"blob", c:["#ff9ec9","#ffd1e6","#000"], d:"史上最小的史萊姆，打牠是一種罪惡。", acc:["bow"] },
    { id:"ter-slime-gold",    n:"黃金史萊姆", r:"SSR", t:"blob", c:["#ffcf40","#fff0a8","#000"], d:"被打一下就會噴金幣。", gold:1, acc:["crown"] },

    /* ---------- 敵人 ---------- */
    { id:"ter-zombie",          n:"夜行殭屍",   r:"N",  t:"zombie",    c:["#4a6fa5","#7fb07a","#3b2a1a"], d:"太陽下山後會來敲你的門。", s:"night", p:"夜晚森林", acc:["band#3a2a1a"] },
    { id:"ter-demon-eye",       n:"惡魔眼",     r:"N",  t:"eye",       c:["#f4f1ec","#3a7bd5","#d32f2f"], d:"晚上在天空中飄來飄去的眼球。", s:"night", p:"夜空" },
    { id:"ter-cave-bat",        n:"洞穴蝙蝠",   r:"N",  t:"bat",       c:["#6b4a8a","#3a2a50","#fff"], d:"在黑暗中亂飛，會撞你的臉。", s:"cave", p:"地下洞穴" },
    { id:"ter-skeleton",        n:"骷髏",       r:"R",  t:"skel",      c:["#e8e2d0","#b8b0a0","#000"], d:"在地底徘徊的白骨。", s:"cave", p:"地下洞穴", acc:["sword#bdbdbd"] },
    { id:"ter-eater",           n:"噬魂怪",     r:"R",  t:"worm",      c:["#7a5a9a","#4a3070","#ff5a5a"], d:"從腐化之地的裂縫中鑽出來。", s:"corrupt", p:"腐化之地" },
    { id:"ter-harpy",           n:"鷹身女妖",   r:"R",  t:"bird",      c:["#8fa8d8","#e8e8f8","#ffb300"], d:"住在天空浮島，會丟羽毛。", p:"天空浮島", acc:["wings#8fa8d8"] },
    { id:"ter-hornet",          n:"黃蜂",       r:"R",  t:"bee",       c:["#ffc93c","#ffffff","#8a5a00"], d:"叢林深處的毒刺殺手。", s:"jungle", p:"叢林" },
    { id:"ter-fire-imp",        n:"火焰小鬼",   r:"R",  t:"goblin",    c:["#c0392b","#5a1a1a","#000"], d:"會瞬移，還會丟火球。", s:"hell", p:"地獄", acc:["flame@4,-2"] },
    { id:"ter-hellbat",         n:"地獄蝙蝠",   r:"R",  t:"bat",       c:["#ff6a00","#a02a00","#ffeb3b"], d:"翅膀帶著火焰的蝙蝠。", s:"hell", p:"地獄", acc:["flame@4,0"] },
    { id:"ter-pixie",           n:"精靈",       r:"R",  t:"butterfly", c:["#ffb3e6","#ffffff","#ff6bd6"], d:"神聖之地的小仙子，脾氣其實很差。", p:"神聖之地", acc:["halo"] },
    { id:"ter-mimic",           n:"寶箱怪",     r:"SR", t:"mimic",     c:["#a0703f","#6b4a2b","#ffd54f"], d:"看起來是寶箱。只是看起來。", s:"cave", p:"地下洞穴", q:"打開我呀～" },
    { id:"ter-wraith",          n:"地牢幽魂",   r:"SR", t:"ghost",     c:["#cfe6ff","#9ab8e8","#000"], d:"穿牆而來的冰冷靈魂。", s:"dungeon", p:"地牢", acc:["cape#3a4a7a"] },
    { id:"ter-voodoo",          n:"巫毒惡魔",   r:"SR", t:"bat",       c:["#7b3fa0","#3a1a50","#ffeb3b"], d:"手上抱著一個布娃娃，掉進岩漿就會出事。", s:"hell", p:"地獄", acc:["horns#3a1a50@2,0"] },
    { id:"ter-goblin-sorcerer", n:"哥布林術士", r:"SR", t:"goblin",    c:["#7a9a6a","#6a3a9a","#000"], d:"哥布林軍隊裡會魔法的那位。", p:"哥布林軍隊", acc:["staff#6a3a9a"] },

    /* ---------- 頭目 ---------- */
    { id:"ter-king-slime",      n:"史萊姆王",     r:"SSR",  t:"kingblob",  c:["#3d7cf5","#8fb3ff","#ffd54f"], d:"頭戴王冠的超大史萊姆，肚子裡還有忍者。", k:"boss", acc:["cape#c62828"] },
    { id:"ter-eoc",             n:"克蘇魯之眼",   r:"SSR", t:"eye",       c:["#f4f1ec","#2f8f4f","#d32f2f"], d:"你感覺到一股邪惡的存在在看著你……", k:"boss", s:"night", p:"夜空", q:"我一直在看著你。" },
    { id:"ter-eow",             n:"世界吞噬怪",   r:"SSR", t:"worm",      c:["#6a4a8a","#3a2050","#9be15d"], d:"由無數節組成的巨蟲，砍斷會變成兩隻。", k:"boss", s:"corrupt", p:"腐化之地" },
    { id:"ter-boc",             n:"克蘇魯之腦",   r:"SSR", t:"blob",      c:["#e07a8a","#b04a5a","#000"], d:"漂浮在猩紅之地的巨腦，會製造幻象。", k:"boss", s:"crimson", p:"猩紅之地", acc:["spikes#7a2a3a"] },
    { id:"ter-queen-bee",       n:"蜂后",         r:"SSR", t:"bee",       c:["#ffb000","#ffe9b0","#7a3a00"], d:"叢林蜂巢的女王，一生氣就衝撞。", k:"boss", s:"jungle", p:"蜂巢", acc:["crown"] },
    { id:"ter-skeletron",       n:"骷髏王",       r:"SSR", t:"skel",      c:["#efe6d0","#c8bfa8","#000"], d:"地牢的守門人，晚上才會出現。", k:"boss", s:"dungeon", p:"地牢入口", acc:["tophat"] },
    { id:"ter-deerclops",       n:"獨眼巨鹿",     r:"SSR", t:"big",       c:["#8a7a6a","#5a4a3a","#3a2a1a"], d:"在暴風雪中出現的巨獸。", k:"boss", s:"snow", p:"雪原", acc:["horns#5a4a3a"] },
    { id:"ter-queen-slime",     n:"史萊姆皇后",   r:"E", t:"kingblob",  c:["#ff9ed8","#ffd1ee","#7be0ff"], d:"神聖之地的水晶史萊姆女王。", k:"boss", p:"神聖之地", acc:["gem#7be0ff","wings#ffd1ee"] },
    { id:"ter-twins",           n:"雙子魔眼",     r:"E", t:"eye",       c:["#f4f1ec","#c0392b","#7a7a7a"], d:"一隻射雷射、一隻噴火焰的機械雙眼。", k:"boss", s:"night", p:"夜空" },
    { id:"ter-destroyer",       n:"毀滅者",       r:"E", t:"worm",      c:["#7a8290","#4a505a","#ff3b3b"], d:"鋼鐵打造的巨型機械蠕蟲。", k:"boss", s:"night", p:"夜晚地表" },
    { id:"ter-skeletron-prime", n:"機械骷髏王",   r:"E", t:"skel",      c:["#9aa4b0","#5a6470","#ff3b3b"], d:"骷髏王的機械強化版，四隻手臂全是武器。", k:"boss", s:"night", p:"夜晚地表", acc:["sword","helmet#5a6470"] },
    { id:"ter-golem",           n:"石巨人",       r:"L", t:"big",       c:["#a0703f","#6b4a2b","#ffb300"], d:"叢林神廟深處的蜥蜴神像。", k:"boss", s:"jungle", p:"叢林神廟", acc:["crown#ffb300"] },
    { id:"ter-cultist",         n:"拜月教邪教徒", r:"L", t:"hood",      c:["#3a5aa0","#ffd54f","#7be0ff"], d:"在地牢門口舉行神秘儀式。", k:"boss", s:"dungeon", p:"地牢入口", acc:["staff#ffd54f"] },
    { id:"ter-wof",             n:"血肉之牆",     r:"E",  t:"lord",      c:["#c04a4a","#7a1a1a","#ffeb3b"], d:"打倒牠，世界就會進入困難模式。", k:"boss", s:"hell", p:"地獄", q:"世界的平衡，由我守護。", acc:["horns#7a1a1a"] },
    { id:"ter-plantera",        n:"世紀之花",     r:"L",  t:"plant",     c:["#3a9a3a","#2a7a2a","#ff6bb5"], d:"地下叢林中盛開的食人巨花。", k:"boss", s:"jungle", p:"地下叢林", acc:["leaf@9,4"] },
    { id:"ter-fishron",         n:"豬鯊公爵",     r:"UR",  t:"fish",      c:["#3a8fd0","#9ad6ff","#6be0a0"], d:"一半是豬、一半是鯊，全部都是麻煩。", k:"boss", s:"ocean", p:"海洋", acc:["wings#6be0a0"] },
    { id:"ter-eol",             n:"光之女皇",     r:"UR",  t:"butterfly", c:["#ffffff","#ff9ef0","#7be0ff"], d:"白天招惹她的話，一擊就結束了。", k:"boss", p:"神聖之地", q:"白天來見我，是你的勇氣，還是愚蠢？", acc:["halo","wings#ffffff"] },
    { id:"ter-moonlord",        n:"月亮領主",     r:"M",  t:"lord",      c:["#a8e0d8","#5a8a90","#3fe0b0"], d:"泰拉瑞亞的最終頭目，眼睛長在手掌上。", k:"boss", s:"space", p:"月球事件", q:"這個世界，終將屬於我。", acc:["gem#3fe0b0@5,1"] }
  ],
  groups: [
    { id:"g-ter-morning",  n:"森林的早晨", scene:"field",   members:["ter-bunny","ter-squirrel","ter-bird","ter-butterfly","ter-bunny:mini"] },
    { id:"g-ter-pond",     n:"池塘邊",     scene:"ocean",   members:["ter-goldfish","ter-frog","ter-goldfish:giant","ter-frog:shiny"] },
    { id:"g-ter-golden",   n:"點石成金",   scene:"field",   members:["ter-gold-frog","ter-gold-squirrel","ter-gold-bunny","ter-gold-goldfish","ter-gold-butterfly"], reward:{ legend:1, gold:3 } },
    { id:"g-ter-rainbow",  n:"史萊姆彩虹", scene:"field",   members:["ter-slime-green","ter-slime-blue","ter-slime-purple","ter-slime-red","ter-slime-yellow","ter-slime-rainbow"] },
    { id:"g-ter-climate",  n:"冷熱史萊姆", scene:"snow",    members:["ter-slime-ice","ter-slime-sand","ter-slime-jungle","ter-slime-ice:crystal"] },
    { id:"g-ter-rare-sl",  n:"稀有史萊姆", scene:"cave",    members:["ter-slime-black","ter-slime-rainbow","ter-pinky","ter-slime-gold"] },
    { id:"g-ter-bloodmoon",n:"血月之夜",   scene:"night",   members:["ter-zombie","ter-demon-eye","ter-eoc","ter-zombie:shadow","ter-demon-eye:shadow"] },
    { id:"g-ter-evil",     n:"邪惡之地",   scene:"corrupt", members:["ter-eater","ter-eow","ter-boc","ter-eater:giant"] },
    { id:"g-ter-under",    n:"地下探險",   scene:"cave",    members:["ter-mouse","ter-cave-bat","ter-skeleton","ter-mimic","ter-mimic:gold"] },
    { id:"g-ter-dungeon",  n:"地牢深處",   scene:"dungeon", members:["ter-wraith","ter-skeletron","ter-cultist","ter-skeletron:ancient"] },
    { id:"g-ter-hell",     n:"地獄居民",   scene:"hell",    members:["ter-fire-imp","ter-hellbat","ter-voodoo","ter-wof"] },
    { id:"g-ter-jungle",   n:"叢林之心",   scene:"jungle",  members:["ter-hornet","ter-queen-bee","ter-plantera","ter-golem"] },
    { id:"g-ter-mech",     n:"機械三王",   scene:"night",   members:["ter-twins","ter-destroyer","ter-skeletron-prime"] },
    { id:"g-ter-hallow",   n:"神聖之地",   scene:"field",   members:["ter-pixie","ter-queen-slime","ter-eol","ter-pixie:crystal"] },
    { id:"g-ter-skysea",   n:"天空與海洋", scene:"ocean",   members:["ter-harpy","ter-fishron","ter-harpy:giant"] },
    { id:"g-ter-snow",     n:"暴風雪",     scene:"snow",    members:["ter-deerclops","ter-slime-ice","ter-deerclops:ancient"] },
    { id:"g-ter-moon",     n:"月亮事件",   scene:"space",   members:["ter-cultist","ter-moonlord","ter-moonlord:cosmic"], reward:{ legend:2, gold:3 } }
  ]
});
