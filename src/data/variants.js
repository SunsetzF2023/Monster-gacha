/* =========================================================
   形態：每隻怪物都會有下面這些形態，各自算一個圖鑑格
   id     存檔用代號（發布後不要改）
   n      加在名字前面的字，例如「暗影」→「暗影史萊姆」
   w      出現權重（抽到某隻怪物後，再決定是哪種形態；合計 1000 = 100%）
   bump   稀有度提升幾級（N→R→SR→SSR→UR，最高 UR）
   sc     像素大小：1 迷你 / 2 普通 / 3 巨型
   fx     調色效果：shiny 異色 / shadow 暗影 / crystal 水晶 / gold 黃金 / ancient 遠古 / cosmic 星空
   st     能力值加成 [體力, 攻擊, 防禦, 魔力, 運氣, 速度]
   skipGold  本身就是金色的怪物（gold:1）不會有這個形態
   ⚠ 新形態請加在最後面
   ========================================================= */
addVariants([
  { id:"base",    n:"",     label:"普通", w:560, bump:0, sc:2 },
  { id:"mini",    n:"迷你", label:"迷你", w:120, bump:0, sc:1, st:[-15,-10,-5,0,10,30] },
  { id:"giant",   n:"巨型", label:"巨型", w:100, bump:1, sc:3, st:[40,20,15,0,-5,-20] },
  { id:"shiny",   n:"異色", label:"異色", w:70, bump:1, sc:2, fx:"shiny",   st:[0,0,0,10,25,0] },
  { id:"shadow",  n:"暗影", label:"暗影", w:60, bump:1, sc:2, fx:"shadow",  st:[0,30,0,15,-10,10] },
  { id:"ancient", n:"遠古", label:"遠古", w:40, bump:2, sc:2, fx:"ancient", st:[20,5,35,10,0,-15] },
  { id:"crystal", n:"水晶", label:"水晶", w:25, bump:2, sc:2, fx:"crystal", st:[-5,0,20,40,10,0] },
  { id:"gold",    n:"黃金", label:"黃金", w:15, bump:2, sc:2, fx:"gold",    st:[0,0,10,0,60,0], skipGold:1 },
  { id:"cosmic",  n:"星空", label:"星空", w:10, bump:3, sc:2, fx:"cosmic",  st:[25,25,25,25,25,25] }
]);
