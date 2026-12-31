import { addMonsters } from "../registry.js";

/* 原神（續）：更多怪物
   欄位說明見 angry-birds.js */
addMonsters("原神", [
  { id:"gi-fungus-pyro",    n:"火蕈獸",   r:"N", t:"blob",   c:["#e8503a","#f8a880","#fff6c8"], d:"頭頂冒著火星的蘑菇。", acc:["flame"] },
  { id:"gi-fungus-hydro",   n:"水蕈獸",   r:"N", t:"blob",   c:["#3fa9f5","#9ad6ff","#fff6c8"], d:"濕漉漉的，走過會留下水漬。", acc:["drop"] },
  { id:"gi-fungus-electro", n:"雷蕈獸",   r:"N", t:"blob",   c:["#a060d8","#d8b8f8","#fff6c8"], d:"摸一下會麻。", acc:["bolt"] },
  { id:"gi-fungus-cryo",    n:"冰蕈獸",   r:"N", t:"blob",   c:["#9fe6ff","#e8faff","#fff6c8"], d:"傘蓋上結著霜。", acc:["snow"] },
  { id:"gi-fungus-anemo",   n:"風蕈獸",   r:"N", t:"blob",   c:["#8ee8d0","#c8fff0","#fff6c8"], d:"孢子隨風飄散。", acc:["leaf#4fc3a1"] },
  { id:"gi-hili-wood",      n:"木盾丘丘人", r:"N", t:"hili", c:["#8a6a4a","#c8a070","#5a3a1a"], d:"舉著木盾，只敢往前衝。" },
  { id:"gi-crystalfly",     n:"晶蝶",     r:"N", t:"butterfly", c:["#7be0ff","#e8faff","#ffffff"], d:"翅膀會發出微光。", k:"critter" },
  { id:"gi-boar",           n:"野豬",     r:"N", t:"quad",   c:["#8a6a4a","#c8a878","#efe6d0"], d:"最愛在草叢裡打滾。", k:"critter" },
  { id:"gi-frog",           n:"青蛙",     r:"N", t:"frog",   c:["#5cb85c","#b9e48a","#000000"], d:"一下雨就呱呱叫。", k:"critter" },
  { id:"gi-crab",           n:"螃蟹",     r:"N", t:"spider", c:["#e8603a","#f8a07a","#000000"], d:"海邊的橫行霸道者。", k:"critter", s:"ocean", p:"海邊" },
  { id:"gi-squirrel",       n:"松鼠",     r:"N", t:"bunny",  c:["#a0663a","#e8c898","#000000"], d:"在樹上到處存堅果。", k:"critter" },
  { id:"gi-fatui-pyro",     n:"愚人眾·火銃兵", r:"R", t:"human", c:["#d8b890","#2a3a6a","#6a7aba"], d:"執行官的基層士兵。" },
  { id:"gi-ruin-drake",     n:"遺跡龍獸", r:"R", t:"dragon", c:["#7a8a9a","#c8d0d8","#e8a830"], d:"古代機械做成的飛行獸。", p:"遺跡" },
  { id:"gi-abyss-herald",   n:"深淵使徒", r:"SR", t:"hood",  c:["#3a3a5a","#8a4ae0","#7be0ff"], d:"披著斗篷，操縱元素的深淵成員。" },
  { id:"gi-ruin-sentinel",  n:"遺跡機兵", r:"SR", t:"robot", c:["#7a8a9a","#c8d0d8","#7be0ff"], d:"沉睡千年的古代機械兵。", p:"遺跡" },
  { id:"gi-hypostasis-anemo",   n:"無相之風", r:"E", t:"cube", c:["#8ee8d0","#c8fff0","#ffffff"], d:"由風元素凝聚的立方體頭目。", k:"boss" },
  { id:"gi-hypostasis-electro", n:"無相之雷", r:"E", t:"cube", c:["#b07cff","#e0c8ff","#ffffff"], d:"全身纏繞著雷電的立方體頭目。", k:"boss" },
  { id:"gi-andrius",        n:"北風狼",   r:"E", t:"quad",   c:["#d8e8f0","#7ab0d8","#ffffff"], d:"守護蒙德的狼之王。", k:"boss", s:"snow", p:"風龍廢墟" },
  { id:"gi-primo-geovishap",n:"古岩龍蜥", r:"E", t:"dragon", c:["#d8a64a","#f0d28a","#ffffff"], d:"全身是岩石的巨大龍蜥。", k:"boss", p:"璃月" },
  { id:"gi-tartaglia",      n:"公子",     r:"L", t:"human",  c:["#e8c8a8","#2a3a6a","#e8703a"], d:"愚人眾第十一席執行官。", k:"boss", p:"璃月港" },
  { id:"gi-signora",        n:"女士",     r:"L", t:"human",  c:["#f0d8c8","#c0392b","#8ad0f0"], d:"愚人眾第八席執行官，冰與火的主人。", k:"boss", s:"snow", p:"雪山" }
]);
