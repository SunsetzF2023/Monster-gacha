import { addGame } from "../registry.js";

/* 經典手遊：勇者鬥惡龍、植物大戰殭屍、部落衝突、皇室戰爭、Minecraft、Among Us、星際戰士、神廟逃亡、割繩子
   欄位說明見 angry-birds.js */

addGame("勇者鬥惡龍", {
  scene: "field", place: "冒險原野",
  monsters: [
    { id:"dq-slime",     n:"史萊姆",         r:"N",   t:"blob",     c:["#3fa9f5","#7cc8ff","#000"], d:"冒險者遇到的第一隻怪物，笑容可掬。" },
    { id:"dq-she-slime", n:"史萊姆貝斯",     r:"R",   t:"blob",     c:["#ff8a3d","#ffb27a","#000"], d:"橘色的史萊姆，比藍色的稍微強一點。", acc:["bow"] },
    { id:"dq-metal",     n:"金屬史萊姆",     r:"SR",  t:"blob",     c:["#b0bec5","#eceff1","#000"], d:"經驗值極高，但一下子就逃跑了。", acc:["glasses"] },
    { id:"dq-liquid",    n:"液態金屬史萊姆", r:"SSR", t:"blob",     c:["#90a4ae","#cfd8dc","#000"], d:"傳說級的經驗寶庫，遇到等於中彩票。", acc:["halo#cfd8dc"] },
    { id:"dq-king",      n:"國王史萊姆",     r:"L",  t:"kingblob", c:["#1e88e5","#7cc8ff","#ffd54f"], d:"八隻史萊姆合體而成，頭戴王冠。", acc:["cape#c62828"] }
  ],
  groups: [
    { id:"g-dq-slimes", n:"史萊姆家族", scene:"field", members:["dq-slime","dq-she-slime","dq-metal","dq-liquid","dq-king","dq-slime:giant"] }
  ]
});

addGame("植物大戰殭屍", {
  scene: "lawn", place: "前院草坪",
  monsters: [
    { id:"pvz-basic",      n:"普通殭屍", r:"N",   t:"zombie", c:["#6d4c41","#9ccc65","#5d4037"], d:"只想進屋吃腦子的上班族。" },
    { id:"pvz-cone",       n:"路障殭屍", r:"N",   t:"zombie", c:["#6d4c41","#9ccc65","#ff7043"], d:"頭頂交通錐，耐打兩倍。", acc:["cone"] },
    { id:"pvz-bucket",     n:"鐵桶殭屍", r:"R",   t:"zombie", c:["#6d4c41","#9ccc65","#9e9e9e"], d:"戴著鐵桶，豌豆射手的噩夢。", acc:["bucket"] },
    { id:"pvz-pole",       n:"撐竿殭屍", r:"R",   t:"zombie", c:["#eeeeee","#9ccc65","#5d4037"], d:"會跳過第一株植物的運動健將。", acc:["band#ffffff"] },
    { id:"pvz-gargantuar", n:"巨人殭屍", r:"E", t:"big",    c:["#8bc34a","#6d4c41","#5d4037"], d:"背著小鬼殭屍，一錘砸平植物。", acc:["axe#8d6e4b"] },
    { id:"pvz-zomboss",    n:"殭屍博士", r:"UR",  t:"marine", c:["#78909c","#9ccc65","#e53935"], d:"駕駛巨型機器人的最終頭目。", k:"boss", acc:["horns#cfd8dc"] }
  ],
  groups: [
    { id:"g-pvz-parade", n:"殭屍大遊行", scene:"lawn", members:["pvz-basic","pvz-cone","pvz-bucket","pvz-pole","pvz-basic:mini","pvz-cone:giant"] },
    { id:"g-pvz-final",  n:"屋頂決戰",   scene:"lawn", members:["pvz-gargantuar","pvz-gargantuar:giant","pvz-zomboss"], reward:{ gold:3 } }
  ]
});

addGame("部落衝突", {
  scene: "village", place: "部落村莊",
  monsters: [
    { id:"coc-goblin", n:"哥布林",   r:"N",   t:"goblin", c:["#66bb6a","#8d6e63","#000"], d:"只對金幣和聖水有興趣。", acc:["band#3e6db5"] },
    { id:"coc-giant",  n:"巨人",     r:"R",   t:"big",    c:["#ffcc80","#8d6e63","#e65100"], d:"專挑防禦建築下手的肉盾。", acc:["band#e65100@2,2"] },
    { id:"coc-dragon", n:"飛龍",     r:"SR",  t:"dragon", c:["#e53935","#ffcc80","#5d4037"], d:"從空中噴火，範圍傷害。", acc:["wings#e57373"] },
    { id:"coc-pekka",  n:"皮卡超人", r:"SSR", t:"marine", c:["#37474f","#5e35b1","#ab47bc"], d:"全身裝甲，一擊重創。", acc:["horns#7e57c2","sword"] }
  ],
  groups: [
    { id:"g-coc-raid", n:"部落突擊隊", scene:"village", members:["coc-goblin","coc-giant","coc-dragon","coc-pekka","coc-dragon:shadow"] }
  ]
});

addGame("皇室戰爭", {
  scene: "arena", place: "皇室競技場",
  monsters: [
    { id:"cr-skeleton",   n:"骷髏兵",       r:"N",  t:"skel",   c:["#f5f1e6","#cccccc","#000"], d:"三隻一組，便宜又煩人。" },
    { id:"cr-spear",      n:"哥布林投矛手", r:"R",  t:"goblin", c:["#4caf50","#3e6db5","#000"], d:"躲在後排丟長矛。", acc:["staff#8d6e4b"] },
    { id:"cr-minipekka",  n:"迷你皮卡",     r:"SR", t:"marine", c:["#455a64","#263238","#4fc3f7"], d:"嘴上說著鬆餅，手上拆著塔。", acc:["sword"] }
  ],
  groups: [
    { id:"g-cr-trio", n:"骷髏大軍", scene:"arena", members:["cr-skeleton:mini","cr-skeleton","cr-skeleton:giant","cr-spear","cr-minipekka"] }
  ]
});

addGame("Minecraft", {
  scene: "blocks", place: "主世界",
  monsters: [
    { id:"mc-zombie",       n:"殭屍",   r:"N",  t:"zombie",  c:["#1e88e5","#4caf50","#2e7d32"], d:"晚上出現，白天會燒起來。" },
    { id:"mc-creeper",      n:"苦力怕", r:"R",  t:"creeper", c:["#4caf50","#81c784","#000"], d:"悄悄靠近，然後……嘶——" },
    { id:"mc-skeleton",   n:"骷髏",     r:"N",   t:"skel",    c:["#d8d8d8","#a8a8a8","#000"], d:"站在遠處放冷箭，白天會躲在樹蔭下。", acc:["staff#8d6e4b"] },
    { id:"mc-spider",     n:"蜘蛛",     r:"N",   t:"spider",  c:["#3a3030","#2a2020","#e53935"], d:"可以爬牆，晚上會主動攻擊。" },
    { id:"mc-slime",      n:"史萊姆",   r:"N",   t:"cube",    c:["#7ed957","#5fb83f","#000"], d:"方方正正的史萊姆，打碎會分裂成小塊。", s:"cave", p:"沼澤洞穴" },
    { id:"mc-pig",        n:"豬",       r:"N",   t:"quad",    c:["#f5a3b5","#e07a90","#000"], d:"騎上去要用蘿蔔釣竿。", k:"critter" },
    { id:"mc-chicken",    n:"雞",       r:"N",   t:"chicken", c:["#ffffff","#ffb300","#e53935"], d:"偶爾會下一顆蛋。", k:"critter" },
    { id:"mc-cow",        n:"牛",       r:"N",   t:"quad",    c:["#5d4037","#f4f1ec","#000"], d:"拿桶子靠近就有牛奶。", k:"critter", acc:["horns#efe6d0@0,-1"] },
    { id:"mc-sheep",      n:"羊",       r:"N",   t:"quad",    c:["#f4f1ec","#d7ccc8","#000"], d:"可以剪毛，也可以染成任何顏色。", k:"critter" },
    { id:"mc-enderman",   n:"終界使者", r:"SR",   t:"tall",    c:["#1a1a1a","#2a2a2a","#ce93d8"], d:"不要直視牠的眼睛。牠會偷走方塊。" },
    { id:"mc-blaze",      n:"烈焰人",   r:"R",   t:"robot",   c:["#ffb300","#ff6a00","#3a2a00"], d:"在地獄要塞裡噴火球。", s:"hell", p:"地獄要塞", acc:["flame@4,-3"] },
    { id:"mc-guardian",   n:"守衛者",   r:"R",   t:"eye",     c:["#5aa8a0","#d68a3a","#e53935"], d:"海底神殿的看門魚，會發射雷射。", s:"ocean", p:"海底神殿", acc:["spikes#d68a3a@2,-1"] },
    { id:"mc-axolotl",    n:"美西螈",   r:"SR",   t:"frog",    c:["#ffb3cf","#ff7eb6","#000"], d:"在水底裝死回血的小可愛。", k:"critter", s:"ocean", p:"繁茂洞穴" },
    { id:"mc-ghast",      n:"惡魂",     r:"SR",  t:"ghast",   c:["#f4f1ec","#d7d7d7","#000"], d:"在地獄天空哭泣，吐出火球。", s:"hell", p:"地獄" },
    { id:"mc-wither",     n:"凋零",     r:"E", t:"wither",  c:["#2a2a2a","#4a4a4a","#000"], d:"三個頭的亡靈頭目，召喚它要用靈魂沙。", k:"boss", s:"night", p:"主世界夜空" },
    { id:"mc-warden",     n:"伏守者",   r:"L", t:"big",     c:["#0f3a40","#1a5a60","#5ae0e0"], d:"看不見，但聽得到你的每一步。", k:"boss", s:"cave", p:"深暗之域", acc:["horns#5ae0e0"] },
    { id:"mc-ender-dragon", n:"終界龍", r:"M", t:"dragon",  c:["#212121","#424242","#ce93d8"], d:"盤踞在終界的最終頭目。", k:"boss", s:"space", p:"終界", acc:["wings#424242"] }
  ],
  groups: [
    { id:"g-mc-night",  n:"方塊世界的夜晚", scene:"night",  members:["mc-zombie","mc-creeper","mc-skeleton","mc-spider","mc-enderman"] },
    { id:"g-mc-farm",   n:"方塊農場",       scene:"blocks", members:["mc-pig","mc-chicken","mc-cow","mc-sheep","mc-pig:giant"] },
    { id:"g-mc-nether", n:"地獄之旅",       scene:"hell",   members:["mc-blaze","mc-ghast","mc-wither","mc-blaze:shadow"] },
    { id:"g-mc-bosses", n:"方塊三巨頭",     scene:"space",  members:["mc-ender-dragon","mc-wither","mc-warden"], reward:{ legend:1, gold:2 } }
  ]
});

addGame("Among Us", {
  scene: "space", place: "太空船",
  monsters: [
    { id:"au-impostor", n:"內鬼", r:"SR", t:"crew", c:["#e53935","#b71c1c","#9ad6ea"], d:"看起來跟其他船員一模一樣。", acc:["antenna#e53935"] }
  ]
});

addGame("星際戰士", {
  scene: "space", place: "前線星球",
  monsters: [
    { id:"sm-marine",  n:"星際戰士",      r:"SR",  t:"marine", c:["#1565c0","#0d47a1","#ef5350"], d:"全副動力裝甲的精英戰士。", acc:["sword#90caf9"] },
    { id:"sm-captain", n:"星際戰士·連長", r:"SSR", t:"marine", c:["#ffd54f","#1565c0","#ef5350"], d:"金色鎧甲，率領整個連隊衝鋒。", acc:["cape#c62828","sword#fff176"] }
  ]
});

addGame("神廟逃亡", {
  scene: "jungle", place: "古神廟",
  monsters: [
    { id:"tr-monkey",      n:"惡魔猴",     r:"R",   t:"monkey", c:["#5d4037","#a1887f","#e53935"], d:"你偷了神像，牠們就一直追。" },
    { id:"tr-monkey-boss", n:"惡魔猴首領", r:"SSR", t:"monkey", c:["#3e2723","#8d6e63","#ffeb3b"], d:"跑得最快的那一隻，眼睛會發光。", acc:["horns#ffeb3b"] }
  ],
  groups: [
    { id:"g-temple-run", n:"神廟大逃亡", scene:"jungle", members:["tr-monkey:mini","tr-monkey","tr-monkey:giant","tr-monkey-boss"] }
  ]
});

addGame("割繩子", {
  scene: "field", place: "紙箱",
  monsters: [
    { id:"ctr-omnom", n:"小怪物", r:"SR", t:"blob", c:["#7cc242","#a5d86b","#000"], d:"只要有糖果，牠什麼都願意等。", acc:["antenna#7cc242"] }
  ]
});
