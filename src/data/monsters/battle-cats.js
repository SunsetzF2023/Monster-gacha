import { addGame } from "../registry.js";

/* 貓咪大戰爭
   欄位說明見 angry-birds.js */
addGame("貓咪大戰爭", {
  scene: "field", place: "世界地圖",
  monsters: [
    { id:"bc-cat",     n:"貓咪",         r:"N",   t:"cat",     c:["#ffffff","#f0eae0","#000"], d:"一切的起點。便宜、量多、會往前走。" },
    { id:"bc-tank",    n:"坦克貓",       r:"N",   t:"tallcat", c:["#ffffff","#f0eae0","#000"], d:"高高的一堵牆，專門負責挨打。" },
    { id:"bc-axe",     n:"戰鬥貓",       r:"N",   t:"cat",     c:["#ffffff","#f0eae0","#000"], d:"手上拿著斧頭，表情很認真。", acc:["axe"] },
    { id:"bc-gross",   n:"噁心貓",       r:"R",   t:"legcat",  c:["#ffffff","#f0eae0","#000"], d:"腳特別長，攻擊距離也特別長。" },
    { id:"bc-cow",     n:"牛貓",         r:"R",   t:"quad",    c:["#ffffff","#3a3a3a","#000"], d:"跑得飛快，一下就衝到敵陣。", acc:["glasses#3a3a3a@0,1"] },
    { id:"bc-bird",    n:"鳥貓",         r:"R",   t:"bird",    c:["#ffffff","#f0eae0","#ffb300"], d:"會飛的貓。不要問為什麼。", acc:["wings#ffffff"] },
    { id:"bc-fish",    n:"魚貓",         r:"R",   t:"fish",    c:["#ffffff","#f0eae0","#ff8a80"], d:"上半身是貓，下半身是魚，攻擊力很高。", acc:["horns#ffffff@2,0"] },
    { id:"bc-lizard",  n:"龍貓",         r:"SR",  t:"dragon",  c:["#ffffff","#f0eae0","#7ac0a0"], d:"會從遠處噴火的貓。" },
    { id:"bc-titan",   n:"巨神貓",       r:"SR",  t:"big",     c:["#ffffff","#f0eae0","#5a4a3a"], d:"肌肉發達的巨大貓咪，一拳打飛一片。" },
    { id:"bc-doge",    n:"狗仔",         r:"N",   t:"quad",    c:["#e0c090","#c09060","#000"], d:"敵人陣營最常見的小狗。", p:"敵人陣營" },
    { id:"bc-snache",  n:"蛇蛇",         r:"N",   t:"worm",    c:["#7ac05a","#4a8a3a","#e53935"], d:"在地上扭來扭去，攻擊很頻繁。", p:"敵人陣營" },
    { id:"bc-hippoe",  n:"河馬將",       r:"R",   t:"belly",   c:["#a0a8b8","#c8d0e0","#000"], d:"體型龐大的河馬，血量很厚。", p:"敵人陣營" },
    { id:"bc-bahamut", n:"狂亂的巴哈姆特貓", r:"E", t:"dragon", c:["#ffffff","#e53935","#ffd54f"], d:"失控的究極貓，傳說中的強力角色。", acc:["wings#ffffff","horns#ffd54f"] },
    { id:"bc-god",     n:"貓神",         r:"UR",  t:"human",   c:["#ffffff","#ffd54f","#ffffff"], d:"一切貓咪的神。據說在看著你轉蛋。", k:"boss", s:"space", p:"宇宙", q:"再轉一次吧，喵。", acc:["halo","cape#ffd54f"] }
  ],
  groups: [
    { id:"g-bc-basic",  n:"基本貓",   scene:"field",  members:["bc-cat","bc-tank","bc-axe","bc-gross","bc-cow"] },
    { id:"g-bc-evolve", n:"進階貓",   scene:"field",  members:["bc-bird","bc-fish","bc-lizard","bc-titan"] },
    { id:"g-bc-enemy",  n:"敵人軍團", scene:"desert", members:["bc-doge","bc-snache","bc-hippoe","bc-doge:giant"] },
    { id:"g-bc-legend", n:"貓咪傳說", scene:"space",  members:["bc-bahamut","bc-god","bc-cat:cosmic"], reward:{ legend:1, gold:2 } }
  ]
});
