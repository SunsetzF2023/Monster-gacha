import { addGame } from "../registry.js";

/* 功夫熊貓
   欄位說明見 angry-birds.js */
addGame("功夫熊貓", {
  scene: "dojo", place: "翡翠宮",
  monsters: [
    { id:"kfp-po",      n:"阿寶",     r:"E",  t:"panda",   c:["#f4f1ec","#8a5a3a","#000"], d:"麵館長大的熊貓，最後成了神龍大俠。", q:"我可是神龍大俠！" },
    { id:"kfp-shifu",   n:"師父",     r:"SSR",  t:"cat",     c:["#c0602a","#f0d0a0","#000"], d:"翡翠宮的嚴格師父，個子小但很強。", acc:["mustache#f4f1ec@3,8"] },
    { id:"kfp-tigress", n:"悍嬌虎",   r:"SR",  t:"tiger",   c:["#f08a24","#3a2a1a","#c0392b"], d:"五俠之首，拳頭比木樁還硬。" },
    { id:"kfp-monkey",  n:"靈猴",     r:"R",   t:"monkey",  c:["#c9a06a","#e8d0a0","#3a5a3a"], d:"愛開玩笑的五俠之一，身手靈活。" },
    { id:"kfp-mantis",  n:"螳螂",     r:"R",   t:"mantis",  c:["#7ac05a","#5a9a3a","#000"], d:"個子最小，力氣卻大得驚人。" },
    { id:"kfp-crane",   n:"仙鶴",     r:"R",   t:"bird",    c:["#f4f1ec","#d0d0d0","#ffb300"], d:"戴著斗笠的五俠之一，輕功了得。", acc:["tophat#c9a06a"] },
    { id:"kfp-viper",   n:"靈蛇",     r:"R",   t:"worm",    c:["#7ac05a","#e8d060","#e53935"], d:"溫柔的五俠之一，頭上插著花。", acc:["flower@8,0"] },
    { id:"kfp-mrping",  n:"平先生",   r:"N",   t:"bird",    c:["#f4f1ec","#e0e0e0","#ffb300"], d:"麵館老闆，阿寶的鵝爸爸。", p:"平記麵館", acc:["tophat#3a7ac0"] },
    { id:"kfp-wolf",    n:"狼老大",   r:"N",   t:"human",   c:["#8a8a8a","#5a5a5a","#5a3a2a"], d:"反派手下的狼兵頭目。", acc:["band#3a3a3a"] },
    { id:"kfp-oogway",  n:"烏龜大師", r:"E", t:"turtle",  c:["#7a9a6a","#a0703f","#8a6a3a"], d:"昨天是歷史，明天是謎團。", q:"世上沒有意外。", acc:["staff#8d6e4b@11,0"] },
    { id:"kfp-tailung", n:"太郎",     r:"E", t:"tiger",   c:["#d8d8d8","#5a3a2a","#7a6a5a"], d:"從大牢逃出來的雪豹，曾是師父的愛徒。", k:"boss", s:"snow", p:"雪山大牢" },
    { id:"kfp-shen",    n:"沈王爺",   r:"L", t:"peacock", c:["#f4f1ec","#cfd8dc","#e53935"], d:"想用火炮統治天下的孔雀。", k:"boss", s:"night", p:"鳳凰城" },
    { id:"kfp-kai",     n:"天煞",     r:"UR",  t:"big",     c:["#5a6a4a","#3a2a1a","#7be07b"], d:"從靈界回來奪取功夫大師們的氣。", k:"boss", s:"jungle", p:"靈界", q:"你的氣，歸我了。", acc:["horns#efe6d0","cape#2a3a2a"] }
  ],
  groups: [
    { id:"g-kfp-five",     n:"蓋世五俠",   scene:"dojo",  members:["kfp-tigress","kfp-monkey","kfp-mantis","kfp-crane","kfp-viper"], reward:{ gold:3 } },
    { id:"g-kfp-masters",  n:"翡翠宮",     scene:"dojo",  members:["kfp-po","kfp-shifu","kfp-oogway","kfp-po:gold"], reward:{ legend:1, gold:1 } },
    { id:"g-kfp-noodle",   n:"平記麵館",   scene:"dojo",  members:["kfp-po","kfp-mrping","kfp-po:mini"] },
    { id:"g-kfp-villains", n:"三大反派",   scene:"night", members:["kfp-tailung","kfp-shen","kfp-kai","kfp-wolf"], reward:{ legend:1, gold:2 } }
  ]
});
