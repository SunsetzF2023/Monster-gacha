import { addGame } from "../registry.js";

/* 寶可夢GO
   欄位說明見 angry-birds.js */
addGame("寶可夢GO", {
  scene: "field", place: "附近的公園",
  monsters: [
    { id:"pk-bulbasaur",  n:"妙蛙種子", r:"N",   t:"quad",    c:["#6ac0a0","#3a8a6a","#000"], d:"背上的種子會隨著牠長大。", acc:["leaf#3a9a3a@3,-1"] },
    { id:"pk-charmander", n:"小火龍",   r:"N",   t:"human",   c:["#ff9a4a","#ffd59a","#ff9a4a"], d:"尾巴上的火焰熄滅就危險了。", acc:["flame@10,5"] },
    { id:"pk-squirtle",   n:"傑尼龜",   r:"N",   t:"turtle",  c:["#7ec8f0","#e0a060","#a0703f"], d:"縮進殼裡就能擋住攻擊。", s:"ocean", p:"海邊" },
    { id:"pk-magikarp",   n:"鯉魚王",   r:"N",   t:"fish",    c:["#ff7a3a","#ffd59a","#fff3c4"], d:"世界上最弱的寶可夢之一。只會躍起。", s:"ocean", p:"池塘", q:"躍起……躍起……什麼事都沒發生。", acc:["crown#ffd54f@3,0"] },
    { id:"pk-pikachu",    n:"皮卡丘",   r:"R",   t:"pika",    c:["#ffd93b","#e53935","#000"], d:"臉頰的電氣袋會放出電流。" },
    { id:"pk-jigglypuff", n:"胖丁",     r:"R",   t:"blob",    c:["#ffb3cf","#ff8fb1","#000"], d:"一唱歌大家就睡著，然後牠會生氣。", acc:["bow#7be0ff@3,-1"] },
    { id:"pk-eevee",      n:"伊布",     r:"R",   t:"cat",     c:["#b5793a","#f4e0b0","#000"], d:"有好多種進化的可能。", acc:["scarf#f4e0b0"] },
    { id:"pk-ditto",      n:"百變怪",   r:"R",   t:"blob",    c:["#c9a0e8","#e8d0f8","#000"], d:"能變成任何東西，但臉永遠變不好。", acc:["glasses#c9a0e8"] },
    { id:"pk-gyarados",   n:"暴鯉龍",   r:"SR",  t:"serpent", c:["#3a7ad0","#f4e0b0","#ffffff"], d:"鯉魚王忍了很久之後的樣子。", s:"ocean", p:"湖泊", acc:["spikes#3a7ad0@0,-1"] },
    { id:"pk-snorlax",    n:"卡比獸",   r:"SR",  t:"belly",   c:["#2f6a7a","#f4e8d0","#000"], d:"吃飽就睡，睡醒就吃，擋在路中間。" },
    { id:"pk-gengar",     n:"耿鬼",     r:"SR",  t:"ghost",   c:["#6a4a9a","#4a2a7a","#e53935"], d:"躲在你的影子裡偷笑。", s:"night", p:"墓地", acc:["spikes#6a4a9a@2,0"] },
    { id:"pk-dragonite",  n:"快龍",     r:"SSR", t:"dragon",  c:["#f0a040","#f4e0b0","#5a8a5a"], d:"十六小時就能繞地球一圈的溫柔大龍。", acc:["wings#7ac0a0","antenna#f0a040@3,-2"] },
    { id:"pk-mew",        n:"夢幻",     r:"E", t:"cat",     c:["#ffc0d8","#ffe0ec","#000"], d:"據說擁有所有寶可夢的遺傳基因。", p:"古代遺跡", q:"咪～" },
    { id:"pk-mewtwo",     n:"超夢",     r:"UR",  t:"human",   c:["#cfc0d8","#9a6ab0","#cfc0d8"], d:"用基因技術創造出來的最強寶可夢。", k:"boss", s:"cave", p:"無名洞窟", q:"我究竟為何而生？", acc:["horns#cfc0d8@2,-1"] }
  ],
  groups: [
    { id:"g-pk-kanto",   n:"新手的選擇",     scene:"field", members:["pk-bulbasaur","pk-charmander","pk-squirtle","pk-pikachu"] },
    { id:"g-pk-carp",    n:"鯉魚王的逆襲",   scene:"ocean", members:["pk-magikarp","pk-magikarp:gold","pk-gyarados","pk-gyarados:shiny"], reward:{ gold:3 } },
    { id:"g-pk-sleepy",  n:"午睡時間",       scene:"field", members:["pk-snorlax","pk-jigglypuff","pk-ditto","pk-eevee"] },
    { id:"g-pk-ghost",   n:"午夜幽靈",       scene:"night", members:["pk-gengar","pk-gengar:shadow","ter-wraith"] },
    { id:"g-pk-legend",  n:"超夢與夢幻",     scene:"cave",  members:["pk-mew","pk-mewtwo","pk-mewtwo:shadow"], reward:{ legend:1, gold:2 } }
  ]
});
