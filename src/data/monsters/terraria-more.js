import { addMonsters } from "../registry.js";

/* 泰拉瑞亞（續）：更多雜兵與小動物
   欄位說明見 angry-birds.js */
addMonsters("泰拉瑞亞", [
  /* ---------- 小動物 ---------- */
  { id:"ter-penguin",   n:"企鵝",     r:"N", t:"bird",   c:["#2c3e50","#ecf0f1","#f5a623"], d:"在雪地裡搖搖晃晃地散步。", k:"critter", s:"snow", p:"雪原" },
  { id:"ter-duck",      n:"鴨子",     r:"N", t:"chicken",c:["#f4d03f","#fff3b0","#f39c12"], d:"嘎嘎，池塘是我家。", k:"critter", s:"ocean", p:"池塘" },
  { id:"ter-raven",     n:"烏鴉",     r:"N", t:"bird",   c:["#2b2b3a","#4a4a60","#f5a623"], d:"夜裡站在樹梢上盯著你。", k:"critter", s:"night", p:"夜晚森林" },
  { id:"ter-turtle",    n:"海龜",     r:"N", t:"turtle", c:["#58a05a","#c9b27a","#2e6b3a"], d:"慢慢游，反正不趕時間。", k:"critter", s:"ocean", p:"海洋" },
  { id:"ter-crab",      n:"螃蟹",     r:"N", t:"spider", c:["#e5533d","#ff8a6a","#000000"], d:"橫著走是我的原則。", k:"critter", s:"ocean", p:"海灘" },
  { id:"ter-clownfish", n:"小丑魚",   r:"N", t:"fish",   c:["#ff7a1a","#ffffff","#000000"], d:"躲在海葵裡，誰也找不到我。", k:"critter", s:"ocean", p:"海洋" },
  { id:"ter-ladybug",   n:"瓢蟲",     r:"N", t:"bee",    c:["#e53935","#222222","#000000"], d:"背上的圓點是天生的。", k:"critter", p:"花叢" },
  { id:"ter-firefly",   n:"螢火蟲",   r:"N", t:"bee",    c:["#c8e63a","#fff59d","#000000"], d:"夜裡提著小燈籠。", k:"critter", s:"night", p:"夜晚森林" },
  { id:"ter-snail",     n:"蝸牛",     r:"N", t:"turtle", c:["#b08968","#e6ccb2","#7f5539"], d:"背著房子旅行。", k:"critter", p:"草叢" },
  { id:"ter-earthworm", n:"蚯蚓",     r:"N", t:"worm",   c:["#d98a8a","#f3b6b6","#000000"], d:"下雨天最想出門曬太陽。", k:"critter", p:"泥土" },
  { id:"ter-seahorse",  n:"海馬",     r:"R", t:"fish",   c:["#ffb703","#fb8500","#023047"], d:"爸爸負責生寶寶。", k:"critter", s:"ocean", p:"海洋" },
  /* ---------- 雜兵 ---------- */
  { id:"ter-piranha",   n:"食人魚",   r:"N", t:"fish",   c:["#4a7c8c","#e86a50","#ffffff"], d:"牙齒比腦袋大。", s:"ocean", p:"海洋" },
  { id:"ter-jellyfish", n:"水母",     r:"N", t:"blob",   c:["#ff9ec9","#ffd1e6","#ffffff"], d:"漂亮，但別碰。", s:"ocean", p:"海洋" },
  { id:"ter-antlion",   n:"蟻獅",     r:"N", t:"spider", c:["#c9a15a","#e8cf93","#7a5a2a"], d:"躲在沙裡等獵物上門。", s:"desert", p:"沙漠" },
  { id:"ter-scorpion",  n:"沙漠蠍",   r:"N", t:"spider", c:["#d9a441","#f3d58a","#a0522d"], d:"尾巴比脾氣還毒。", s:"desert", p:"沙漠" },
  { id:"ter-snake",     n:"叢林蛇",   r:"N", t:"serpent",c:["#4c9a3a","#a8d86a","#e8c13a"], d:"藏在藤蔓裡偷看你。", s:"jungle", p:"叢林" },
  { id:"ter-ice-bat",   n:"冰蝙蝠",   r:"N", t:"bat",    c:["#8fd8ff","#e8faff","#ffffff"], d:"翅膀一揮就掉冰渣。", s:"snow", p:"冰洞" },
  { id:"ter-goblin-peon",  n:"哥布林苦工", r:"N", t:"goblin", c:["#5a8a4a","#8a6a4a","#000000"], d:"軍隊裡最基層的苦力。", p:"哥布林軍隊" },
  { id:"ter-goblin-thief", n:"哥布林盜賊", r:"N", t:"goblin", c:["#6a8a5a","#4a4a6a","#000000"], d:"專偷你背包裡的小東西。", p:"哥布林軍隊" },
  { id:"ter-angry-bones",  n:"憤怒骷髏",   r:"N", t:"skel",   c:["#e8e2d0","#b8b0a0","#c0392b"], d:"永遠在生氣的白骨。", s:"dungeon", p:"地牢" },
  { id:"ter-shark",     n:"鯊魚",     r:"R", t:"fish",   c:["#6c7a89","#dfe6e9","#e74c3c"], d:"背鰭一露出水面就糟了。", s:"ocean", p:"海洋" },
  { id:"ter-vulture",   n:"禿鷹",     r:"R", t:"bird",   c:["#7a5c3a","#c9a97a","#d84a3a"], d:"在沙漠上空盤旋等著。", s:"desert", p:"沙漠" },
  { id:"ter-mummy",     n:"木乃伊",   r:"R", t:"zombie", c:["#e8ddc0","#cdbf98","#c0392b"], d:"繃帶底下的事，別問。", s:"desert", p:"沙漠" },
  { id:"ter-wolf",      n:"狼",       r:"R", t:"quad",   c:["#8d99a6","#dfe6ed","#2c3e50"], d:"在雪地裡成群出沒。", s:"snow", p:"雪原" },
  { id:"ter-goblin-archer", n:"哥布林弓箭手", r:"R", t:"goblin", c:["#4a7a5a","#8a5a3a","#000000"], d:"躲在後面放冷箭。", p:"哥布林軍隊" },
  { id:"ter-skel-archer",   n:"骷髏弓箭手",   r:"R", t:"skel",   c:["#e8e2d0","#a08a5a","#000000"], d:"明明沒有眼睛，卻射得很準。", s:"cave", p:"地下洞穴" },
  { id:"ter-ice-elemental", n:"冰元素",       r:"R", t:"ghost",  c:["#9ad8ff","#e8faff","#ffffff"], d:"冷冷地看著你，連呼吸都結冰。", s:"snow", p:"冰洞" },
  { id:"ter-lava-slime",    n:"岩漿史萊姆",   r:"R", t:"blob",   c:["#ff6a00","#ffb070","#000000"], d:"摸一下就燙傷。", s:"hell", p:"地獄" },
  { id:"ter-dark-caster",   n:"黑暗術士",     r:"R", t:"hood",   c:["#3a3a6a","#6a3a8a","#7be0ff"], d:"在地牢裡唸著聽不懂的咒語。", s:"dungeon", p:"地牢" },
  { id:"ter-wyvern",        n:"飛龍",         r:"SR", t:"dragon", c:["#6ac6e8","#e8faff","#f5d442"], d:"住在天空浮島上的長身巨龍。", p:"天空浮島" },
  { id:"ter-bone-serpent",  n:"骨蛇",         r:"SR", t:"serpent",c:["#efe6d0","#c8bfa8","#c0392b"], d:"由一節節白骨組成的蛇。", s:"hell", p:"地獄" }
]);
