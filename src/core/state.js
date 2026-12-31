import { MI } from "./catalog.js";
import { PACKS } from "../data/registry.js";
import { Cloud } from "./cloud.js";
import { esc, toast } from "./util.js";
import { I18N } from "./i18n.js";

/* =========================================================
   存檔（保存在瀏覽器的 localStorage）
   ========================================================= */
export const KEY = "wanguai-v4";

/* 舊版（v2 / v3）用數字編號存怪物，這張表把舊編號換成新的 id */
export const LEGACY_IDS = ["ab-pig","ab-helmet","ab-mustache","ab-king","ab-red","ab-bomb","dq-slime","dq-she-slime","dq-metal","dq-liquid","dq-king",
  "pvz-basic","pvz-cone","pvz-bucket","pvz-pole","pvz-gargantuar","pvz-zomboss","coc-goblin","coc-giant","coc-dragon","coc-pekka",
  "cr-skeleton","cr-spear","cr-minipekka","mc-zombie","mc-creeper","mc-ender-dragon","au-impostor","sm-marine","sm-captain","tr-monkey","tr-monkey-boss","ctr-omnom",
  "ter-bunny","ter-squirrel","ter-mouse","ter-bird","ter-goldfish","ter-frog","ter-butterfly","ter-gold-frog","ter-gold-squirrel","ter-gold-goldfish","ter-gold-butterfly","ter-gold-bunny",
  "ter-slime-green","ter-slime-blue","ter-slime-purple","ter-slime-red","ter-slime-yellow","ter-slime-ice","ter-slime-sand","ter-slime-jungle","ter-slime-black","ter-slime-rainbow","ter-pinky","ter-slime-gold",
  "ter-zombie","ter-demon-eye","ter-cave-bat","ter-skeleton","ter-eater","ter-harpy","ter-hornet","ter-fire-imp","ter-hellbat","ter-pixie","ter-mimic","ter-wraith","ter-voodoo","ter-goblin-sorcerer",
  "ter-king-slime","ter-eoc","ter-eow","ter-boc","ter-queen-bee","ter-skeletron","ter-deerclops","ter-queen-slime","ter-twins","ter-destroyer","ter-skeletron-prime","ter-golem","ter-cultist",
  "ter-wof","ter-plantera","ter-fishron","ter-eol","ter-moonlord"];

export function newUid(){ return String(10000000 + Math.floor(Math.random() * 90000000)); }
export function fresh(){
  const u = newUid();
  return { v:4, uid:u, name:"冒險者" + u.slice(-4), lv:1, seg:[], opened:0, dust:0, smelted:0, cid:0, pity:0, pity4:0, pityL:0, streak:0, best:0,
    packs:{ basic:10, critter:1, terraria:1, lucky:1, variant:1 }, cards:[], mk:{ stock:3, t:Date.now() }, shelf:null, daily:null,
    friends:[], notes:{}, redeemed:[], sent:0, shared:0, claimedG:[], claimedS:[], fate:[],
    pendSell:[], xp:0, lvGift:0, tot:{}, maxPity:0, team:[], tower:0, battle:{ w:0, l:0, streak:0, best:0, hist:[] },
    sound:true, vib:true, theme:"auto", lang:I18N.detect(), sel:"basic", autoSmelt:true, autoSmeltCap:"E" };
}
export function legacyCard(c, i){
  const id = LEGACY_IDS[c.id]; if(!id || !MI[id]) return null;
  return { u:i + 1, m:id, v:"base", sd:c.sd >>> 0, no:String(c.no), f:c.f || 0, t:c.t || Date.now(), from:c.from };
}
export function load(){
  try{ const s = JSON.parse(localStorage.getItem(KEY)); if(s && Array.isArray(s.cards)){ const m = Object.assign(fresh(), s); if(s.lang === undefined) m.lang = "zh-Hant"; return m; } }catch(e){}
  const f = fresh();
  for(const old of ["wanguai-v3","wanguai-v2"]){
    try{
      const o = JSON.parse(localStorage.getItem(old)); if(!o || !Array.isArray(o.cards)) continue;
      f.cards = o.cards.map(legacyCard).filter(Boolean); f.cid = f.cards.length;
      ["uid","name","lv","seg","opened","dust","smelted","pity","streak","best","redeemed","sent","shared","sound"].forEach(k => { if(o[k] !== undefined) f[k] = o[k]; });
      if(o.packs){ for(const k in o.packs){ const nk = k === "rare" ? "super" : k; if(PACKS[nk]) f.packs[nk] = (f.packs[nk] || 0) + o.packs[k]; } }
      if(Array.isArray(o.friends)) f.friends = o.friends.map(fr => ({ ...fr, a: typeof fr.a === "number" ? (LEGACY_IDS[fr.a] || "dq-slime") + "|base" : fr.a,
        w: (fr.w || []).map(w => w.i !== undefined ? { m:LEGACY_IDS[w.i], v:"base", s:w.s, n:w.n } : w).filter(w => w.m) }));
      return f;
    }catch(e){}
  }
  return f;
}
/* 存檔。寫入本機失敗（通常是存檔太大、超過瀏覽器的 5 MB 限制，微信內建瀏覽器更小）時，
   不能默默吞掉：玩家以為存好了，重新整理才發現進度倒退。所以失敗會立刻警告，
   並且仍然照常上傳雲端（雲端的上限比本機寬鬆）。 */
export let SAVE_FAIL = 0, SAVE_WARNED = 0;
export function save(){
  const j = JSON.stringify(S);
  try{ localStorage.setItem(KEY, j); SAVE_FAIL = 0; }
  catch(e){
    SAVE_FAIL++;
    if(Date.now() - SAVE_WARNED > 60000){ SAVE_WARNED = Date.now(); setTimeout(() => saveWarn(j.length, e), 0); }   // 一分鐘最多提醒一次，不洗版
  }
  if(typeof Cloud !== "undefined") Cloud.touched(j);   // 登入時自動上傳到雲端
}
/* 目前存檔大小（以「字元」計，localStorage 實際占用約是這個數字的 2 倍） */
export const SAVE_SOFT = 2400000;   // 超過這個大小就提醒：開始接近瀏覽器的上限
export function saveSize(){ try{ return JSON.stringify(S).length; }catch(e){ return 0; } }
export function saveWarn(len, err){
  const mb = (len / 1048576).toFixed(1), cloud = typeof Cloud !== "undefined" && Cloud.loggedIn;
  const msg = cloud ? `存檔太大（${mb} MB），這台裝置存不下。雲端存檔仍在同步，但請先熔煉一些用不到的卡片，並避免關閉頁面前沒同步完成。` : `存檔太大（${mb} MB），這台裝置存不下，重新整理後進度會倒退！請馬上熔煉用不到的卡片，或登入雲端帳號。`;
  if(typeof toast === "function") toast("⚠ " + msg.slice(0, 60) + "…");
  Promise.all([import("../ui/components.js"), import("../ui/dex.js")]).then(([comp, dex]) => {
    comp.openSheet(comp.sheetHd("⚠ 存檔空間不足") + `<p style="font-size:14px;line-height:1.7">${esc(msg)}</p><p class="muted">卡片越多，存檔越大。<b>熔煉</b>可以把重複、用不到的卡換成碎片，馬上縮小存檔。</p><div class="acts"><button class="pbtn gold" type="button" id="sv-melt">去熔煉</button><button class="obtn" type="button" data-x>知道了</button></div>`);
    document.getElementById("sv-melt").addEventListener("click", () => { comp.closeSheet(); dex.showFurnace(); });
  }).catch(() => {});
}

/* 已下架的卡包，換成其他卡包 */
export const RETIRED_PACKS = { team:"lucky" };
export function migrate(s){
  s.notes = s.notes && typeof s.notes === "object" ? s.notes : {};
  delete s.devArt;   // 舊版用網址 #dev 開啟開發者模式的旗標，已經不用了，留在存檔裡沒有意義也不安全，清掉
  for(const k in RETIRED_PACKS){ if(s.packs && s.packs[k]){ const to = RETIRED_PACKS[k]; s.packs[to] = (s.packs[to] || 0) + s.packs[k]; delete s.packs[k]; } }
  if(s.shelf && s.shelf.items) s.shelf.items = s.shelf.items.filter(x => PACKS[x.k]);
  if(!PACKS[s.sel]) s.sel = "basic";
  if(s.lang !== "zh-Hans" && s.lang !== "zh-Hant") s.lang = "zh-Hant";   // 舊存檔沒有語言欄位 → 保持繁體
  return s;
}
export let S = migrate(load());
export function setState(v){ S = v; }
