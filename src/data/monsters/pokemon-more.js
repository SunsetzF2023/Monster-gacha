import { addMonsters } from "../registry.js";

/* 寶可夢GO（續）：更多精靈
   欄位說明見 angry-birds.js */
addMonsters("寶可夢GO", [
  { id:"pk-rattata",   n:"小拉達",     r:"N", t:"bunny",  c:["#8a6aa8","#e8d8b8","#000000"], d:"哪裡都看得到牠。" },
  { id:"pk-pidgey",    n:"波波",       r:"N", t:"bird",   c:["#c8a06a","#f0e0b8","#e8b858"], d:"最常見的小鳥。" },
  { id:"pk-caterpie",  n:"綠毛蟲",     r:"N", t:"worm",   c:["#6ac84a","#c8f08a","#e53935"], d:"頭上的紅角是牠的驕傲。" },
  { id:"pk-weedle",    n:"獨角蟲",     r:"N", t:"worm",   c:["#e8a838","#f8d888","#e53935"], d:"尾巴上有毒針。" },
  { id:"pk-zubat",     n:"超音蝠",     r:"N", t:"bat",    c:["#4a5aa8","#8a8ad8","#a060d0"], d:"洞穴裡一直在叫。" },
  { id:"pk-oddish",    n:"走路草",     r:"N", t:"blob",   c:["#4a6aa8","#6ac84a","#3a8a3a"], d:"晚上會出來走一走。" },
  { id:"pk-magnemite", n:"小磁怪",     r:"N", t:"robot",  c:["#a8b8c8","#d8e0e8","#e53935"], d:"靠磁力漂浮的小零件。" },
  { id:"pk-meowth",    n:"喵喵",       r:"N", t:"cat",    c:["#f0e0b8","#d8b878","#ffd54f"], d:"額頭上的金幣是牠的寶貝。" },
  { id:"pk-slowpoke",  n:"呆呆獸",     r:"N", t:"belly",  c:["#f08aa0","#f8d8d8","#000000"], d:"過了五秒才發現被咬。" },
  { id:"pk-geodude",   n:"小拳石",     r:"N", t:"cube",   c:["#8a8a8a","#b8b8b8","#000000"], d:"常被當成石頭踩到。" },
  { id:"pk-psyduck",   n:"可達鴨",     r:"R", t:"chicken",c:["#f4d03f","#fff3b0","#f5a623"], d:"整天頭痛。" },
  { id:"pk-ponyta",    n:"小火馬",     r:"R", t:"quad",   c:["#f8f0d8","#ff8a3a","#ffd54f"], d:"鬃毛是燃燒的火焰。", acc:["flame"] },
  { id:"pk-clefairy",  n:"皮皮",       r:"R", t:"belly",  c:["#f8c8d8","#fff0f4","#000000"], d:"月圓的夜晚會跳舞。" },
  { id:"pk-vulpix",    n:"六尾",       r:"R", t:"quad",   c:["#e8703a","#f8c8a8","#ffffff"], d:"六條尾巴很蓬鬆。" },
  { id:"pk-onix",      n:"大岩蛇",     r:"SR", t:"serpent",c:["#8a8a8a","#b8b8b8","#000000"], d:"一路挖洞的石頭長蛇。" },
  { id:"pk-lapras",    n:"拉普拉斯",   r:"SR", t:"turtle", c:["#5a98d8","#d8e8f8","#8a8a8a"], d:"會載人渡海的溫柔精靈。" },
  { id:"pk-lucario",   n:"路卡利歐",   r:"SR", t:"tall",   c:["#4a7ac8","#f0d878","#2a2a2a"], d:"能感應別人的波動。" },
  { id:"pk-aerodactyl",n:"化石翼龍",   r:"SSR", t:"dragon",c:["#9a8aa8","#c8b8d8","#6a5a8a"], d:"從琥珀裡復活的遠古翼龍。" },
  { id:"pk-charizard", n:"噴火龍",     r:"SSR", t:"dragon",c:["#f08a3a","#f8d898","#3a8a9a"], d:"尾巴的火焰越燒越旺。" },
  { id:"pk-blastoise", n:"水箭龜",     r:"SSR", t:"turtle",c:["#3a8ad8","#c8a868","#efe6d0"], d:"背上的水砲能打穿鋼板。" },
  { id:"pk-venusaur",  n:"妙蛙花",     r:"SSR", t:"belly", c:["#5ac8a8","#e8688a","#3a8a3a"], d:"背上的大花在陽光下綻放。" },
  { id:"pk-articuno",  n:"急凍鳥",     r:"E", t:"bird",    c:["#7ac8f0","#e8faff","#3a6ad8"], d:"傳說中的冰之鳥。", s:"snow", p:"雪山" },
  { id:"pk-zapdos",    n:"閃電鳥",     r:"E", t:"bird",    c:["#ffd54f","#fff3b0","#000000"], d:"傳說中的雷之鳥。", acc:["bolt"] },
  { id:"pk-moltres",   n:"火焰鳥",     r:"E", t:"bird",    c:["#ffb040","#ff4a20","#ffd54f"], d:"傳說中的火之鳥。", acc:["flame"], s:"hell", p:"火山" },
  { id:"pk-tyranitar", n:"班基拉斯",   r:"E", t:"big",     c:["#5a8a5a","#3a6a3a","#8a3a3a"], d:"一發怒就能移山。", k:"boss" },
  { id:"pk-rayquaza",  n:"烈空坐",     r:"L", t:"serpent", c:["#3a9a5a","#8ad8a8","#ffd54f"], d:"住在大氣層之上的傳說龍。", k:"boss", s:"space", p:"臭氧層" }
]);
