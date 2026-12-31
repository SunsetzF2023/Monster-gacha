import { addMonsters } from "../registry.js";

/* Minecraft（續）：更多生物
   欄位說明見 angry-birds.js */
addMonsters("Minecraft", [
  /* ---------- 動物 ---------- */
  { id:"mc-wolf",       n:"狼",       r:"N", t:"quad",   c:["#cfd4d8","#9aa0a6","#2c3e50"], d:"餵牠骨頭，牠就會成為你的朋友。", k:"critter", p:"針葉林" },
  { id:"mc-cat",        n:"貓",       r:"N", t:"cat",    c:["#c8a46a","#f0e0b8","#000000"], d:"一出現，苦力怕就嚇跑了。", k:"critter", s:"village", p:"村莊" },
  { id:"mc-rabbit",     n:"兔子",     r:"N", t:"bunny",  c:["#b08a60","#e8d8b8","#000000"], d:"蹦蹦跳跳，最愛胡蘿蔔。", k:"critter" },
  { id:"mc-fox",        n:"狐狸",     r:"N", t:"quad",   c:["#e8761a","#fff0d8","#2a1a0a"], d:"夜裡偷甜莓的小賊。", k:"critter", p:"針葉林" },
  { id:"mc-bee",        n:"蜜蜂",     r:"N", t:"bee",    c:["#ffc93c","#2a2a2a","#ffffff"], d:"被惹毛之後，螫完自己也完了。", k:"critter", p:"花叢" },
  { id:"mc-parrot",     n:"鸚鵡",     r:"N", t:"bird",   c:["#e53935","#3f7fe0","#ffd54f"], d:"會學怪物的叫聲。", k:"critter", s:"jungle", p:"叢林" },
  { id:"mc-squid",      n:"魷魚",     r:"N", t:"blob",   c:["#2a3a6a","#4a5a9a","#ffffff"], d:"被打到就噴墨汁。", k:"critter", s:"ocean", p:"海洋" },
  { id:"mc-pufferfish", n:"河豚",     r:"N", t:"fish",   c:["#e8c13a","#f8e88a","#000000"], d:"一緊張就鼓成球。", k:"critter", s:"ocean", p:"海洋" },
  { id:"mc-bat",        n:"蝙蝠",     r:"N", t:"bat",    c:["#4a3a3a","#7a6a6a","#ffffff"], d:"洞穴裡到處亂飛。", k:"critter", s:"cave", p:"洞穴" },
  { id:"mc-villager",   n:"村民",     r:"N", t:"human",  c:["#d8b890","#5a3a1a","#8a6a4a"], d:"只會說「嗯」。", k:"critter", s:"village", p:"村莊" },
  { id:"mc-polar-bear", n:"北極熊",   r:"R", t:"quad",   c:["#f0f4f8","#c8d8e8","#2c3e50"], d:"帶著熊寶寶的時候最危險。", k:"critter", s:"snow", p:"雪原" },
  { id:"mc-panda",      n:"熊貓",     r:"R", t:"panda",  c:["#f0f0f0","#2a2a2a","#000000"], d:"整天吃竹子，偶爾打噴嚏。", k:"critter", s:"jungle", p:"竹林" },
  { id:"mc-dolphin",    n:"海豚",     r:"R", t:"fish",   c:["#7a98b8","#d8e8f0","#ffffff"], d:"會帶你去找寶藏。", k:"critter", s:"ocean", p:"海洋" },
  /* ---------- 怪物 ---------- */
  { id:"mc-cave-spider",n:"洞穴蜘蛛", r:"N", t:"spider", c:["#1a4a5a","#3a8a9a","#e53935"], d:"小小隻，但有毒。", s:"cave", p:"廢棄礦坑" },
  { id:"mc-silverfish", n:"蠹魚",     r:"N", t:"worm",   c:["#8a8a9a","#c8c8d8","#000000"], d:"躲在石頭裡，一敲就跑出來。", s:"cave", p:"要塞" },
  { id:"mc-drowned",    n:"溺屍",     r:"N", t:"zombie", c:["#3a8a8a","#6ac8c0","#2a4a5a"], d:"在水裡待太久的殭屍。", s:"ocean", p:"海洋" },
  { id:"mc-husk",       n:"屍殼",     r:"N", t:"zombie", c:["#c8a870","#a08850","#6a5a30"], d:"在沙漠裡不怕太陽的殭屍。", s:"desert", p:"沙漠" },
  { id:"mc-stray",      n:"流浪者",   r:"N", t:"skel",   c:["#c8dff0","#8ab0d0","#ffffff"], d:"會射出緩速箭的冰骷髏。", s:"snow", p:"雪原" },
  { id:"mc-piglin",     n:"豬布林",   r:"N", t:"pig",    c:["#e8a898","#c07858","#ffd54f"], d:"看到金子就開心。", s:"hell", p:"地獄" },
  { id:"mc-zombie-piglin", n:"殭屍豬布林", r:"N", t:"zombie", c:["#c88070","#6a8a4a","#ffd54f"], d:"不惹牠就不會動。", s:"hell", p:"地獄" },
  { id:"mc-magma-cube", n:"熔岩怪",   r:"N", t:"blob",   c:["#5a1a0a","#ff6a00","#ffd040"], d:"會彈跳的岩漿球。", s:"hell", p:"地獄" },
  { id:"mc-pillager",   n:"掠奪者",   r:"R", t:"human",  c:["#6a6a7a","#4a4a5a","#c0392b"], d:"拿著弩，成群襲擊村莊。", s:"village", p:"村莊" },
  { id:"mc-witch",      n:"女巫",     r:"R", t:"hood",   c:["#4a2a6a","#6a8a3a","#a0ffa0"], d:"愛丟藥水的鄰居。", s:"night", p:"沼澤" },
  { id:"mc-vex",        n:"惱鬼",     r:"R", t:"ghost",  c:["#a0b8d8","#d8e8f8","#e53935"], d:"穿牆而來的小幽靈。", s:"dungeon", p:"林地府邸" },
  { id:"mc-phantom",    n:"幻翼",     r:"R", t:"bat",    c:["#3a4a8a","#5a6aba","#7be0ff"], d:"失眠的人，頭上總會有牠。", s:"night", p:"夜空" },
  { id:"mc-iron-golem", n:"鐵傀儡",   r:"R", t:"big",    c:["#c8c8c8","#8a8a8a","#4a8a3a"], d:"村莊的守護者，身上長著藤蔓。", s:"village", p:"村莊" },
  { id:"mc-shulker",    n:"界伏蚌",   r:"R", t:"cube",   c:["#9a6aca","#c8a0ea","#ffeb3b"], d:"躲在殼裡射出追蹤子彈。", s:"space", p:"終界城" },
  { id:"mc-wither-skeleton", n:"凋零骷髏", r:"SR", t:"skel", c:["#3a3a3a","#1a1a1a","#e53935"], d:"打中會讓你凋零。", s:"hell", p:"地獄要塞" },
  { id:"mc-ravager",    n:"劫掠獸",   r:"SR", t:"big",    c:["#6a5a5a","#3a3030","#c0392b"], d:"破壞力十足的巨獸。", s:"village", p:"村莊" },
  { id:"mc-elder-guardian", n:"遠古守衛者", r:"SSR", t:"eye", c:["#8ab8c8","#c8e8f0","#e8a830"], d:"讓你挖礦變得好疲勞。", s:"ocean", p:"海底神殿" }
]);
