import { ENTRIES, M, ORDER, ce, groupDone, ownedEntries, ownedSpecies, rIdx } from "../core/catalog.js";
import { S } from "../core/state.js";
import { STAT_AT, TRAIT_SRPLUS_N, info } from "../core/stats.js";
import { GROUPS } from "../data/registry.js";
import { Cloud } from "../core/cloud.js";
import { $, esc } from "../core/util.js";

/* =========================================================
   獎盃：每項有多個階段，達成越多階段獎盃顏色越高級
   ========================================================= */
export function trophies(){
  const ownS = ownedSpecies(), ownE = ownedEntries(), rset = new Set(S.cards.map(c => ce(c).r)), tset = new Set();
  const T = S.tot || {}, B = S.battle || {};
  S.cards.forEach(c => info(c).traits.forEach(t => { if(rIdx(t.r) >= 2) tset.add(t.t); }));
  const cnt = f => M.filter(m => ownS.has(m.id) && f(m)).length;
  const fullSp = M.filter(m => m.forms.every(f => ownE.has(f.key))).length;
  const grp = GROUPS.filter(g => groupDone(g, ownS, ownE)).length;
  const forms = v => ENTRIES.filter(e => e.v.id === v && ownE.has(e.key)).length;
  const nOf = r => S.cards.filter(c => ce(c).r === r).length;
  const nUp = r => S.cards.filter(c => rIdx(ce(c).r) >= rIdx(r)).length;
  const infos = S.cards.map(info);
  const top = M.filter(m => m.k === "boss").length;
  const out = [
    { n:"收藏",       d:v => `擁有 ${v} 張卡`, v:S.cards.length, t:[20,100,300,800,2000] },
    { n:"開箱手",     d:v => `開啟 ${v} 包`, v:S.opened, t:[30,150,500,1200,3000] },
    { n:"等級",       d:v => `升到 ${v} 級`, v:S.lv, t:[20,100,300,1000,3000] },
    { n:"常客",       d:v => `在市場領取 ${v} 包`, v:T.market || 0, t:[10,50,100,300,1000] },
    { n:"今日有成",   d:v => `累計領取 ${v} 項每日任務獎勵`, v:T.dclaim || 0, t:[5,20,50,100,300] },
    { n:"心頭好",     d:v => `收藏 ${v} 張卡`, v:S.cards.filter(c => c.f).length, t:[5,20,50,100,300] },
    { n:"歐氣",       d:v => `連續 ${v} 包都開出 R 以上`, v:S.best, t:[5,8,12,16,24] },
    { n:"SR 收藏家",  d:v => `擁有 ${v} 張 SR 以上的卡`, v:nUp("SR"), t:[10,40,120,300,800] },
    { n:"極稀有",     d:v => `擁有 ${v} 張 SSR 以上的卡`, v:nUp("SSR"), t:[3,10,30,80,200] },
    { n:"史詩",       d:v => `擁有 ${v} 張 E 以上的卡`, v:nUp("E"), t:[1,3,8,20,50] },
    { n:"傳說降臨",   d:v => `擁有 ${v} 張 L 以上的卡`, v:nUp("L"), t:[1,2,4,8] },
    { n:"究極",       d:v => `擁有 ${v} 張 UR 以上的卡`, v:nUp("UR"), t:[1,2,3] },
    { n:"神話",       d:v => `擁有 ${v} 張神話（M）卡`, v:nOf("M"), t:[1,2] },
    { n:"極致",       d:v => `擁有 ${v} 張單項屬性達 SSR 的卡`, v:infos.filter(I => I.st.some(x => x >= STAT_AT.SSR)).length, t:[5,20,50,120,300] },
    { n:"六邊形",     d:v => `擁有 ${v} 張六項屬性都不低於 60 的卡`, v:infos.filter(I => I.st.every(x => x >= 60)).length, t:[3,10,30,80,200] },
    { n:"全家福",     d:v => `集齊 ${v} 種稀有度`, v:rset.size, t:[4,6,ORDER.length] },
    { n:"圖鑑",       d:v => `收集 ${v} 個圖鑑格`, v:ownE.size, t:[100,500,1500,3500,ENTRIES.length] },
    { n:"物種",       d:v => `收集 ${v} 個不同物種`, v:ownS.size, t:[20,80,160,260,M.length] },
    { n:"七十二變",   d:v => `${v} 隻怪物集齊全部形態`, v:fullSp, t:[1,3,10,30,100] },
    { n:"組合大師",   d:v => `完成 ${v} 個怪物組合`, v:grp, t:[1,5,15,40,GROUPS.length] },
    { n:"星空觀測者", d:v => `收集 ${v} 種星空形態`, v:forms("cosmic"), t:[1,5,20,60,150] },
    { n:"博學",       d:v => `收集 ${v} 種 SR 以上的天賦`, v:tset.size, t:[5,15,25,TRAIT_SRPLUS_N] },
    { n:"小動物之友", d:v => `收集 ${v} 種小動物`, v:cnt(m => m.k === "critter"), t:[5,15,30,M.filter(m => m.k === "critter").length] },
    { n:"屠龍者",     d:v => `收集 ${v} 種頭目`, v:cnt(m => m.k === "boss"), t:[3,10,20,top] },
    { n:"煉金師",     d:v => `熔煉 ${v} 張卡`, v:S.smelted, t:[30,150,600,1500,4000] },
    { n:"社交達人",   d:v => `擁有 ${v} 位好友`, v:S.friends.length + (Cloud.friends ? Cloud.friends.length : 0), t:[1,3,5,10] },
    { n:"慷慨",       d:v => `送出 ${v} 份禮物`, v:S.sent, t:[1,5,20] },
    { n:"初出茅廬",   d:v => `對戰勝利 ${v} 場`, v:B.w || 0, t:[1,10,50,200,1000] },
    { n:"連勝",       d:v => `對戰最高連勝 ${v} 場`, v:B.best || 0, t:[3,5,10,20] },
    { n:"登塔者",     d:v => `怪物塔登上第 ${v} 層`, v:S.tower || 0, t:[5,15,30,50] },
    /* 隱藏獎盃：達成第一階之前，名稱和條件都顯示「？？？」 */
    { n:"億萬分之一", d:v => `擁有 ${v} 張 UR 或 M 卡`, v:nUp("UR"), t:[1], hid:1, hint:"也許某天會遇見……" },
    { n:"非酋認證",   d:v => `連續 ${v} 張沒有開出 SSR 以上`, v:S.maxPity || 0, t:[80,120,149], hid:1, hint:"運氣，不是每天都有。" },
    { n:"平平無奇",   d:v => `擁有 ${v} 張六項屬性都在 40~60 之間的卡`, v:infos.filter(I => I.st.every(x => x >= 40 && x <= 60)).length, t:[1], hid:1, hint:"想要恰到好處地普通，其實很難。" },
    { n:"差一點是主角", d:v => `擁有 ${v} 張 SSR 單項屬性卻只有 N 稀有度的卡`, v:S.cards.filter(c => ce(c).r === "N" && info(c).st.some(x => x >= STAT_AT.SSR)).length, t:[1], hid:1, hint:"距離傳奇，只有一步之遙。" },
    { n:"三連歐",     d:v => `同一包開出 ${v} 張 SR 以上`, v:S.tot && S.tot.triple ? 3 : 0, t:[3], hid:1, hint:"一包三張，張張精彩。" }
  ];
  trophiesHooks.forEach(fn => { try{ fn(out); }catch(e){} });
  return out;
}
const trophiesHooks = [];
export function onTrophies(fn){ trophiesHooks.push(fn); }
export const TCOL = ["#d8cfbf","#b9875a","#a8b4c4","#e0a630","#7fd3e8","#ff6b9d"];
export function renderTro(){
  const L = trophies(); let got = 0, tot = 0;
  $("t-list").innerHTML = L.map(t => {
    const lv = t.t.filter(x => t.v >= x).length; got += lv; tot += t.t.length;
    const next = t.t[Math.min(lv, t.t.length - 1)], v = Math.min(t.v, next);
    if(t.hid && lv === 0) return `<div class="panel tro"><svg viewBox="0 0 24 24" fill="#c9c0cf"><path d="M7 3h10v6a5 5 0 0 1-10 0zM5 5H3v2a4 4 0 0 0 4 4V9a2 2 0 0 1-2-2zM19 5h2v2a4 4 0 0 1-4 4V9a2 2 0 0 0 2-2zM11 14h2v4h3v3H8v-3h3z"/></svg>
      <div class="grow"><div class="nm">？？？<span class="dots">${t.t.map(() => `<i></i>`).join("")}</span></div><div class="ds">${esc(t.hint || "？？？")}</div></div><div class="val">？/？</div></div>`;
    return `<div class="panel tro"><svg viewBox="0 0 24 24" fill="${TCOL[lv]}"><path d="M7 3h10v6a5 5 0 0 1-10 0zM5 5H3v2a4 4 0 0 0 4 4V9a2 2 0 0 1-2-2zM19 5h2v2a4 4 0 0 1-4 4V9a2 2 0 0 0 2-2zM11 14h2v4h3v3H8v-3h3z"/></svg>
      <div class="grow"><div class="nm">${t.n}<span class="dots">${t.t.map((_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("")}</span></div>
      <div class="ds">${t.d(next)}${lv >= t.t.length ? " ✓" : ""}</div><div class="bar"><i style="width:${v / next * 100}%"></i></div></div><div class="val">${v}/${next}</div></div>`;
  }).join("");
  $("t-ct").innerHTML = `${got} <small>/ ${tot}</small>`;
}
