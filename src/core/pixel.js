import { hexToHsl, hnum, hsl, ri, rng } from "./util.js";
import { ACC, TPL } from "../data/registry.js";
import { refresh } from "../main.js";
import { MI, VI, ce, memberHas, ownedEntries, ownedSpecies, sceneOf } from "./catalog.js";
import { Cloud } from "./cloud.js";
import { FLY_SPRITES } from "../data/sprites.js";

/* =========================================================
   像素繪圖：背景場景、怪物、形態調色、組合橫幅
   ========================================================= */
/* 背景場景（64×40 像素）
   可用場景：field 草原 / sky 豬島 / lawn 草坪 / village 村莊 / arena 競技場 / blocks 方塊 / space 太空 / jungle 叢林
            ocean 海洋 / cave 洞穴 / corrupt 腐化 / crimson 猩紅 / hell 地獄 / snow 雪原 / desert 沙漠 / dungeon 地牢 / night 夜晚 */
export const SKIES=[["#7cc8ff","#a8dcff","#d9f1ff"],["#f08a5d","#f7b17a","#ffe0b0"],["#1d2b53","#2f3f73","#4a5a8f"],["#e88bb8","#f5b5d3","#ffe3ef"],["#5aa9e6","#8fcaf2","#c9e8fb"]];
export function drawBg(x,s,r){
  const W=64,H=40;
  const P=(px,py,col)=>{x.fillStyle=col;x.fillRect(px,py,1,1);};
  const R=(px,py,w,h,col)=>{x.fillStyle=col;x.fillRect(px,py,w,h);};
  const sk=SKIES[Math.floor(r()*SKIES.length)],night=sk===SKIES[2];
  function sky(gy){for(let y=0;y<gy;y++){const t=y/gy;for(let i=0;i<W;i++){let col;
      if(t<.35)col=sk[0];else if(t<.45)col=(i+y)%2?sk[0]:sk[1];else if(t<.7)col=sk[1];else if(t<.8)col=(i+y)%2?sk[1]:sk[2];else col=sk[2];P(i,y,col);}}
    if(night){for(let k=0;k<14;k++)P(ri(r,0,W-1),ri(r,0,Math.max(1,gy-6)),r()<.5?"#fff":"#ffe9a8");R(52,4,4,4,"#fff6c8");R(53,3,2,6,"#fff6c8");}
    else{const sx=ri(r,40,56);R(sx,4,4,4,"#fff2a8");R(sx+1,3,2,6,"#fff2a8");
      for(let k=0;k<2;k++){const cx=ri(r,0,44),cy=ri(r,3,Math.max(3,gy-12));R(cx,cy+1,10,2,"#fff");R(cx+2,cy,5,1,"#fff");}}}
  function tree(tx,ty){R(tx+2,ty+5,2,4,"#7a4b2a");R(tx,ty+2,6,4,"#2f8a3a");R(tx+1,ty,4,2,"#3fa34a");R(tx+1,ty+1,1,1,"#58c060");}
  function grass(gy,a,b){for(let y=gy;y<H;y++)for(let i=0;i<W;i++)P(i,y,r()<.12?b:a);}
  switch(s){
    case"sky":{const gy=31;sky(gy);for(let i=0;i<W;i++){P(i,gy,"#4caf50");P(i,gy+1,"#3d8f40");}R(0,gy+2,W,H-gy-2,"#8d6e4b");
      for(let k=0;k<20;k++)P(ri(r,0,W-1),ri(r,gy+3,H-1),"#6d543a");
      R(5,gy-9,2,9,"#6b3f1f");R(3,gy-12,2,4,"#6b3f1f");R(7,gy-12,2,4,"#6b3f1f");R(4,gy-9,4,1,"#6b3f1f");
      const bx=ri(r,46,50);R(bx,gy-14,12,2,"#c58b4b");R(bx+1,gy-12,2,12,"#c58b4b");R(bx+9,gy-12,2,12,"#c58b4b");R(bx+3,gy-6,6,6,"#9e9e9e");R(bx+3,gy-6,6,1,"#bdbdbd");break;}
    case"lawn":{const gy=15;sky(gy);R(0,4,11,12,"#e8d6b0");R(0,2,12,3,"#b5483a");R(3,9,3,5,"#7a4b2a");R(7,7,3,3,"#9ad6ea");
      for(let i=12;i<W;i+=3)R(i,10,2,5,"#f5f1e6");R(12,12,W-12,1,"#f5f1e6");
      for(let y=gy;y<H;y++)for(let i=0;i<W;i++){const q=(Math.floor((y-gy)/5)+Math.floor(i/8))%2;P(i,y,q?"#5cb85c":"#4aa64a");}
      for(let k=0;k<3;k++){const px=ri(r,14,58),py=ri(r,gy+2,H-6);R(px,py,3,3,"#2e7d32");R(px+1,py-1,1,1,"#ffd54f");}break;}
    case"village":{const gy=20;sky(gy);grass(gy,"#5fb34a","#4c9a3c");
      for(let i=0;i<W;i+=4){R(i,gy+2,3,3,"#9e9e9e");R(i,gy+2,3,1,"#bdbdbd");}
      for(let k=0;k<2;k++){const hx=k?ri(r,44,54):ri(r,2,10),hy=gy-6;R(hx,hy+3,8,6,"#a0703f");R(hx+1,hy,6,3,"#e07a2f");R(hx+2,hy-1,4,1,"#e07a2f");R(hx+3,hy+5,2,4,"#5a3a1a");}
      R(0,H-6,W,3,"#d9c08a");break;}
    case"arena":{const gy=12;sky(gy);grass(gy,"#69bb4f","#5aa844");R(0,24,W,4,"#4fa3e0");R(0,24,W,1,"#8fd0ff");R(28,23,8,6,"#8d6e4b");
      R(2,gy-2,8,10,"#9e9e9e");R(2,gy-4,8,2,"#3e6db5");R(54,gy-2,8,10,"#9e9e9e");R(54,gy-4,8,2,"#e53935");break;}
    case"blocks":{const gy=22;sky(gy);let h=gy;
      for(let bx=0;bx<16;bx++){h=Math.max(gy-4,Math.min(gy+4,h+(r()<.3?(r()<.5?-4:4):0)));if(bx>=6&&bx<=9)h=gy+4;
        for(let y=h;y<H;y+=4){const top=y===h;for(let a=0;a<4;a++)for(let b=0;b<4;b++){const col=top&&a<2?(r()<.2?"#4e9a3a":"#5fb84a"):(y>h+8?(r()<.25?"#6f6f6f":"#8a8a8a"):(r()<.25?"#6b4a2b":"#86603a"));P(bx*4+b,y+a,col);}}}
      const tx=r()<.5?2:50;R(tx+3,gy-10,2,8,"#6b4a2b");R(tx,gy-16,8,6,"#3c8a2e");R(tx+1,gy-15,2,2,"#58b048");break;}
    case"space":{for(let y=0;y<H;y++)for(let i=0;i<W;i++)P(i,y,y<14?"#0b0d1f":y<26?((i+y)%2?"#0b0d1f":"#151a3a"):"#151a3a");
      for(let k=0;k<26;k++)P(ri(r,0,W-1),ri(r,0,30),r()<.7?"#fff":"#9ad6ea");
      const pc=["#e57373","#64b5f6","#ffb74d","#ba68c8"][ri(r,0,3)],px=ri(r,6,50),py=ri(r,4,10),pr=ri(r,4,6);
      for(let y=-pr;y<=pr;y++)for(let i=-pr;i<=pr;i++)if(i*i+y*y<=pr*pr)P(px+i,py+y,(i+y)>pr/2?"#00000055":pc);
      const gy=33;R(0,gy,W,H-gy,"#5c6470");for(let i=0;i<W;i+=8)R(i,gy,1,H-gy,"#424852");R(0,gy,W,1,"#8a929e");break;}
    case"jungle":{const gy=24;sky(gy);for(let k=0;k<7;k++)tree(ri(r,-2,60),ri(r,8,16));grass(gy,"#3f8f3a","#2f7a2e");
      for(let y=gy+4;y<H;y++)for(let i=14;i<50;i++)P(i,y,(i%6===0||y%4===0)?"#9b8463":"#c2a878");
      for(let k=0;k<5;k++)R(ri(r,0,62),0,1,ri(r,4,12),"#2f7a2e");break;}
    case"ocean":{sky(12);for(let y=12;y<H;y++)for(let i=0;i<W;i++){let col=y<14?"#8fdcff":y<24?"#3a9ad9":y<33?"#2a78c0":"#e8d39a";
        if(y>=33&&r()<.15)col="#d4bb7a";else if(y>=14&&y<33&&r()<.025)col="#7cc4f0";P(i,y,col);}
      for(let k=0;k<5;k++){const bx=ri(r,0,62),by=ri(r,15,30);P(bx,by,"#cfefff");P(bx+1,by-2,"#cfefff");}
      for(let k=0;k<5;k++){const sx=ri(r,0,62),hh=ri(r,4,10);for(let y=0;y<hh;y++)P(sx+(y%2),32-y,"#2e8b57");}
      R(ri(r,4,56),35,3,1,"#ff8a80");break;}
    case"cave":{for(let y=0;y<H;y++)for(let i=0;i<W;i++)P(i,y,r()<.1?"#3a3236":(y<8?"#2a2428":"#4a4045"));
      for(let k=0;k<7;k++){const sx=ri(r,0,60),hh=ri(r,2,6);for(let y=0;y<hh;y++)R(sx+Math.floor(y/2),y,Math.max(1,3-y),1,"#5a4f55");}
      for(let k=0;k<6;k++)R(ri(r,0,62),ri(r,8,30),2,1,["#e0c068","#c0c0c8","#d07040"][k%3]);
      R(0,33,W,7,"#6a5a50");for(let i=0;i<W;i++)if(r()<.3)P(i,33,"#8a7a6a");
      const tx=r()<.5?ri(r,4,14):ri(r,50,58);x.fillStyle="rgba(255,180,60,.16)";x.beginPath();x.arc(tx,21,12,0,7);x.fill();
      R(tx,22,1,6,"#7a4b2a");R(tx-1,20,3,2,"#ffb300");P(tx,19,"#fff2a8");break;}
    case"corrupt":case"crimson":{const cr=s==="crimson",k2=cr?["#3a1018","#5a2030"]:["#1e1430","#2e2048"];
      for(let y=0;y<26;y++)for(let i=0;i<W;i++)P(i,y,y<9?k2[0]:y<18?((i+y)%2?k2[0]:k2[1]):k2[1]);
      for(let k=0;k<10;k++)P(ri(r,0,63),ri(r,0,25),cr?"#ff6a6a":"#c08aff");
      for(let k=0;k<2;k++){const tx=ri(r,2,58),tc=cr?"#5a2020":"#3a2a4a";R(tx,12,2,14,tc);R(tx-3,15,3,1,tc);R(tx+2,17,3,1,tc);R(tx-3,13,1,2,tc);}
      for(let y=26;y<H;y++)for(let i=0;i<W;i++)P(i,y,r()<.15?(cr?"#8a2a2a":"#6a4a8a"):(cr?"#6a1a20":"#4a3468"));
      for(let i=0;i<W;i++)P(i,26,cr?"#c04040":"#9a6ad0");
      const cx=r()<.5?ri(r,2,10):ri(r,48,56);R(cx,26,5,H-26,"#0a0610");break;}
    case"hell":{for(let y=0;y<H;y++)for(let i=0;i<W;i++){const t=y/H;P(i,y,t<.3?"#2a0806":t<.6?((i+y)%2?"#2a0806":"#4a120a"):"#4a120a");}
      for(let k=0;k<16;k++)P(ri(r,0,63),ri(r,0,28),r()<.5?"#ff9a3a":"#ffd060");
      const lx=r()<.5?2:40,hx=lx===2?50:6;R(hx,14,8,17,"#4a2a3a");for(let y=15;y<31;y+=3)R(hx+1,y,6,1,"#3a1a2a");R(hx+3,19,2,3,"#ffb300");
      for(let y=31;y<H;y++)for(let i=0;i<W;i++)P(i,y,r()<.2?"#3a3434":"#555050");
      R(lx,33,20,7,"#ff6a00");for(let i=lx;i<lx+20;i++)if(r()<.4)P(i,33,"#ffd040");
      for(let k=0;k<6;k++)R(ri(r,0,62),ri(r,35,38),2,1,"#ff4a2a");break;}
    case"snow":{const gy=26;sky(gy);
      for(let k=0;k<3;k++){const tx=ri(r,0,56),ty=gy-12;for(let y=0;y<10;y++){const w=Math.floor(y/2)*2+1;R(tx+4-Math.floor(w/2),ty+y,w,1,y%3===0?"#ffffff":"#2f6a4a");}R(tx+4,ty+10,1,2,"#6b4a2b");}
      for(let y=gy;y<H;y++)for(let i=0;i<W;i++)P(i,y,r()<.12?"#cfe3f5":"#f4f9ff");
      for(let k=0;k<16;k++)P(ri(r,0,63),ri(r,0,gy+8),"#ffffff");break;}
    case"desert":{const gy=24;sky(gy);const ph=r()*6;
      for(let i=0;i<W;i++){const hh=gy+Math.round(Math.sin(i/9+ph)*2);for(let y=hh;y<H;y++)P(i,y,r()<.12?"#d9a95a":"#ebc47e");}
      [ri(r,3,12),ri(r,50,58)].forEach(cx=>{const cc="#3a9a4a";R(cx,gy-9,2,10,cc);R(cx-2,gy-6,2,1,cc);R(cx-2,gy-8,1,3,cc);R(cx+2,gy-5,2,1,cc);R(cx+3,gy-7,1,3,cc);});
      break;}
    case"dojo":{const gy=24;sky(gy);
      for(let k=0;k<3;k++){const cx=ri(r,4,60),hh=ri(r,8,13);for(let y=0;y<hh;y++)R(cx-Math.floor(y*1.2),gy-6-hh+y,Math.floor(y*2.4)+1,1,k%2?"#7f9a8a":"#9ab0a0");}
      R(18,9,28,2,"#2f5a4a");R(15,11,34,1,"#244638");R(14,10,2,1,"#244638");R(48,10,2,1,"#244638");R(30,7,4,2,"#e0a630");
      R(20,12,24,gy-12,"#b5362a");for(let i=21;i<44;i+=4)R(i,12,1,gy-12,"#8e2a20");R(29,16,6,gy-16,"#4a1a10");R(31,13,2,2,"#ffd54f");
      for(let y=gy;y<H;y++)for(let i=0;i<W;i++){const ln=(y-gy)%4===3||(i+((y-gy)>>2)*3)%9===0;P(i,y,ln?"#a8987a":(r()<.08?"#bcab8c":"#cbb996"));}
      [1,58].forEach(px=>{R(px,4,5,H-4,"#c0392b");R(px+3,4,1,H-4,"#8e2a20");R(px-1,3,7,2,"#e0a630");R(px-1,H-3,7,3,"#6b4a2b");});break;}
    case"dungeon":{for(let y=0;y<H;y++)for(let i=0;i<W;i++){const row=Math.floor(y/4),off=row%2?4:0,edge=y%4===3||(i+off)%8===7;P(i,y,edge?"#1a2240":(r()<.08?"#34407a":"#2a3466"));}
      for(let k=0;k<2;k++){const cx=ri(r,4,60);for(let y=0;y<14;y+=2)P(cx,y,"#8a8a9a");}
      const wx=r()<.5?6:50;R(wx,10,6,8,"#0a0e20");R(wx+1,11,4,6,"#1a2a5a");P(wx+2,12,"#7be0ff");
      R(0,33,W,7,"#3a3a4a");for(let i=0;i<W;i+=6)R(i,33,5,1,"#5a5a6a");break;}
    case"night":{const gy=27;for(let y=0;y<gy;y++)for(let i=0;i<W;i++)P(i,y,y<10?"#0b1030":y<20?((i+y)%2?"#0b1030":"#16204a"):"#16204a");
      for(let k=0;k<20;k++)P(ri(r,0,63),ri(r,0,gy-4),"#fff");
      const mx=ri(r,44,54);R(mx,3,7,7,"#f4f1d0");R(mx-1,4,9,5,"#f4f1d0");P(mx+2,5,"#d8d4b0");P(mx+4,7,"#d8d4b0");
      for(let k=0;k<3;k++){const tx=ri(r,0,58);R(tx+2,gy-4,2,4,"#2a1a10");R(tx,gy-9,6,5,"#123a20");}
      grass(gy,"#1f4a2a","#173a20");break;}
    default:{const gy=26;sky(gy);
      for(let k=0;k<2;k++){const cx=ri(r,6,56),hh=ri(r,8,14);for(let y=0;y<hh;y++)R(cx-y,gy-hh+y,y*2+1,1,k?"#8b93a1":"#6f9d5e");}
      grass(gy,"#5fbf4a","#4aa83c");
      if(r()<.6){const wx=ri(r,0,40);R(wx,gy+6,14,4,"#4fa3e0");R(wx+2,gy+5,10,1,"#4fa3e0");R(wx+2,gy+6,4,1,"#9ad6ff");}
      const nt=ri(r,1,3);for(let k=0;k<nt;k++)tree(ri(r,0,58),gy-8);
      for(let k=0;k<8;k++)P(ri(r,0,63),ri(r,gy+1,H-1),["#ffeb3b","#ff8a80","#fff"][k%3]);}
  }
}

/* =========================================================
   怪物像素圖（16×16 合成）
   12×12 模板 + 配件 → 自動加上描邊與明暗 → 依形態調色
   ========================================================= */
export const OX = 2, OY = 3, SZ = 16;   // 模板在 16×16 畫布中的位置

/* 形態調色：回傳一個把原色轉成形態色的函式 */
export const TF = new Map();
export function tfOf(m, v){
  const key = m.id + "|" + (v ? v.id : "base"); if(TF.has(key)) return TF.get(key);
  let f = null, k = "#111", w = "#fff";
  switch(v && v.fx){
    case "shiny":   { const d = 120 + hnum(m.id) % 120; f = (h,s,l) => hsl(h + d, Math.max(s,.45), l); break; }
    case "shadow":  f = (h,s,l) => hsl(268, .4, .1 + l * .32); w = "#ff4060"; k = "#07040c"; break;
    case "crystal": f = (h,s,l) => hsl(186 + l * 20, .75, .5 + l * .42); k = "#1f5f7a"; break;
    case "gold":    f = (h,s,l) => hsl(42 + l * 8, .9, .3 + l * .55); k = "#4a2c00"; break;
    case "ancient": f = (h,s,l) => hsl(32, .16, .22 + l * .45); k = "#1e1a16"; w = "#d8d0b8"; break;
    case "cosmic":  f = (h,s,l) => hsl(245 + l * 50, .62, .12 + l * .3); w = "#ffe6ff"; k = "#05030c"; break;
    case "fire":    f = (h,s,l) => hsl(8 + l * 34, .92, .34 + l * .4); w = "#fff3b0"; k = "#3a0a00"; break;
    case "frost":   f = (h,s,l) => hsl(196 + l * 14, .7, .5 + l * .38); w = "#ffffff"; k = "#1a4a6a"; break;
    case "thunder": f = (h,s,l) => hsl(50 + l * 8, .95, .42 + l * .4); w = "#ffffff"; k = "#3a2a00"; break;
    case "toxic":   f = (h,s,l) => hsl(96 + l * 30, .7, .24 + l * .36); w = "#e8ff6a"; k = "#1a2a08"; break;
    case "metal":   f = (h,s,l) => hsl(212, .08 + s * .1, .34 + l * .42); w = "#8ae8ff"; k = "#10141a"; break;
  }
  /* 單色系：把整隻怪物換成指定色相 / 變白 / 變黑 */
  if(!f && v && v.hue !== undefined){
    const [h0, s0] = hexToHsl(m.c[0]), ref = s0 > .15 ? h0 : 0, H = v.hue;
    f = (h,s,l) => s < .14 ? (l > .88 || l < .1 ? hsl(h, s, l) : hsl(H, .55, l)) : hsl(H + (((h - ref + 540) % 360) - 180) * .5, Math.max(s, .5), l);
  }
  if(!f && v && v.pale){ f = (h,s,l) => hsl(h, s * .12, .62 + l * .36); k = "#2a2a35"; }
  if(!f && v && v.dark){ f = (h,s,l) => hsl(h, s * .5, l * .28 + .04); k = "#050408"; w = "#ffd24a"; }
  const memo = {};
  const out = { k, w, c: hex => { if(!f) return hex; if(memo[hex]) return memo[hex]; const [h,s,l] = hexToHsl(hex); return memo[hex] = f(h,s,l); } };
  TF.set(key, out); return out;
}
export const SHADE = {};
export function shade(hex, dl){ const k = hex + dl; if(SHADE[k]) return SHADE[k]; const [h,s,l] = hexToHsl(hex); return SHADE[k] = hsl(h, s, l + dl); }

/* 配件字串："crown"、"crown#ff0000"、"crown@3,-2"、"crown#ff0000@3,-2" */
export function parseAcc(str){
  const m = String(str).match(/^([a-z]+)(#[0-9a-fA-F]{3,6})?(?:@(-?\d+),(-?\d+))?$/);
  if(!m || !ACC[m[1]]){ console.warn("⚠ 找不到配件：", str); return null; }
  const A = ACC[m[1]];
  return { A, col:m[2] || A.c, x:m[3] !== undefined ? +m[3] : A.x, y:m[4] !== undefined ? +m[4] : A.y };
}

/* 外部圖片（選填）：怪物資料寫 img:"assets/sprites/xxx.png" 就會用圖片取代像素模板 */
export const IMG = {};
export function imgOf(m){
  if(!m.img) return null;
  if(!IMG[m.id]){ const im = new Image(); im.onload = () => { SPR.clear(); SCACHE.clear(); if(typeof refresh === "function") refresh(); }; im.src = m.img; IMG[m.id] = im; }
  const im = IMG[m.id]; return im.complete && im.naturalWidth ? im : null;
}
export const IMG_FX = { shiny:"hue-rotate(150deg) saturate(1.3)", shadow:"brightness(.45) saturate(.6) hue-rotate(240deg)", crystal:"saturate(.4) brightness(1.3) hue-rotate(160deg)",
  gold:"sepia(1) saturate(3) brightness(1.1)", ancient:"sepia(.8) saturate(.4) brightness(.8)", cosmic:"hue-rotate(220deg) brightness(.6) saturate(1.6)",
  fire:"sepia(1) saturate(4) hue-rotate(-20deg) brightness(1.1)", frost:"saturate(.6) hue-rotate(170deg) brightness(1.25)", thunder:"sepia(1) saturate(4) hue-rotate(15deg) brightness(1.2)",
  toxic:"hue-rotate(90deg) saturate(1.4) brightness(.9)", metal:"grayscale(.9) brightness(1.1) contrast(1.2)" };
export function imgFilter(v){ if(!v) return ""; if(IMG_FX[v.fx]) return IMG_FX[v.fx]; if(v.hue !== undefined) return `hue-rotate(${v.hue}deg) saturate(1.4)`; if(v.pale) return "grayscale(1) brightness(1.5)"; if(v.dark) return "brightness(.3) saturate(.6)"; return ""; }

/* =========================================================
   立繪（48×48）：開發者上傳的高細節像素圖，優先於 16×16 的程式像素畫
   ・資料來自 assets/art/art.json（怪物 id → 檔案），載入後自動取代
   ・形態仍然由濾鏡產生，所以上傳一張普通形態，所有形態都會自動套上
   ・舊怪物完全不受影響：沒有立繪的，照舊用程式畫
   ========================================================= */
export const ART = {};            // { 怪物id: { src:"assets/art/xxx.png?v=1", img:Image } }
export const ART_SZ = 48;
export function refreshArtCanvases(){
  document.querySelectorAll("canvas[data-art-m]").forEach(cv => {
    const m = MI[cv.dataset.artM]; if(!m) return;
    const hd = !!artOf(m);
    if((cv.dataset.artHd === "1") === hd) return;
    const next = scene({ m:cv.dataset.artM, v:cv.dataset.artV || "base", sd:Number(cv.dataset.artSd) || 0 }, cv.dataset.artSil === "1");
    cv.width = next.width; cv.height = next.height;
    cv.getContext("2d").drawImage(next, 0, 0);
    cv.dataset.artHd = hd ? "1" : "0";
  });
}
export function artOf(m){
  const a = ART[m.id]; if(!a) return null;
  if(!a.img){ const im = new Image(); im.crossOrigin = "anonymous";   /* 雲端立繪在 Supabase 網域，不加這行畫布會被「污染」，讀像素時整張卡片出錯 */
    im.onerror = () => { a.bad = 1; SPR.clear(); SCACHE.clear(); refreshArtCanvases(); if(typeof refresh === "function") refresh(); };
    im.onload = () => { SPR.clear(); SCACHE.clear(); refreshArtCanvases(); if(typeof refresh === "function") refresh(); };
    im.src = a.src; a.img = im; }
  return !a.bad && a.img.complete && a.img.naturalWidth ? a.img : null;
}
/* 形態濾鏡（立繪用）：比舊怪物的濾鏡更保守，保留眼睛、發光處這些細節 */
export const ART_FX = {
  shiny:"hue-rotate(150deg) saturate(1.25)", shadow:"brightness(.42) saturate(.55) hue-rotate(240deg) contrast(1.15)", crystal:"saturate(.35) brightness(1.3) hue-rotate(165deg)",
  gold:"sepia(1) saturate(3.2) brightness(1.08) contrast(1.1)", ancient:"sepia(.8) saturate(.45) brightness(.82) contrast(1.05)", cosmic:"hue-rotate(225deg) brightness(.58) saturate(1.7) contrast(1.1)",
  fire:"sepia(1) saturate(4.2) hue-rotate(-22deg) brightness(1.08)", frost:"saturate(.6) hue-rotate(172deg) brightness(1.22)", thunder:"sepia(1) saturate(4.2) hue-rotate(14deg) brightness(1.18)",
  toxic:"hue-rotate(92deg) saturate(1.4) brightness(.88)", metal:"grayscale(.9) brightness(1.1) contrast(1.25)"
};
export function artFilter(v){ if(!v) return ""; if(ART_FX[v.fx]) return ART_FX[v.fx]; if(v.hue !== undefined) return `hue-rotate(${v.hue}deg) saturate(1.35)`; if(v.pale) return "grayscale(1) brightness(1.45)"; if(v.dark) return "brightness(.3) saturate(.6)"; return ""; }
/* 立繪的「內容框」：角色實際占用的範圍（x0,y0,x1,y1），載入時掃描一次。卡面依這個框放大置中，空白邊不會浪費卡面 */
export function artBox(m){
  const a = ART[m.id]; if(!a || !a.img || !a.img.complete) return null; if(a.box) return a.box;
  const c = document.createElement("canvas"); c.width = c.height = ART_SZ; const x = c.getContext("2d"); x.drawImage(a.img, 0, 0, ART_SZ, ART_SZ);
  let d; try{ d = x.getImageData(0, 0, ART_SZ, ART_SZ).data; }catch(e){ return a.box = [0, 0, ART_SZ, ART_SZ]; }   // 讀不到像素就用整張，不讓卡片出錯
  let x0 = ART_SZ, y0 = ART_SZ, x1 = 0, y1 = 0;
  for(let y = 0; y < ART_SZ; y++) for(let i = 0; i < ART_SZ; i++) if(d[(y * ART_SZ + i) * 4 + 3] > 20){ if(i < x0) x0 = i; if(i > x1) x1 = i; if(y < y0) y0 = y; if(y > y1) y1 = y; }
  return a.box = x1 >= x0 ? [x0, y0, x1 + 1, y1 + 1] : [0, 0, ART_SZ, ART_SZ];
}
/* =========================================================
   手動套用濾鏡（v320）：iPhone / 微信的瀏覽器（WebKit）不支援畫布的 ctx.filter，
   設了也沒反應，所以立繪的 24 個形態在 iPhone 上看起來全部一樣。
   這裡把 CSS 濾鏡（hue-rotate、saturate、sepia、grayscale、brightness、contrast）
   用 W3C 規格的同一套矩陣逐像素計算，任何瀏覽器結果都一樣。
   ========================================================= */
export function fxMatrix(name, a){
  const S = (r1, r2, r3) => [...r1, ...r2, ...r3];
  if(name === "grayscale"){ const s = 1 - Math.min(1, a); return S([.2126 + .7874 * s, .7152 - .7152 * s, .0722 - .0722 * s], [.2126 - .2126 * s, .7152 + .2848 * s, .0722 - .0722 * s], [.2126 - .2126 * s, .7152 - .7152 * s, .0722 + .9278 * s]); }
  if(name === "sepia"){ const s = 1 - Math.min(1, a); return S([.393 + .607 * s, .769 - .769 * s, .189 - .189 * s], [.349 - .349 * s, .686 + .314 * s, .168 - .168 * s], [.272 - .272 * s, .534 - .534 * s, .131 + .869 * s]); }
  if(name === "saturate"){ const s = a; return S([.213 + .787 * s, .715 - .715 * s, .072 - .072 * s], [.213 - .213 * s, .715 + .285 * s, .072 - .072 * s], [.213 - .213 * s, .715 - .715 * s, .072 + .928 * s]); }
  if(name === "hue-rotate"){ const r = a * Math.PI / 180, c = Math.cos(r), n = Math.sin(r);
    return S([.213 + c * .787 - n * .213, .715 - c * .715 - n * .715, .072 - c * .072 + n * .928], [.213 - c * .213 + n * .143, .715 + c * .285 + n * .140, .072 - c * .072 - n * .283], [.213 - c * .213 - n * .787, .715 - c * .715 + n * .715, .072 + c * .928 + n * .072]); }
  return null;
}
export function fxParse(str){
  const out = [], re = /([a-z-]+)\(\s*([-\d.]+)(deg|%)?\s*\)/g; let m;
  while((m = re.exec(str || ""))){ let v = parseFloat(m[2]); if(m[3] === "%") v /= 100; if(isFinite(v)) out.push([m[1], v]); }
  return out;
}
/* 在已經畫好的畫布上套用濾鏡；讀不到像素（跨網域）就回傳 false */
export function fxApply(ctx, w, h, str){
  const ops = fxParse(str); if(!ops.length) return true;
  let im; try{ im = ctx.getImageData(0, 0, w, h); }catch(e){ return false; }
  const d = im.data, mats = ops.map(([n, a]) => ({ n, a, m:fxMatrix(n, a) }));
  for(let i = 0; i < d.length; i += 4){
    if(!d[i + 3]) continue;
    let r = d[i], g = d[i + 1], b = d[i + 2];
    for(const o of mats){
      if(o.m){ const M = o.m, R = M[0] * r + M[1] * g + M[2] * b, G = M[3] * r + M[4] * g + M[5] * b, B = M[6] * r + M[7] * g + M[8] * b; r = R; g = G; b = B; }
      else if(o.n === "brightness"){ r *= o.a; g *= o.a; b *= o.a; }
      else if(o.n === "contrast"){ const k = 127.5 * (1 - o.a); r = r * o.a + k; g = g * o.a + k; b = b * o.a + k; }
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
    }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  ctx.putImageData(im, 0, 0); return true;
}
/* 畫圖片並套用濾鏡：優先手動計算（各瀏覽器一致），讀不到像素時才退回 ctx.filter */
export function fxDraw(x, im, w, h, str){
  if(!str){ x.drawImage(im, 0, 0, w, h); return; }
  x.drawImage(im, 0, 0, w, h);
  if(fxApply(x, w, h, str)) return;
  x.clearRect(0, 0, w, h); x.filter = str; x.drawImage(im, 0, 0, w, h); x.filter = "none";
}

export function artCanvas(m, v, sil){
  const im = artOf(m); if(!im) return null;
  const c = document.createElement("canvas"); c.width = c.height = ART_SZ; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  fxDraw(x, im, ART_SZ, ART_SZ, sil ? "" : artFilter(v));
  if(sil){ x.globalCompositeOperation = "source-in"; x.fillStyle = "#2a2433"; x.fillRect(0, 0, ART_SZ, ART_SZ); }
  return c;
}
/* 啟動時讀取立繪清單，有兩個來源：
   ① 雲端（Supabase）：開發者在遊戲裡按「發布」的，優先使用；沒網路或沒啟用時自動略過
   ② assets/art/art.json：放在專案裡的檔案，當備援（原本推上 GitHub 的立繪仍然有效）
   兩個都沒有，就當作沒有立繪，照舊顯示 16×16 像素圖 */
export async function loadArt(){
  let n = 0;
  try{   // ② 專案裡的檔案
    const r = await fetch("assets/art/art.json?t=" + Math.floor(Date.now() / 600000), { cache:"no-cache" });
    if(r.ok){ const j = await r.json(); for(const id in j){ if(MI[id] && j[id] && j[id].f){ ART[id] = { src:"assets/art/" + j[id].f + (j[id].v ? "?v=" + j[id].v : ""), from:"file" }; n++; } } }
  }catch(e){}
  try{   // ① 雲端
    if(typeof Cloud !== "undefined" && Cloud.on && Cloud.artOk){
      const list = await Cloud.artList();
      for(const x of list){ if(MI[x.mid] && x.file){ const old = ART[x.mid]; ART[x.mid] = { src:Cloud.artUrl(x.file, x.ver), from:"cloud" }; if(!old) n++; } }
    }
  }catch(e){ if(typeof Cloud !== "undefined") Cloud.noArt(e); }
  if(n){ SPR.clear(); SCACHE.clear(); for(const id in ART) if(MI[id]) artOf(MI[id]); refreshArtCanvases(); if(typeof refresh === "function") refresh(); }
}

export const SPR = new Map();
export function composite(m, v, sil){
  const key = m.id + "|" + (v ? v.id : "base") + (sil ? "|s" : ""); if(SPR.has(key)) return SPR.get(key);
  const art = artCanvas(m, v, sil); if(art){ SPR.set(key, art); return art; }
  const c = document.createElement("canvas"); c.width = c.height = SZ; const x = c.getContext("2d");
  const im = imgOf(m);
  if(im){
    x.imageSmoothingEnabled = false;
    fxDraw(x, im, SZ, SZ, sil ? "" : imgFilter(v));
    if(sil){ x.globalCompositeOperation = "source-in"; x.fillStyle = "#2a2433"; x.fillRect(0, 0, SZ, SZ); }
    SPR.set(key, c); return c;
  }
  const T = tfOf(m, v), fx = v && v.fx, hs = hnum(m.id);
  const G = Array.from({ length:SZ }, () => Array(SZ).fill(null));   // { col, body }
  const pal = { "1":m.c[0], "2":m.c[1], "3":m.c[2], y:"#ffe066", r:"#e53935" };
  const put = (gx, gy, ch, accCol, onlyEmpty) => {
    if(gx < 0 || gy < 0 || gx >= SZ || gy >= SZ || ch === "." || ch === " ") return;
    if(onlyEmpty && G[gy][gx]) return;
    let col, body = true;
    if(ch === "k"){ col = T.k; body = false; }
    else if(ch === "w"){ col = T.w; body = false; }
    else if(ch === "a") col = accCol;
    else if(ch === "d") col = shade(accCol, -.18);
    else col = pal[ch] || "#f0f";
    G[gy][gx] = { col: body ? T.c(col) : col, body };
  };
  const accs = (m.acc || []).map(parseAcc).filter(Boolean);
  const drawAcc = back => accs.filter(a => !!a.A.back === back).forEach(a => a.A.p.forEach((row, y) => row.split("").forEach((ch, i) => put(OX + a.x + i, OY + a.y + y, ch, a.col, back))));
  (TPL[m.t] || TPL.blob).forEach((row, y) => row.padEnd(12, ".").slice(0, 12).split("").forEach((ch, i) => put(OX + i, OY + y, ch)));
  drawAcc(false);
  drawAcc(true);

  /* 明暗 + 形態花紋 */
  const filled = (gx, gy) => gx >= 0 && gy >= 0 && gx < SZ && gy < SZ && !!G[gy][gx];
  const outCol = sil ? "#17121e" : shade(T.c(m.c[0]), -.38);
  for(let gy = 0; gy < SZ; gy++) for(let gx = 0; gx < SZ; gx++){
    const g = G[gy][gx]; if(!g) continue;
    let col = g.col;
    if(sil) col = "#2a2433";
    else if(g.body){
      if(!filled(gx, gy - 1)) col = shade(col, .1);
      else if(!filled(gx, gy + 1) || !filled(gx + 1, gy)) col = shade(col, -.12);
      const i = gx - OX, y = gy - OY;
      if(fx === "cosmic" && (i*7 + y*13 + hs) % 9 === 0) col = (i + y) % 2 ? "#ffffff" : "#ff9ef0";
      if(fx === "crystal" && (i + y) % 5 === 0) col = "#ffffff";
      if(fx === "ancient" && (i*5 + y*3 + hs) % 11 === 0) col = "#6b8a4a";
      if(fx === "fire" && (i*3 + y*5 + hs) % 8 === 0) col = "#ffd060";
      if(fx === "frost" && (i + y*2 + hs) % 7 === 0) col = "#ffffff";
      if(fx === "thunder" && (i*5 + y*3 + hs) % 9 === 0) col = "#fff6a0";
      if(fx === "toxic" && (i*7 + y*5 + hs) % 8 === 0) col = "#c27aff";
      if(fx === "metal" && ((i + y) % 4 === 0 || (i*3 + y*7 + hs) % 11 === 0)) col = (i + y) % 4 === 0 ? shade(col, .1) : "#1a1e26";
    }
    x.fillStyle = col; x.fillRect(gx, gy, 1, 1);
  }
  /* 描邊 */
  x.fillStyle = outCol;
  for(let gy = 0; gy < SZ; gy++) for(let gx = 0; gx < SZ; gx++){
    if(G[gy][gx]) continue;
    if(filled(gx - 1, gy) || filled(gx + 1, gy) || filled(gx, gy - 1) || filled(gx, gy + 1)) x.fillRect(gx, gy, 1, 1);
  }
  SPR.set(key, c); return c;
}

/* 把怪物畫到 (ox, oy)；ox、oy 是 12×12 模板左上角的位置，sc 是放大倍數 */
export function drawSprite(x, m, ox, oy, sc, sil, v){
  x.imageSmoothingEnabled = false;
  const c = composite(m, v, sil);
  if(c.width > SZ){   // 立繪：48×48 畫布，角色約占 44 格；換算成和 12×12 模板差不多的「站位」，腳底對齊、水平置中
    const k = sc * 12 / 44 * 1.18, w = c.width * k, h = c.height * k;     // 立繪比像素模板更精細，所以放大到略大於模板
    x.drawImage(c, ox + 6 * sc - w / 2, oy + 12 * sc - h + 1.5 * k, w, h); return;
  }
  x.drawImage(c, ox - OX * sc, oy - OY * sc, SZ * sc, SZ * sc);
}
export function spriteCanvas(m, sil, v){ const s = composite(m, v, sil), c = document.createElement("canvas"); c.width = c.height = s.width; c.getContext("2d").drawImage(s, 0, 0); return c; }
export function entryCanvas(e, sil){ return spriteCanvas(e.m, sil, e.v); }
export function paintTo(cv, e){ const s = composite(e.m, e.v, false); cv.width = cv.height = s.width; const x = cv.getContext("2d"); x.clearRect(0, 0, s.width, s.width); x.drawImage(s, 0, 0); }

/* 形態的額外光效 */
export function drawFx(x, fx, ox, oy, size, r, gold){
  const dot = (px, py, col) => { x.fillStyle = col; x.fillRect(px, py, 1, 1); };
  const star = (px, py, col) => { x.fillStyle = col; x.fillRect(px, py, 1, 1); x.fillRect(px - 1, py, 3, 1); x.fillRect(px, py - 1, 1, 3); };
  if(gold || fx === "gold") for(let k = 0; k < 6; k++) star(ri(r, ox - 4, ox + size + 2), ri(r, oy - 2, oy + size - 2), "#fff6c8");
  if(fx === "crystal") for(let k = 0; k < 6; k++) star(ri(r, ox - 4, ox + size + 2), ri(r, oy - 2, oy + size - 2), k % 2 ? "#ffffff" : "#9ff0ff");
  if(fx === "cosmic"){ for(let k = 0; k < 10; k++) dot(ri(r, ox - 8, ox + size + 6), ri(r, oy - 4, oy + size), ["#fff","#ff9ef0","#9ad6ff"][k % 3]); star(ri(r, ox - 6, ox + size + 4), ri(r, oy, oy + 6), "#fff"); }
  if(fx === "fire") for(let k = 0; k < 8; k++){ const px = ri(r, ox - 3, ox + size + 2), py = ri(r, oy - 6, oy + size - 6); dot(px, py, k % 2 ? "#ffb040" : "#ff5a20"); dot(px, py - 1, "rgba(255,120,30,.5)"); }
  if(fx === "frost") for(let k = 0; k < 7; k++) star(ri(r, ox - 4, ox + size + 2), ri(r, oy - 4, oy + size - 2), k % 2 ? "#ffffff" : "#bfeaff");
  if(fx === "thunder") for(let b = 0; b < 2; b++){ let px = ri(r, ox - 2, ox + size), py = Math.max(0, oy - 4); for(let k = 0; k < 5; k++){ dot(px, py, "#fff6a0"); dot(px + 1, py, "#ffd400"); py += 2; px += k % 2 ? -2 : 2; } }
  if(fx === "toxic") for(let k = 0; k < 6; k++){ const px = ri(r, ox - 3, ox + size + 1), py = ri(r, oy - 6, oy + size - 4); x.fillStyle = "#c27aff"; x.fillRect(px, py, 2, 2); x.fillStyle = "#e8ff6a"; x.fillRect(px, py, 1, 1); }
  if(fx === "metal") for(let k = 0; k < 4; k++) star(ri(r, ox - 2, ox + size), ri(r, oy, oy + size - 2), "#d8f4ff");
  if(fx === "shadow") for(let k = 0; k < 12; k++){ const px = ri(r, ox - 3, ox + size + 2), py = ri(r, oy - 4, oy + size - 4); dot(px, py, k % 2 ? "#7a3fc0" : "#b07cff"); dot(px, py - 1, "rgba(122,63,192,.5)"); }
}

/* 卡面：背景 + 怪物 + 光效（舊怪物 64×40；有立繪的怪物用 3 倍解析度 192×120，背景放大 3 倍維持原本的像素感，立繪保留細節） */
export const SCACHE = new Map();
function cacheSet(k, v){ if(SCACHE.size >= 400) SCACHE.delete(SCACHE.keys().next().value); SCACHE.set(k, v); }
export function scene(card, sil){
  const e = ce(card), m = e.m, v = e.v, ck = e.key + ":" + card.sd + ":" + (sil ? 1 : 0);
  const hd = !!artOf(m), K = hd ? 3 : 1, W = 64 * K, H = 40 * K;           // 立繪還沒載入完之前，先用舊的畫法，載入完 refresh 時會自動換
  const out = document.createElement("canvas"); out.width = W; out.height = H;
  out.dataset.artM = m.id; out.dataset.artV = v.id; out.dataset.artSd = String(card.sd || 0); out.dataset.artSil = sil ? "1" : "0"; out.dataset.artHd = hd ? "1" : "0";
  const cacheKey = ck + (hd ? ":hd" : "");
  if(SCACHE.has(cacheKey)){ out.getContext("2d").drawImage(SCACHE.get(cacheKey), 0, 0); return out; }
  const c = document.createElement("canvas"); c.width = 64; c.height = 40; const x = c.getContext("2d");
  const s = sceneOf(m), r = rng(card.sd ^ 0x9e3779b9);
  drawBg(x, s, r);
  const sc = v.sc || 2, size = 12 * sc, fly = FLY_SPRITES.has(m.t), ox = Math.round((64 - size) / 2);
  const oy = fly ? (m.t === "fish" && s === "ocean" ? Math.round((40 - size) / 2) + 3 : Math.max(1, Math.round((40 - size) / 2) - 6)) : 40 - size - 2;
  if(!hd){
    x.fillStyle = "rgba(0,0,0,.25)";
    const sw = Math.round(size * .75), sx = Math.round(32 - sw / 2);
    if(fly) x.fillRect(sx + 3, 37, sw - 6, 1); else { x.fillRect(sx, 37, sw, 2); x.fillRect(sx + 2, 36, sw - 4, 1); }
    drawSprite(x, m, ox, oy, sc, sil, v);
    if(!sil) drawFx(x, v.fx, ox, oy, size, r, m.gold);
    if(sil){ x.fillStyle = "rgba(40,30,50,.35)"; x.fillRect(0, 0, 64, 40); }
    cacheSet(cacheKey, c); out.getContext("2d").drawImage(c, 0, 0); return out;
  }
  /* ---- 立繪版本 ---- */
  const big = document.createElement("canvas"); big.width = W; big.height = H; const g = big.getContext("2d"); g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, W, H);                                                     // 背景：原本的 64×40 放大 3 倍
  /* 依立繪的「內容框」放大：角色高度占卡面約 88%（寬度也不超過卡面 84%），水平置中、腳底貼近地面；空白邊會被裁掉，不浪費卡面 */
  const art = composite(m, v, sil), bx = artBox(m) || [0, 0, ART_SZ, ART_SZ], cw = bx[2] - bx[0], ch = bx[3] - bx[1];
  const vk = (v.sc || 2) / 2;                                                          // 形態大小：迷你 ×0.5、普通 ×1、巨型 ×1.5（和舊怪物的規則一致）
  const scl = Math.min(H * (m.k === "boss" ? .9 : .84) * (vk < 1 ? .62 : vk > 1 ? 1.12 : 1) / ch, W * (vk > 1 ? .92 : .8) / cw), dw = cw * scl, dh = ch * scl;
  const dx = Math.round((W - dw) / 2), dy = fly ? Math.round((H - dh) / 2) : Math.round(H - dh - 1.5 * K);
  const ax = dx, ay = dy, aw = dw, ah = dh;
  g.fillStyle = "rgba(0,0,0,.28)";                                                // 腳下的陰影
  if(!fly){ const sw = Math.round(Math.min(aw, W * .6) * .7); g.beginPath(); g.ellipse(W / 2, H - 1.8 * K, sw / 2, 2.2 * K, 0, 0, Math.PI * 2); g.fill(); }
  g.drawImage(art, bx[0], bx[1], cw, ch, ax, ay, aw, ah);
  if(!sil){ const fxc = document.createElement("canvas"); fxc.width = 64; fxc.height = 40; const fx2 = fxc.getContext("2d");
    const hw = Math.round(dw / K), hh = Math.round(dh / K); drawFx(fx2, v.fx, Math.round((64 - hw) / 2), Math.round(40 - hh - 2), Math.max(hw, hh), r, m.gold); g.drawImage(fxc, 0, 0, W, H); }   // 形態光效依立繪的實際大小定位   // 形態光效維持原本的樣子（放大 3 倍）
  if(sil){ g.fillStyle = "rgba(40,30,50,.35)"; g.fillRect(0, 0, W, H); }
  cacheSet(cacheKey, big); out.getContext("2d").drawImage(big, 0, 0); return out;
}

/* 組合橫幅（128×80）：背景 + 成員站位；沒收集到的顯示剪影 */
export function memberPos(n){
  return Array.from({ length:n }, (_, i) => {
    const fx = (i + 1) / (n + 1), mid = 1 - Math.abs(fx - .5) * 2;
    return { x:Math.round(fx * 128), y: n > 5 ? (i % 2 ? 74 : 58) : Math.round(58 + mid * 14) };
  });
}
export function groupBanner(g, done){
  const c = document.createElement("canvas"); c.width = 128; c.height = 80; const x = c.getContext("2d"); x.imageSmoothingEnabled = false;
  const bg = document.createElement("canvas"); bg.width = 64; bg.height = 40;
  drawBg(bg.getContext("2d"), g.scene || sceneOf(g.mem[0].m), rng(hnum(g.id)));
  x.drawImage(bg, 0, 0, 128, 80);
  if(!done){ const d = x.getImageData(0, 0, 128, 80), p = d.data;
    for(let i = 0; i < p.length; i += 4){ const l = p[i]*.3 + p[i+1]*.59 + p[i+2]*.11; p[i] = (p[i]*.25 + l*.75)*.78; p[i+1] = (p[i+1]*.25 + l*.75)*.76; p[i+2] = (p[i+2]*.25 + l*.75)*.84; }
    x.putImageData(d, 0, 0); }
  const own = ownedSpecies(), ownE = ownedEntries();
  memberPos(g.mem.length).forEach((pos, i) => {
    const mb = g.mem[i], has = memberHas(mb, own, ownE);
    x.fillStyle = "rgba(0,0,0,.3)"; x.fillRect(pos.x - 9, pos.y - 1, 18, 2); x.fillRect(pos.x - 7, pos.y - 2, 14, 1);
    drawSprite(x, mb.m, pos.x - 12, pos.y - 25, 2, !has, mb.f ? VI[mb.f] : VI.base);
  });
  return c;
}
