import { addGame } from "../registry.js";

/* 原神
   欄位說明見 angry-birds.js；acc 是配件（見 sprites.js 的配件清單） */
addGame("原神", {
  scene: "field", place: "蒙德",
  monsters: [
    { id:"gi-slime-anemo",   n:"風史萊姆", r:"N",   t:"blob",     c:["#8ee8d0","#c8fff0","#000"], d:"會乘著風飄起來，再重重摔下。", acc:["leaf#4fc3a1"] },
    { id:"gi-slime-pyro",    n:"火史萊姆", r:"N",   t:"blob",     c:["#ff8a3d","#ffc070","#000"], d:"身上一直在燒，靠近會燙到。", acc:["flame"] },
    { id:"gi-slime-hydro",   n:"水史萊姆", r:"N",   t:"blob",     c:["#3fa9f5","#9ad6ff","#000"], d:"軟綿綿的水球，常常和其他史萊姆起反應。", acc:["drop"] },
    { id:"gi-slime-electro", n:"雷史萊姆", r:"R",   t:"blob",     c:["#b07cff","#e0c8ff","#000"], d:"摸一下會麻，牠自己好像也很麻。", acc:["bolt"] },
    { id:"gi-slime-cryo",    n:"冰史萊姆", r:"R",   t:"blob",     c:["#9fe6ff","#e8faff","#000"], d:"冷到連自己的笑容都凍住了。", s:"snow", p:"龍脊雪山", acc:["snow"] },
    { id:"gi-slime-dendro",  n:"草史萊姆", r:"R",   t:"blob",     c:["#8bd45a","#cbf09a","#000"], d:"頭上長了一朵花，不知道是不是寄生。", s:"jungle", p:"須彌雨林", acc:["flower#ffd54f"] },
    { id:"gi-slime-geo",     n:"岩史萊姆", r:"R",   t:"blob",     c:["#d4a64a","#f0d28a","#000"], d:"外殼硬得像石頭，打起來很費力。", p:"璃月", acc:["rock#a07a3a"] },
    { id:"gi-hilichurl",     n:"丘丘人",   r:"N",   t:"hili",     c:["#c49a6a","#8a5a3a","#e0c07a"], d:"戴著面具的原住民，喜歡在營地跳舞。" },
    { id:"gi-hili-shooter",  n:"丘丘射手", r:"N",   t:"hili",     c:["#b08a60","#5a7a3a","#c06a3a"], d:"躲在營地後面射弩箭。", acc:["staff#8d6e4b"] },
    { id:"gi-hili-shaman",   n:"丘丘薩滿", r:"R",   t:"hili",     c:["#a07a5a","#3a6a8a","#7ec8e3"], d:"會用元素法術替同伴加持。", acc:["staff#3a6a8a","flower#7ec8e3@2,-2"] },
    { id:"gi-mitachurl",     n:"丘丘暴徒", r:"R",   t:"big",      c:["#b08a60","#6a4a2a","#3a2a1a"], d:"拿著木盾衝撞，身材是一般丘丘人的兩倍。", acc:["mask@3,2"] },
    { id:"gi-lawachurl",     n:"丘丘岩盔王", r:"SR", t:"big",     c:["#8a6a4a","#d4a64a","#3a2a1a"], d:"全身長滿岩石鎧甲的丘丘王。", acc:["mask@3,2","horns#d4a64a"] },
    { id:"gi-abyss-mage",    n:"深淵法師", r:"SR",  t:"hood",     c:["#3a2a6a","#ff8a3d","#7be0ff"], d:"躲在元素護盾裡施法，還會瞬移。", s:"night", p:"深淵", acc:["staff#7be0ff"] },
    { id:"gi-ruin-guard",    n:"遺跡守衛", r:"SR",  t:"robot",    c:["#8a8a70","#5a5a4a","#ff8a3d"], d:"古代文明的機械兵，弱點是眼睛。", p:"古代遺跡" },
    { id:"gi-ruin-hunter",   n:"遺跡獵者", r:"SSR", t:"robot",    c:["#7a8a90","#4a5a60","#ff8a3d"], d:"會飛的遺跡機兵，從空中轟炸。", p:"古代遺跡", acc:["wings#9aa4b0"] },
    { id:"gi-paimon",        n:"派蒙",     r:"SSR",  t:"human",    c:["#fff3e8","#f4f1ec","#f4f1ec"], d:"最好的嚮導，也是最好的應急食品。", k:"critter", q:"派蒙才不是應急食品！", acc:["halo#1a2a4a"] },
    { id:"gi-dvalin",        n:"風魔龍",   r:"E", t:"dragon",   c:["#4a7ac0","#8ec0f0","#e53935"], d:"曾經是蒙德的守護龍，後來被深淵污染。", k:"boss", s:"sky", p:"風龍廢墟", acc:["wings#5a8ad0"] },
    { id:"gi-azhdaha",       n:"若陀龍王", r:"UR",  t:"dragon",   c:["#8a6a3a","#d4a64a","#ffb300"], d:"岩之魔神的老朋友，被封印在地底。", k:"boss", s:"cave", p:"璃月地底", q:"這份契約……我還記得。", acc:["horns#ffd54f","rock#a07a3a@4,4"] }
  ],
  groups: [
    { id:"g-gi-slimes",  n:"七元素史萊姆", scene:"field",   members:["gi-slime-anemo","gi-slime-pyro","gi-slime-hydro","gi-slime-electro","gi-slime-cryo","gi-slime-dendro","gi-slime-geo"], reward:{ gold:4 } },
    { id:"g-gi-hili",    n:"丘丘部落",     scene:"field",   members:["gi-hilichurl","gi-hili-shooter","gi-hili-shaman","gi-mitachurl","gi-lawachurl"] },
    { id:"g-gi-ruins",   n:"遺跡機兵",     scene:"desert",  members:["gi-ruin-guard","gi-ruin-hunter","gi-ruin-guard:ancient"], reward:{ gold:3 } },
    { id:"g-gi-abyss",   n:"深淵教團",     scene:"night",   members:["gi-abyss-mage","gi-abyss-mage:shadow","gi-abyss-mage:crystal"], reward:{ gold:3 } },
    { id:"g-gi-dragons", n:"龍之災",       scene:"sky",     members:["gi-dvalin","gi-azhdaha","gi-dvalin:shadow"], reward:{ legend:1, gold:2 } }
  ]
});
