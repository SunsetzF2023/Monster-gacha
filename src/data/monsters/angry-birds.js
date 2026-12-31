import { addGame } from "../registry.js";

/* 憤怒鳥
   怪物欄位：id 代號(發布後不要改) | n 名稱 | r 稀有度 N/R/SR/SSR/UR | t 像素模板 | c [主色,副色,點綴色] | d 簡介
   選填：k "critter"小動物 / "boss"頭目 | gold:1 金色 | s 場景 | p 地點 | q 專屬台詞 */
addGame("憤怒鳥", {
  scene: "sky", place: "豬島",
  monsters: [
    { id:"ab-pig",      n:"小綠豬", r:"N",   t:"pig",  c:["#7ed957","#4fa83a","#000"], d:"偷蛋集團的基層成員，數量多，一碰就倒。" },
    { id:"ab-helmet",   n:"頭盔豬", r:"R",   t:"pig",  c:["#6cc94a","#3f8f2d","#999"], d:"戴上頭盔後終於能撐過第二下。", acc:["helmet"] },
    { id:"ab-mustache", n:"鬍子豬", r:"SR",  t:"pig",  c:["#5fb83f","#8a5a2b","#000"], d:"留著大鬍子的資深豬，負責指揮攻城。", acc:["mustache@3,9"] },
    { id:"ab-king",     n:"國王豬", r:"UR", t:"pig",  c:["#8ee86a","#4fa83a","#ffd700"], d:"偷蛋行動的最高指揮，最愛的食物是鳥蛋。", k:"boss", acc:["crown","cape"] },
    { id:"ab-red",      n:"胖紅",   r:"R",   t:"bird", c:["#e53935","#f5d6b8","#ffb300"], d:"脾氣暴躁的紅鳥，開局第一發。", acc:["horns#2a1a10@2,0"] },
    { id:"ab-bomb",     n:"炸彈黑", r:"SR",  t:"bird", c:["#333333","#555555","#ff9800"], d:"一激動就會原地爆炸。", acc:["antenna#111111"] }
  ],
  groups: [
    { id:"g-pig-kingdom", n:"豬島王國", scene:"sky", members:["ab-pig","ab-helmet","ab-mustache","ab-king","ab-pig:giant","ab-king:gold"], reward:{ gold:3 } },
    { id:"g-angry-birds", n:"憤怒的鳥", scene:"sky", members:["ab-red","ab-bomb","ab-red:shiny","ab-bomb:shadow"] }
  ]
});
