import { addVariants } from "./registry.js";

/* =========================================================
   形態：每隻怪物都會有下面這些形態，各自算一個圖鑑格
   形態只影響「外觀」和「一點點屬性加成」，不會改變稀有度
   （稀有度跟著怪物走：雜兵最高 SSR、精英 E、頭目 L/UR、只有最終頭目和彩蛋是 M）

   id     存檔用代號（發布後不要改）
   n      加在名字前面的字，例如「暗影」→「暗影史萊姆」
   label  卡面上的小標籤
   w      出現權重（抽到某隻怪物後，再決定是哪種形態；合計 1000 = 100%）
   sc     像素大小：1 迷你 / 2 普通 / 3 巨型
   hue    換成這個色相的顏色（0~360）；pale 變白、dark 變黑
   fx     特效：shiny 異色 / shadow 暗影 / crystal 水晶 / gold 黃金 / ancient 遠古 / cosmic 星空
                fire 烈焰 / frost 冰霜 / thunder 雷電 / toxic 劇毒 / metal 鋼鐵
   tag    標籤底色
   st     能力值加成 [體力, 攻擊, 防禦, 魔力, 運氣, 速度]
   skipGold  本身就是金色的怪物（gold:1）不會有這個形態
   ⚠ 新形態請加在最後面
   ========================================================= */
addVariants([
  { id:"base",    n:"",     label:"普通", w:480, sc:2 },
  { id:"mini",    n:"迷你", label:"迷你", w:70,  sc:1, tag:"#3a8a5a", st:[-15,-10,-5,0,10,30] },
  { id:"giant",   n:"巨型", label:"巨型", w:50,  sc:3, tag:"#a0402a", st:[40,20,15,0,-5,-20] },
  { id:"shiny",   n:"異色", label:"異色", w:35,  sc:2, fx:"shiny",   rUp:1, tag:"#e0529a", st:[0,0,0,10,25,0] },
  { id:"shadow",  n:"暗影", label:"暗影", w:25,  sc:2, fx:"shadow",  rUp:1, tag:"#4a2a7a", st:[0,30,0,15,-10,10] },
  { id:"ancient", n:"遠古", label:"遠古", w:18,  sc:2, fx:"ancient", rUp:1, tag:"#6a5a46", st:[20,5,35,10,0,-15] },
  { id:"crystal", n:"水晶", label:"水晶", w:12,  sc:2, fx:"crystal", rUp:1, tag:"#2a8fb0", st:[-5,0,20,40,10,0] },
  { id:"gold",    n:"黃金", label:"黃金", w:8,   sc:2, fx:"gold",    rUp:2, tag:"#c98a1a", st:[0,0,10,0,60,0], skipGold:1 },
  { id:"cosmic",  n:"星空", label:"星空", w:4,   sc:2, fx:"cosmic",  rUp:2, tag:"#5a2a9a", st:[25,25,25,25,25,25] },
  { id:"red",     n:"赤紅", label:"赤紅", w:22,  sc:2, hue:2,   tag:"#d9382c", st:[0,12,0,0,0,0] },
  { id:"blue",    n:"蒼藍", label:"蒼藍", w:22,  sc:2, hue:214, tag:"#2f6fd6", st:[0,0,8,8,0,0] },
  { id:"green",   n:"翠綠", label:"翠綠", w:22,  sc:2, hue:126, tag:"#3fa34a", st:[10,0,0,0,0,5] },
  { id:"amber",   n:"琥珀", label:"琥珀", w:22,  sc:2, hue:44,  tag:"#d99a1f", st:[0,0,0,0,12,5] },
  { id:"violet",  n:"紫羅蘭", label:"紫羅蘭", w:22, sc:2, hue:276, tag:"#8a4ad6", st:[0,0,0,12,0,0] },
  { id:"pink",    n:"桃粉", label:"桃粉", w:22,  sc:2, hue:332, tag:"#e0529a", st:[0,0,0,0,10,10] },
  { id:"orange",  n:"橙橘", label:"橙橘", w:22,  sc:2, hue:24,  tag:"#e2761e", st:[0,10,0,0,0,0] },
  { id:"cyan",    n:"青碧", label:"青碧", w:22,  sc:2, hue:182, tag:"#1ea8b0", st:[0,0,0,10,0,8] },
  { id:"white",   n:"雪白", label:"雪白", w:22,  sc:2, pale:1,  tag:"#8a93a0", st:[0,0,10,0,5,0] },
  { id:"black",   n:"墨黑", label:"墨黑", w:22,  sc:2, dark:1,  tag:"#3a3342", st:[0,10,5,0,0,5] },
  { id:"fire",    n:"烈焰", label:"烈焰", w:15,  sc:2, fx:"fire",    rUp:1, tag:"#e8541c", st:[0,25,0,10,0,5] },
  { id:"frost",   n:"冰霜", label:"冰霜", w:15,  sc:2, fx:"frost",   rUp:1, tag:"#3aa8d8", st:[0,0,25,10,0,0] },
  { id:"thunder", n:"雷電", label:"雷電", w:15,  sc:2, fx:"thunder", rUp:1, tag:"#c8a410", st:[0,10,0,10,0,25] },
  { id:"toxic",   n:"劇毒", label:"劇毒", w:15,  sc:2, fx:"toxic",   rUp:1, tag:"#6a9a1c", st:[5,15,0,15,0,0] },
  { id:"metal",   n:"鋼鐵", label:"鋼鐵", w:18,  sc:2, fx:"metal",   rUp:1, tag:"#6a7a8a", st:[20,0,30,0,0,-10] }
]);
