import { EI, ENTRIES, ORDER, RCOL, ce, entryName, place, rIdx } from "../core/catalog.js";
import { entryCanvas, scene } from "../core/pixel.js";
import { info } from "../core/stats.js";
import { $, esc, hnum } from "../core/util.js";
import { showDetail } from "./detail.js";
import { cardsText, rateTable } from "../core/gacha.js";
import { PACKS } from "../data/registry.js";
import { dAdd } from "./daily.js";
import { Cloud } from "../core/cloud.js";
import { SFX } from "../core/audio.js";
import { S, save } from "../core/state.js";
import { refreshLite } from "../main.js";
import { DUST } from "./dex.js";
import { OP, renderOpenBtns } from "./opening.js";

/* =========================================================
   共用介面元件：圖示、小卡、卡包、底部彈窗
   ========================================================= */
export const IC = {
  heart:'<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8.3 3.3 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5 18.7 5 21 8.3 19.5 11.8 17.5 16.4 12 21 12 21z"/></svg>',
  snd:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  sun:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
};

/* M 稀有度專屬特效層：動態熾陽 + 金烏掠影 + 燃燒邊焰 */
export const M_FX_HTML = '<div class="m-fx" aria-hidden="true"><i class="m-sun"></i><i class="m-flames"></i><svg class="m-crow" viewBox="0 0 64 40" fill="none"><path d="M4 26C14 14 24 12 31 18C35 12 45 6 60 8C49 14 44 20 40 24C45 25 50 28 54 32C44 30 37 29 31 27C25 32 16 34 8 36C14 31 17 27 19 24C13 24 8 25 4 26Z" fill="url(#m-cg)"/><circle cx="34" cy="18" r="2.2" fill="#fff7d6"/><defs><linearGradient id="m-cg" x1="4" y1="8" x2="60" y2="36" gradientUnits="userSpaceOnUse"><stop stop-color="#fff3b0"/><stop offset=".45" stop-color="#ff9a2e"/><stop offset="1" stop-color="#e02410"/></linearGradient></defs></svg></div>';

/* 小卡 */
export function cardEl(card, o = {}){
  const e = ce(card), m = e.m, sil = o.sil;
  const d = document.createElement("div"); d.className = "mc " + (sil ? "lock" : e.r) + (o.mini ? " mini" : "") + (o.tiny ? " tiny" : "");
  if(card.u) d.dataset.u = card.u;
  const art = document.createElement("div"); art.className = "art"; art.appendChild(scene(card, sil));
  const fm = e.v.id !== "base" ? `<span class="fm" style="background:${e.v.tag || "rgba(20,15,30,.6)"}">${e.v.label}</span>` : "";
  art.insertAdjacentHTML("beforeend", sil ? `<span class="pill ${e.r}">${e.r}</span>${fm}`
    : `<span class="no">NO. ${card.no}</span><span class="pill ${e.r}">${e.r} ${info(card).pw}</span>${fm}` + (rIdx(e.r) >= 2 ? '<i class="holo"></i>' : "") + (e.r === "M" ? M_FX_HTML : ""));
  d.appendChild(art);
  const inf = document.createElement("div"); inf.className = "info";
  inf.innerHTML = sil ? `<b>？？？</b><small>${esc(m.g)} · ${esc(place(m))}</small>`
    : `<b>${esc(entryName(e))}</b><small>${o.count ? ("×" + o.count + " · ") : ""}${esc(m.g)} · ${esc(place(m))}</small>`
      + (o.heart ? `<button type="button" class="heart${card.f ? " on" : ""}" aria-label="收藏">${IC.heart}</button>` : "");
  d.appendChild(inf);
  const h = inf.querySelector(".heart");
  if(h) h.addEventListener("click", ev => { ev.stopPropagation(); toggleFav(card); h.classList.toggle("on", !!card.f); });
  if(o.onClick) d.addEventListener("click", o.onClick);
  else if(!sil && o.click !== false) d.addEventListener("click", () => showDetail(card, o.ro ? { ro:1, owner:o.owner } : {}));
  cardElHooks.forEach(fn => { try{ fn(d, card, o); }catch(e){} });
  return d;
}
const cardElHooks = [];
export function onCardEl(fn){ cardElHooks.push(fn); }
/* 某個圖鑑條目的剪影卡（還沒收集到） */
export function ghostCard(e){ return { m:e.m.id, v:e.v.id, sd:hnum(e.key), no:"" }; }

/* 卡包 */
export function rsList(def){ const r = rateTable(def, 1); return ORDER.filter(k => r[k] > 0); }
export function packRangeText(key){
  const P = PACKS[key]; if(!P) return "";
  const rs = rsList(P), cnt = P.cards || 3;
  const guar = P.gold ? "含 1 張保底 SSR+" : P.min ? `每張必為 ${P.min}+` : "";
  return `${cnt} 張 · 可開出：${rs.join(" / ")}${guar ? "（" + guar + "）" : ""}`;
}
export function showPackInfo(key){
  const P = PACKS[key]; if(!P) return;
  const r = rateTable(P, S.lv || 1), tot = ORDER.reduce((a, k) => a + (r[k] || 0), 0) || 1;
  const pct = x => { const p = x / tot * 100; return p >= 10 ? p.toFixed(1) + "%" : p >= 1 ? p.toFixed(2) + "%" : p >= .01 ? p.toFixed(3) + "%" : p > 0 ? p.toFixed(4) + "%" : "—"; };
  const rows = ORDER.filter(k => (r[k] || 0) > 0).map(k => `<tr><th><span class="rbadge ${k}">${k}</span></th><td>${pct(r[k])}</td></tr>`).join("");
  const sh = openSheet(sheetHd(P.n) + `<div style="display:flex;align-items:center;gap:14px;margin-bottom:12px"><div id="pk-inf-img"></div><div class="grow">
    <p style="font-size:13.5px;line-height:1.5;margin-bottom:4px">${esc(P.d)}</p>
    <small class="muted">${esc(packRangeText(key))}</small></div></div>
    <table class="rt"><tr><th>稀有度</th><th>目前機率（Lv ${S.lv || 1}）</th></tr>${rows}</table>`);
  const img = sh.querySelector("#pk-inf-img"); if(img) img.appendChild(packEl(key, 72));
}
export function packEl(key, w, qtyTxt){
  const P = PACKS[key], d = document.createElement("div");
  d.className = "pack" + (P.look ? " " + P.look : ""); d.style.cssText = `--w:${w}px;--c1:${P.c[0]};--c2:${P.c[1]}`;
  d.innerHTML = `<div class="cr t"></div><div class="bd"><i class="pat"></i><div class="emb"></div><div class="lab">${P.n}</div><div class="qty">${qtyTxt || cardsText(P).replace(" ", "")}</div><div class="rs">${rsList(P).map(k => `<i class="${k}">${k}</i>`).join("")}</div><i class="sheen"></i><i class="shade"></i></div><div class="cr b"></div>`;
  const e = EI[(P.ic || "dq-slime") + "|" + (P.icv || "base")] || ENTRIES[0];
  d.querySelector(".emb").appendChild(entryCanvas(e));
  return d;
}
export function rewardRow(box, rw, w = 60){
  for(const k in rw){ const d = document.createElement("div"); d.appendChild(packEl(k, w, "×" + rw[k])); d.insertAdjacentHTML("beforeend", `<div style="margin-top:4px">${PACKS[k].n} ×${rw[k]}</div>`); box.appendChild(d); }
}

/* 底部彈窗 */
export function openSheet(html){ const sh = $("sheet"); sh.innerHTML = html; $("mask").classList.add("on"); sh.scrollTop = 0; wireClose(sh); return sh; }
export function closeSheet(){ $("mask").classList.remove("on"); }
export function sheetHd(t, close = true){ return `<div class="hd"><h2>${t}</h2>${close ? '<button class="obtn" type="button" data-x style="margin-left:auto;order:2;padding:6px 14px">關閉</button>' : ""}</div>`; }
export function wireClose(sh){ sh.querySelectorAll("[data-x]").forEach(b => b.addEventListener("click", closeSheet)); }
$("mask").addEventListener("click", e => { if(e.target.id === "mask") closeSheet(); });

export function toggleFav(card){ card.f = card.f ? 0 : 1; if(card.f) dAdd("fav", 1); SFX.tap(); save(); refreshLite(); }

/* =========================================================
   熔煉：唯一的入口。只有「現在還在圖鑑裡、沒有收藏」的卡才會被處理並給碎片，
   所以不管從哪裡、點幾次，同一張卡都只會熔煉一次。
   ========================================================= */
export function smeltCards(list){
  const byU = new Map(S.cards.map(c => [c.u, c])), ids = new Set(), rars = new Map(), cids = []; let dust = 0;
  list.forEach(c => { const x = byU.get(c.u); if(!x || x.f || ids.has(x.u)) return; ids.add(x.u); if(x.cid) cids.push(x.cid); rars.set(x.u, ce(x).r); dust += DUST[ce(x).r]; });
  if(!ids.size) return { n:0, dust:0, ids, rars };
  S.cards = S.cards.filter(c => !ids.has(c.u)); S.dust += dust; S.smelted += ids.size; dAdd("smelt", ids.size); save();
  if(Cloud.loggedIn && cids.length) Cloud.smeltServerCards(cids);
  ids.rars = rars; return { n:ids.size, dust, ids, rars };
}

/* 卡片化成稀有度顏色的光點後消失 */
export const MELT_COLS = ["#ff6b9d","#ffe66b","#7be07b","#5cc8ff","#b07cff","#ffffff"];
export function meltEl(el, rar){
  const b = el.getBoundingClientRect(), col = RCOL[rar] || "#fff", cols = rar === "UR" ? MELT_COLS : rar === "M" ? ["#ff4a3a","#ff9a3a","#ffd060","#fff"] : [col, "#ffffff", col, col];
  const n = Math.min(44, 18 + Math.round(b.width * b.height / 1400));
  for(let i = 0; i < n; i++){
    const p = document.createElement("i"); p.className = "mpt"; const a = Math.random() * Math.PI * 2, d = 30 + Math.random() * 90;
    p.style.cssText = `left:${b.left + Math.random() * b.width}px;top:${b.top + Math.random() * b.height}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d - 50}px;--pc:${cols[i % cols.length]};animation-delay:${Math.random() * .3}s`;
    document.body.appendChild(p); setTimeout(() => p.remove(), 1700);
  }
  el.classList.add("melting");
  return new Promise(res => setTimeout(() => { el.remove(); res(); }, 700));
}
/* 讓翻牌頁、一鍵開包總結頁裡的這些卡消失 */
export async function vanishCards(ids){
  const jobs = [];
  document.querySelectorAll(".slot").forEach(s => { if(s._c && ids.has(s._c.u) && !s._gone){ s._gone = 1; jobs.push(meltEl(s, ids.rars ? ids.rars.get(s._c.u) : ce(s._c).r)); } });
  document.querySelectorAll("#bk-grid .mc[data-u]").forEach(el => { if(ids.has(+el.dataset.u)) jobs.push(meltEl(el, [...el.classList].find(c => ORDER.includes(c)) || "N")); });
  await Promise.all(jobs);
  if(typeof OP !== "undefined" && OP && $("open").classList.contains("on") && !OP.fate) renderOpenBtns();
}
