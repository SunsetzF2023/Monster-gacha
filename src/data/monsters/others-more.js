import { addMonsters } from "../registry.js";

/* 其他遊戲的更多怪物
   欄位說明見 angry-birds.js */

addMonsters("功夫熊貓", [
  { id:"kfp-wolf-soldier",  n:"狼兵",     r:"N", t:"tiger",  c:["#6a6a7a","#9a9aaa","#c0392b"], d:"沈王爺手下的灰狼士兵。" },
  { id:"kfp-croc",          n:"鱷魚幫眾", r:"N", t:"dragon", c:["#5a8a4a","#c8d890","#e8a830"], d:"山賊團裡的鱷魚。" },
  { id:"kfp-panda-villager",n:"熊貓村民", r:"N", t:"panda",  c:["#f0f0f0","#2a2a2a","#000000"], d:"藏在山裡的熊貓村，都是阿寶的親戚。" },
  { id:"kfp-goose",         n:"李山",     r:"N", t:"chicken",c:["#f0f0f0","#d8c8a8","#f5a623"], d:"阿寶的親生父親。" },
  { id:"kfp-rhino-guard",   n:"犀牛衛兵", r:"R", t:"big",    c:["#8a8a98","#c8c8d8","#c0392b"], d:"皇宮的看門犀牛。" },
  { id:"kfp-jombie",        n:"傀儡",     r:"R", t:"robot",  c:["#4aa87a","#8ae0b8","#7be0ff"], d:"被天煞奪走氣的功夫大師。" },
  { id:"kfp-thunder-rhino", n:"雷犀大師", r:"SR", t:"big",   c:["#8a8a98","#c8c8d8","#ffd54f"], d:"雷霆般的功夫，鼻子特別大聲。" },
  { id:"kfp-storm-ox",      n:"風暴牛大師", r:"SR", t:"big", c:["#6a5a4a","#c8b8a0","#3a2a1a"], d:"打起拳來像暴風。" }
]);

addMonsters("貓咪大戰爭", [
  { id:"bc-kangroo",  n:"袋鼠",   r:"N", t:"quad", c:["#c8a070","#e8d0a8","#000000"], d:"一拳一拳打過來的拳擊袋鼠。" },
  { id:"bc-bore",     n:"野豬",   r:"N", t:"pig",  c:["#8a6a5a","#c8a898","#ffffff"], d:"橫衝直撞，只會直線前進。" },
  { id:"bc-pigge",    n:"小豬",   r:"N", t:"pig",  c:["#f8c8d0","#fff0f2","#000000"], d:"一大群出現的小豬軍團。" },
  { id:"bc-baa",      n:"山羊",   r:"N", t:"quad", c:["#efe6d0","#8a8a8a","#000000"], d:"咩咩叫的普通敵人。" },
  { id:"bc-ninja",    n:"忍者貓", r:"R", t:"cat",  c:["#3a3a4a","#c0392b","#ffffff"], d:"動作很快，但攻擊力不高。", acc:["scarf#c0392b"] },
  { id:"bc-valkyrie", n:"勇者貓", r:"SR", t:"cat", c:["#f0d878","#ffffff","#5a98d8"], d:"拿著劍的稀有貓咪。", acc:["sword"] }
]);

addMonsters("植物大戰殭屍", [
  { id:"pvz-flag",        n:"旗幟殭屍",   r:"N", t:"zombie", c:["#6d4c41","#9ccc65","#e53935"], d:"舉著旗，宣布大批殭屍來了。" },
  { id:"pvz-snorkel",     n:"潛水殭屍",   r:"N", t:"zombie", c:["#3a8ac8","#9ccc65","#ffd54f"], d:"在泳池裡游泳的殭屍。" },
  { id:"pvz-imp",         n:"小鬼殭屍",   r:"N", t:"zombie", c:["#8a6a4a","#9ccc65","#5a3a1a"], d:"被巨人丟出去的小殭屍。" },
  { id:"pvz-newspaper",   n:"報紙殭屍",   r:"R", t:"zombie", c:["#6d4c41","#9ccc65","#efe6d0"], d:"報紙被打掉後會氣得加速。" },
  { id:"pvz-screendoor",  n:"鐵柵門殭屍", r:"R", t:"zombie", c:["#6d4c41","#9ccc65","#b0bec5"], d:"拿紗門當盾牌。" },
  { id:"pvz-football",    n:"橄欖球殭屍", r:"R", t:"zombie", c:["#5a3a8a","#9ccc65","#e53935"], d:"衝得很快，防禦很高。", acc:["helmet"] },
  { id:"pvz-jack",        n:"小丑殭屍",   r:"R", t:"zombie", c:["#c0392b","#9ccc65","#ffd54f"], d:"手裡的盒子隨時會爆炸。" },
  { id:"pvz-balloon",     n:"氣球殭屍",   r:"R", t:"zombie", c:["#6d4c41","#9ccc65","#e53935"], d:"飄過所有植物。" },
  { id:"pvz-dancer",      n:"舞王殭屍",   r:"SR", t:"zombie",c:["#7a3a8a","#9ccc65","#ffd54f"], d:"打個響指就召喚四個伴舞。", acc:["glasses"] },
  { id:"pvz-zomboni",     n:"冰車殭屍",   r:"SR", t:"big",   c:["#4ab8e8","#e8faff","#6d4c41"], d:"開著冰車壓平整條跑道。" },
  { id:"pvz-yeti",        n:"雪人殭屍",   r:"SSR", t:"big",  c:["#e8faff","#9ad8ff","#2c3e50"], d:"極少出現的稀有殭屍，一出現就跑。" }
]);

addMonsters("憤怒鳥", [
  { id:"ab-blues",     n:"藍鳥三兄弟", r:"N", t:"bird", c:["#4a8ad8","#9ad8ff","#ffd54f"], d:"分裂成三隻的小藍鳥。" },
  { id:"ab-minion",    n:"小兵豬",     r:"N", t:"pig",  c:["#8ee86a","#4fa83a","#000000"], d:"豬島上最普通的小豬。" },
  { id:"ab-chef",      n:"廚師豬",     r:"N", t:"pig",  c:["#7ed957","#efefef","#ffffff"], d:"在廚房偷煮鳥蛋。", acc:["tophat#efefef"] },
  { id:"ab-chuck",     n:"黃鳥",       r:"R", t:"bird", c:["#ffd54f","#fff3b0","#e8a030"], d:"點一下就加速的急性子。" },
  { id:"ab-matilda",   n:"白鳥",       r:"R", t:"bird", c:["#f8f8f8","#e8e8f0","#ffd54f"], d:"會下蛋的炸彈鳥。" },
  { id:"ab-bubbles",   n:"香蕉鳥",     r:"R", t:"bird", c:["#ffb703","#ffe08a","#ffffff"], d:"會鼓成大氣球。" },
  { id:"ab-foreman",   n:"工頭豬",     r:"R", t:"pig",  c:["#7ed957","#4fa83a","#ffd54f"], d:"戴著工地帽指揮蓋房子。", acc:["helmet#ffd54f"] },
  { id:"ab-terence",   n:"大紅",       r:"SR", t:"bird",c:["#c0392b","#e8584a","#ffd54f"], d:"塊頭最大，也最不愛說話。" },
  { id:"ab-professor", n:"教授豬",     r:"SR", t:"pig", c:["#6cc94a","#4fa83a","#ffffff"], d:"發明各種怪機器的科學家。", acc:["glasses"] }
]);

addMonsters("部落衝突", [
  { id:"coc-barbarian",  n:"野蠻人",       r:"N", t:"human", c:["#f0c878","#c8a060","#e8a030"], d:"留著大鬍子的近戰戰士。" },
  { id:"coc-archer",     n:"弓箭手",       r:"N", t:"human", c:["#f0c8a8","#5a3a2a","#e85a98"], d:"粉紅頭髮的遠程射手。" },
  { id:"coc-wallbreaker",n:"炸彈人",       r:"N", t:"skel",  c:["#efe6d0","#6a6a6a","#e53935"], d:"抱著炸藥桶衝向城牆。" },
  { id:"coc-balloon",    n:"氣球兵",       r:"R", t:"bird",  c:["#6a6a7a","#8a8a9a","#e53935"], d:"乘著氣球從空中丟炸彈。" },
  { id:"coc-wizard",     n:"法師",         r:"R", t:"hood",  c:["#5a4a8a","#8a6ac8","#ffd54f"], d:"一發火球就能燒掉防禦塔。" },
  { id:"coc-healer",     n:"治療師",       r:"R", t:"human", c:["#f8d8e8","#ffffff","#ffd54f"], d:"飛在隊伍上方幫大家回血。", acc:["halo","wings"] },
  { id:"coc-yeti",       n:"雪怪",         r:"SR", t:"big",  c:["#e8faff","#9ad8ff","#2c3e50"], d:"會帶著小雪怪一起衝鋒。" },
  { id:"coc-electro-dragon", n:"雷龍",     r:"SR", t:"dragon", c:["#7aa8f0","#e8f0ff","#ffd54f"], d:"閃電連鎖，一打一大片。" },
  { id:"coc-bk",         n:"野蠻人之王",   r:"E", t:"human", c:["#f0c878","#c8a060","#ffd54f"], d:"全身肌肉的英雄。", k:"boss", acc:["crown"] },
  { id:"coc-aq",         n:"弓箭女王",     r:"E", t:"human", c:["#f0c8a8","#2a6a4a","#7be0ff"], d:"隱身射箭的女王。", k:"boss", acc:["crown#7be0ff"] },
  { id:"coc-gw",         n:"大守護者",     r:"L", t:"human", c:["#e8e0d0","#5a3a8a","#ffd54f"], d:"手持法杖，為全軍加持。", k:"boss", acc:["staff"] },
  { id:"coc-rc",         n:"皇家冠軍",     r:"L", t:"human", c:["#e8c8a8","#4a3a6a","#ffd54f"], d:"槍術無雙的冠軍。", k:"boss", acc:["helmet"] }
]);

addMonsters("皇室戰爭", [
  { id:"cr-knight",   n:"騎士",       r:"N", t:"human", c:["#e8c8a8","#4a6ac8","#ffd54f"], d:"留著鬍子的穩重戰士。", acc:["mustache","helmet"] },
  { id:"cr-archers",  n:"弓箭手",     r:"N", t:"human", c:["#f0c8a8","#5a3a2a","#e85a98"], d:"兩個人一組的遠程射手。" },
  { id:"cr-goblins",  n:"哥布林",     r:"N", t:"goblin",c:["#66bb6a","#8d6e63","#000000"], d:"又快又便宜的小綠人。" },
  { id:"cr-bomber",   n:"炸彈兵",     r:"N", t:"skel",  c:["#efe6d0","#6a6a6a","#e53935"], d:"拿炸彈往人群裡丟。" },
  { id:"cr-prince",   n:"王子",       r:"R", t:"human", c:["#e8c8a8","#7a3a8a","#ffd54f"], d:"騎著小馬衝鋒的王子。", acc:["crown"] },
  { id:"cr-musketeer",n:"火槍手",     r:"R", t:"human", c:["#e8c8a8","#4a6ac8","#ffd54f"], d:"站在後面開槍的槍手。", acc:["tophat#4a6ac8"] },
  { id:"cr-baby-dragon", n:"小龍寶寶",r:"R", t:"dragon",c:["#6ac86a","#c8f0b8","#ffd54f"], d:"會噴火的可愛小龍。" },
  { id:"cr-valkyrie", n:"瓦基麗",     r:"R", t:"human", c:["#e8c8a8","#c0392b","#e8803a"], d:"揮舞巨斧的女戰士。", acc:["axe"] },
  { id:"cr-witch",    n:"女巫",       r:"SR", t:"hood", c:["#4a2a6a","#6a8a3a","#a0ffa0"], d:"召喚骷髏兵的稀有法師。" },
  { id:"cr-megaknight", n:"超級騎士", r:"SR", t:"big",  c:["#4a6ac8","#8a8a9a","#ffd54f"], d:"從天而降，砸出一圈衝擊波。" },
  { id:"cr-sparky",   n:"閃電機器人", r:"SR", t:"robot",c:["#4a7ac8","#f0f0ff","#ffd54f"], d:"充電很久，一擊就轟掉一片。" },
  { id:"cr-princess", n:"公主",       r:"SR", t:"human",c:["#f0c8a8","#e85a98","#ffd54f"], d:"站在遠處射火箭的公主。", acc:["crown"] },
  { id:"cr-skeleton-king", n:"骷髏王",r:"E", t:"skel",  c:["#2a2a3a","#8a8a9a","#7be0ff"], d:"能召喚骷髏大軍的冠軍。", k:"boss", acc:["crown#7be0ff"] },
  { id:"cr-golden-knight", n:"黃金騎士", r:"E", t:"human", c:["#ffd54f","#fff3b0","#c8a030"], d:"全身金燦燦的冠軍騎士。", k:"boss", acc:["helmet#ffd54f"] }
]);

addMonsters("Among Us", [
  { id:"au-crewmate",     n:"船員",   r:"N", t:"crew", c:["#3f7fe0","#9ad6ea","#9ad6ea"], d:"認真做任務的好人。" },
  { id:"au-engineer",     n:"工程師", r:"R", t:"crew", c:["#ff9800","#9ad6ea","#9ad6ea"], d:"能鑽通風管的船員。" },
  { id:"au-scientist",    n:"科學家", r:"R", t:"crew", c:["#43a047","#9ad6ea","#9ad6ea"], d:"隨時知道誰還活著。" },
  { id:"au-shapeshifter", n:"變形者", r:"SR", t:"crew",c:["#8e24aa","#9ad6ea","#9ad6ea"], d:"能變成任何人的內鬼。" }
]);

addMonsters("星際戰士", [
  { id:"sm-ork",         n:"獸人男孩",     r:"N", t:"big",    c:["#6a9a3a","#8a7a4a","#c0392b"], d:"只要打得夠大聲就是勝利。" },
  { id:"sm-gaunt",       n:"蟲群兵",       r:"N", t:"worm",   c:["#8a4aa8","#c8a8d8","#efe6d0"], d:"成千上萬湧來的小蟲。" },
  { id:"sm-genestealer", n:"基因竊取者",   r:"R", t:"mantis", c:["#7a4a9a","#c8a8e0","#efe6d0"], d:"潛入基地，悄悄改變人類。" },
  { id:"sm-chaos",       n:"混沌星際戰士", r:"R", t:"marine", c:["#7a1a1a","#3a3a3a","#ffd54f"], d:"背叛帝皇的墮落戰士。" },
  { id:"sm-terminator",  n:"終結者",       r:"SR", t:"marine",c:["#1565c0","#0d47a1","#ffd54f"], d:"重型裝甲，傳送到最危險的地方。" },
  { id:"sm-dreadnought", n:"無畏機甲",     r:"SR", t:"robot", c:["#1565c0","#8a8a9a","#e53935"], d:"把傷重的英雄裝進鋼鐵巨人裡。" }
]);

addMonsters("勇者鬥惡龍", [
  { id:"dq-dracky",      n:"德拉奇",     r:"N", t:"bat",   c:["#5a6ad8","#a8b8f0","#ffd54f"], d:"愛飛來飛去的蝙蝠。" },
  { id:"dq-bubble",      n:"泡泡史萊姆", r:"N", t:"blob",  c:["#6ac86a","#c8f0b8","#000000"], d:"帶著毒的綠色史萊姆。" },
  { id:"dq-madplant",    n:"食人花",     r:"N", t:"plant", c:["#8a4aa8","#6ac84a","#e53935"], d:"長了一張大嘴的花。" },
  { id:"dq-skeleton",    n:"骷髏戰士",   r:"N", t:"skel",  c:["#efe6d0","#8a7a5a","#000000"], d:"拿著生鏽的劍遊蕩。" },
  { id:"dq-golem",       n:"石像怪",     r:"R", t:"big",   c:["#8a7a5a","#c8b890","#000000"], d:"力氣大、動作慢的石頭巨人。" },
  { id:"dq-chimaera",    n:"奇美拉",     r:"R", t:"dragon",c:["#e8a838","#f0e0b0","#c0392b"], d:"會噴火的有翼怪物。" },
  { id:"dq-mimic",       n:"寶箱怪",     r:"R", t:"mimic", c:["#a0703f","#6b4a2b","#ffd54f"], d:"看起來是寶箱，咬起人來卻很痛。" },
  { id:"dq-slime-knight",n:"史萊姆騎士", r:"R", t:"blob",  c:["#3fa9f5","#7cc8ff","#9e9e9e"], d:"騎在史萊姆背上的騎士。", acc:["helmet"] },
  { id:"dq-estark",      n:"艾斯塔克",   r:"E", t:"lord",  c:["#5a2a6a","#8a4ae0","#ffd54f"], d:"來自魔界的魔王。", k:"boss" },
  { id:"dq-dragonlord",  n:"龍王",       r:"UR", t:"dragon",c:["#3a2a5a","#8a4ae0","#ffd54f"], d:"盤踞在魔城裡的最終頭目。", k:"boss", s:"hell", p:"魔王城" }
]);
