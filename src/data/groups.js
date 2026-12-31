import { addGroups } from "./registry.js";

/* =========================================================
   跨遊戲的怪物組合（單一遊戲的組合寫在各自的怪物檔裡）
   id 代號 | n 名稱 | scene 背景場景 | members 成員（2~7 隻）
     "怪物id"       任何形態都算
     "怪物id:形態"   必須是這個形態（mini / giant / shiny / shadow / ancient / crystal / gold / cosmic）
   reward 選填，預設是「黃金包 × 成員數的一半」
   ⚠ 組合 id 發布後不要改（玩家的領獎紀錄靠它）
   ========================================================= */
addGroups([
  /* ---------- 跨遊戲 ---------- */
  { id:"x-slime-royals", n:"史萊姆王族",   scene:"field",   members:["ter-king-slime","dq-king","ter-queen-slime","dq-king:cosmic"], reward:{ legend:1, gold:2 } },
  { id:"x-first-slime",  n:"新手村的朋友", scene:"field",   members:["dq-slime","ter-slime-green","ctr-omnom","mc-slime","gi-slime-hydro"] },
  { id:"x-goblins",      n:"哥布林聯盟",   scene:"village", members:["coc-goblin","cr-spear","ter-goblin-sorcerer","gi-hilichurl"] },
  { id:"x-zombie-cup",   n:"殭屍世界盃",   scene:"night",   members:["pvz-basic","mc-zombie","ter-zombie","pvz-basic:giant"] },
  { id:"x-bones",        n:"白骨同好會",   scene:"dungeon", members:["cr-skeleton","ter-skeleton","ter-skeletron","mc-skeleton"] },
  { id:"x-dragons",      n:"龍之谷",       scene:"sky",     members:["coc-dragon","mc-ender-dragon","gi-dvalin","pk-dragonite","bc-lizard"], reward:{ gold:3 } },
  { id:"x-giants",       n:"巨人們",       scene:"village", members:["coc-giant","pvz-gargantuar","ter-golem","gi-mitachurl"] },
  { id:"x-eyes",         n:"有人在看著你", scene:"night",   members:["ter-demon-eye","ter-eoc","ter-twins","mc-guardian"] },
  { id:"x-space",        n:"太空迷航",     scene:"space",   members:["au-impostor","sm-marine","sm-captain"] },
  { id:"x-armor",        n:"重裝部隊",     scene:"arena",   members:["coc-pekka","cr-minipekka","sm-marine","gi-ruin-guard"] },
  { id:"x-cats",         n:"貓之國",       scene:"dojo",    members:["bc-cat","pk-eevee","kfp-shifu","pk-mew"] },
  { id:"x-aquarium",     n:"水族館",       scene:"ocean",   members:["ter-goldfish","pk-magikarp","mc-guardian","bc-fish","mc-axolotl"] },
  { id:"x-skylords",     n:"天空霸主",     scene:"sky",     members:["pk-dragonite","ter-harpy","bc-bird","kfp-crane"] },
  { id:"x-farm",         n:"開心農場",     scene:"field",   members:["mc-pig","mc-chicken","ter-bunny","ter-squirrel","pk-bulbasaur"] },
  { id:"x-final-bosses", n:"最終頭目",     scene:"space",   members:["dq-king","pvz-zomboss","mc-ender-dragon","ter-moonlord","gi-azhdaha","pk-mewtwo"], reward:{ legend:2, gold:3 } },

  /* ---------- 形態挑戰（必須是指定形態，很難） ---------- */
  { id:"f-mini",    n:"迷你樂園",   scene:"field",   members:["ter-bunny:mini","pk-pikachu:mini","bc-cat:mini","mc-chicken:mini","kfp-po:mini"], reward:{ gold:3 } },
  { id:"f-giant",   n:"巨人國",     scene:"village", members:["dq-slime:giant","pk-snorlax:giant","coc-giant:giant","bc-titan:giant","pvz-gargantuar:giant"], reward:{ gold:4 } },
  { id:"f-shiny",   n:"異色收藏家", scene:"field",   members:["pk-pikachu:shiny","pk-gyarados:shiny","ab-red:shiny","mc-creeper:shiny","gi-slime-pyro:shiny"], reward:{ gold:4 } },
  { id:"f-shadow",  n:"暗影軍團",   scene:"night",   members:["ter-eoc:shadow","mc-enderman:shadow","gi-abyss-mage:shadow","pk-gengar:shadow","kfp-tailung:shadow"], reward:{ legend:1, gold:3 } },
  { id:"f-ancient", n:"遠古遺跡",   scene:"desert",  members:["gi-ruin-guard:ancient","ter-golem:ancient","kfp-oogway:ancient","mc-warden:ancient"], reward:{ legend:1, gold:2 } },
  { id:"f-crystal", n:"水晶宮殿",   scene:"snow",    members:["ter-queen-slime:crystal","gi-slime-cryo:crystal","ter-pixie:crystal","dq-metal:crystal"], reward:{ legend:1, gold:2 } },
  { id:"f-gold",    n:"黃金國度",   scene:"desert",  members:["ab-king:gold","dq-king:gold","pk-magikarp:gold","mc-pig:gold","kfp-po:gold"], reward:{ legend:1, gold:3 } },
  { id:"f-cosmic",  n:"星空神話",   scene:"space",   members:["ter-moonlord:cosmic","pk-mewtwo:cosmic","gi-azhdaha:cosmic","mc-wither:cosmic","bc-god:cosmic"], reward:{ legend:3, gold:3 } }
]);

/* ---------- 新增的組合 ---------- */
addGroups([
  { id:"g-mc-farm-2",  n:"農場時光",     scene:"field",   members:["mc-pig","mc-cow","mc-chicken","mc-sheep","mc-rabbit"] },
  { id:"g-mc-sea",     n:"海底世界",     scene:"ocean",   members:["mc-squid","mc-pufferfish","mc-dolphin","mc-drowned"] },
  { id:"g-mc-nether-2",n:"下界居民",     scene:"hell",    members:["mc-piglin","mc-zombie-piglin","mc-magma-cube","mc-wither-skeleton","mc-blaze"] },
  { id:"g-mc-pets",    n:"馴服夥伴",     scene:"blocks",  members:["mc-wolf","mc-cat","mc-parrot","mc-fox"] },
  { id:"g-mc-village", n:"村莊保衛戰",   scene:"village", members:["mc-villager","mc-iron-golem","mc-pillager","mc-ravager"] },
  { id:"g-ter-ocean",  n:"泰拉海洋",     scene:"ocean",   members:["ter-shark","ter-piranha","ter-jellyfish","ter-crab","ter-clownfish","ter-seahorse"] },
  { id:"g-ter-desert", n:"沙漠風暴",     scene:"desert",  members:["ter-antlion","ter-scorpion","ter-vulture","ter-mummy"] },
  { id:"g-ter-goblin", n:"哥布林軍隊",   scene:"field",   members:["ter-goblin-peon","ter-goblin-thief","ter-goblin-archer","ter-goblin-sorcerer"] },
  { id:"g-pk-starters",n:"御三家",       scene:"field",   members:["pk-bulbasaur","pk-charmander","pk-squirtle"] },
  { id:"g-pk-birds",   n:"傳說三鳥",     scene:"sky",     members:["pk-articuno","pk-zapdos","pk-moltres"], reward:{ basic:6, lucky:2 } },
  { id:"g-pk-early",   n:"街頭常見精靈", scene:"field",   members:["pk-rattata","pk-pidgey","pk-caterpie","pk-weedle","pk-zubat"] },
  { id:"g-gi-fungus",  n:"蕈獸大集合",   scene:"jungle",  members:["gi-fungus-pyro","gi-fungus-hydro","gi-fungus-electro","gi-fungus-cryo","gi-fungus-anemo"] },
  { id:"g-gi-hypo",    n:"古代的守衛",   scene:"dungeon", members:["gi-hypostasis-anemo","gi-hypostasis-electro","gi-ruin-sentinel"] },
  { id:"g-gi-fatui",   n:"愚人眾",       scene:"snow",    members:["gi-fatui-pyro","gi-tartaglia","gi-signora"], reward:{ basic:6, lucky:2 } },
  { id:"g-pvz-pool",   n:"泳池之戰",     scene:"lawn",    members:["pvz-snorkel","pvz-flag","pvz-dancer","pvz-balloon"] },
  { id:"g-ab-birds",   n:"鳥兄弟",       scene:"sky",     members:["ab-red","ab-blues","ab-chuck","ab-matilda","ab-bomb"] },
  { id:"g-coc-heroes", n:"部落英雄",     scene:"village", members:["coc-bk","coc-aq","coc-gw","coc-rc"], reward:{ basic:6, lucky:2 } },
  { id:"g-cr-champs",  n:"皇室冠軍",     scene:"arena",   members:["cr-skeleton-king","cr-golden-knight","cr-megaknight"] },
  { id:"g-au-crew",    n:"太空船員",     scene:"space",   members:["au-crewmate","au-engineer","au-scientist","au-shapeshifter","au-impostor"] },
  { id:"g-sm-war",     n:"戰鎚戰場",     scene:"space",   members:["sm-marine","sm-ork","sm-gaunt","sm-terminator"] },
  { id:"g-dq-demon",   n:"魔王軍",       scene:"hell",    members:["dq-estark","dq-dragonlord","dq-golem"] },
  { id:"g-pk-pets",    n:"可愛精靈",     scene:"field",   members:["pk-meowth","pk-psyduck","pk-clefairy","pk-vulpix"] }
]);
