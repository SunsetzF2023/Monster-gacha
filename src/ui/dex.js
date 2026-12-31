import { ENTRIES, ORDER, ce, entryName, kindOf, ownedEntries, rIdx } from "../core/catalog.js";
import { I18N } from "../core/i18n.js";
import { info } from "../core/stats.js";
import { $, esc, toast } from "../core/util.js";
import { S, save } from "../core/state.js";
import { GAMES } from "../data/registry.js";
import { cardEl, closeSheet, ghostCard, openSheet, sheetHd, smeltCards } from "./components.js";
import { addPacksTo, rwText } from "../core/gacha.js";
import { showDetail } from "./detail.js";
import { SFX } from "../core/audio.js";
import { go, refresh } from "../main.js";

/* =========================================================
   圖鑑：我的卡片 / 已收藏 / 全圖鑑（含剪影）、搜尋、熔爐、形態一覽
   ========================================================= */
export const DUST = { N:1, R:3, SR:8, SSR:25, E:80, L:250, UR:800, M:3000 };
export const SP_REWARD = { gold:1, lucky:1 };   // 集齊一隻怪物的全部形態
export let dView = "all", dSort = "new", dR = new Set(ORDER), dG = "全部", dQ = "", dLimit = 40;

export function bestOf(list){ return list.reduce((a, c) => info(c).pw > info(a).pw ? c : a); }
export function matchG(m){ return dG === "全部" || (dG === "小動物" ? m.k === "critter" : dG === "頭目" ? m.k === "boss" : m.g === dG); }
/* 搜尋：兩邊都轉成簡體再比，簡體或繁體輸入都搜得到 */
export function matchQ(e){ if(!dQ) return true; const q = I18N.norm(dQ); return I18N.norm(entryName(e)).includes(q) || I18N.norm(e.m.g).includes(q) || I18N.norm(e.v.label).includes(q); }

export function renderDex(){
  const own = ownedEntries();
  $("d-sum").textContent = `已收錄 ${S.cards.length} 張卡 · ${S.cards.filter(c => c.f).length} 張已收藏 · 圖鑑 ${own.size} / ${ENTRIES.length}`;
  $("d-rfil").innerHTML = ORDER.map(r => `<button type="button" class="${r}${dR.has(r) ? " on" : ""}" data-r="${r}">${r}</button>`).join("");
  $("d-rfil").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    const r = b.dataset.r; if(dR.size === ORDER.length) dR = new Set([r]); else if(dR.has(r)){ dR.delete(r); if(!dR.size) dR = new Set(ORDER); } else dR.add(r);
    dLimit = 40; renderDex(); }));
  $("d-gfil").innerHTML = ["全部","小動物","頭目",...Object.keys(GAMES)].map(g => `<button type="button" class="${g === dG ? "on" : ""}" data-g="${g}">${g}</button>`).join("");
  $("d-gfil").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { dG = b.dataset.g; dLimit = 40; renderDex(); }));

  const ok = e => dR.has(e.r) && matchG(e.m) && matchQ(e);
  const grid = $("d-grid"); grid.innerHTML = ""; let items;
  if(dView === "book"){
    const byKey = {}; S.cards.forEach(c => { const k = c.m + "|" + c.v; (byKey[k] = byKey[k] || []).push(c); });
    let list = ENTRIES.filter(ok);
    if(dSort === "rar") list = [...list].sort((a, b) => rIdx(b.r) - rIdx(a.r) || a.idx - b.idx);
    if(dSort === "new" || dSort === "pow") list = [...list].sort((a, b) => (byKey[b.key] ? 1 : 0) - (byKey[a.key] ? 1 : 0) || a.idx - b.idx);
    items = list.map(e => () => { const mine = byKey[e.key];
      return mine ? cardEl(bestOf(mine), { count:mine.length, heart:1 }) : cardEl(ghostCard(e), { sil:1, onClick:() => speciesSheet(e.m) }); });
  } else {
    const list = S.cards.filter(c => ok(ce(c)) && (dView !== "fav" || c.f));
    if(dSort === "pow" || dSort === "rar"){
      const pw = new Map(list.map(c => [c.u, info(c).pw]));
      const cmp = dSort === "rar"
        ? (a, b) => rIdx(ce(b).r) - rIdx(ce(a).r) || pw.get(b.u) - pw.get(a.u)
        : (a, b) => pw.get(b.u) - pw.get(a.u);
      list.sort(cmp);
    } else {
      const cmp = { new:(a, b) => b.u - a.u, no:(a, b) => ce(a).idx - ce(b).idx || b.u - a.u }[dSort];
      list.sort(cmp);
    }
    items = list.map(c => () => cardEl(c, { heart:1 }));
  }
  if(!items.length) grid.innerHTML = `<div class="empty">${dQ ? "找不到符合的怪物" : dView === "fav" ? "還沒有收藏的卡，點卡片上的 ♡" : "這裡還沒有卡，去開包吧"}</div>`;
  items.slice(0, dLimit).forEach(f => grid.appendChild(f()));
  $("d-more").style.display = items.length > dLimit ? "block" : "none";
}

/* 形態一覽：某隻怪物的全部形態 */
export function speciesSheet(m){
  const own = ownedEntries(), got = m.forms.filter(f => own.has(f.key)).length, done = got === m.forms.length, claimed = S.claimedS.includes(m.id);
  openSheet(sheetHd(esc(m.n)) + `<p class="muted">《${esc(m.g)}》· ${kindOf(m)} · 形態 <b>${got} / ${m.forms.length}</b><br>集齊全部形態可領取：${rwText(SP_REWARD)}</p>
    <div class="bar" style="margin:10px 0"><i style="width:${got / m.forms.length * 100}%"></i></div>
    <div class="forms" id="sp-f"></div>
    <div class="acts"><button class="pbtn ${done && !claimed ? "gold" : ""}" type="button" id="sp-c" ${done && !claimed ? "" : "disabled"}>${claimed ? "已領取" : done ? "領取獎勵" : "尚未集齊"}</button></div>`);
  m.forms.forEach(e => {
    const mine = S.cards.filter(c => c.m === m.id && c.v === e.v.id), w = document.createElement("div");
    w.appendChild(mine.length ? cardEl(bestOf(mine), { tiny:1, onClick:() => { closeSheet(); showDetail(bestOf(mine)); } }) : cardEl(ghostCard(e), { sil:1, tiny:1, click:false }));
    w.insertAdjacentHTML("beforeend", `<div class="fl"><span class="rbadge ${e.r}">${e.r}</span> ${e.v.label}</div>`); $("sp-f").appendChild(w);
  });
  $("sp-c").addEventListener("click", () => { if(!done || claimed) return; S.claimedS.push(m.id); addPacksTo(SP_REWARD); save(); SFX.coin(); toast("獲得 " + rwText(SP_REWARD)); refresh(); speciesSheet(m); });
}

/* 熔爐：每個圖鑑格保留戰力最高的一張，已收藏或出戰隊伍卡絕不熔煉 */
export const AUTO_SMELT_CAPS = [["SR", "SR 及以下"], ["E", "E 及以下"], ["M", "全部稀有度"]];
export function smeltable(maxRar){
  const keep = new Map();
  S.cards.forEach(c => { const k = c.m + "|" + c.v, b = keep.get(k); if(!b || info(c).pw > info(b).pw) keep.set(k, c); });
  const locked = new Set([...(S.team || []), ...((S.ev && S.ev.trial && S.ev.trial.team) || [])]);
  const capIdx = maxRar ? rIdx(maxRar) : 99;
  return S.cards.filter(c => !c.f && !locked.has(c.u) && keep.get(c.m + "|" + c.v) !== c && rIdx(ce(c).r) <= capIdx);
}
export function autoSmeltNow(){
  if(!S.autoSmelt) return { n:0, dust:0 };
  const list = smeltable(S.autoSmeltCap || "E");
  if(!list.length) return { n:0, dust:0 };
  const r = smeltCards(list);
  return { n:r.n, dust:r.dust };
}
export function showFurnace(){
  const list = smeltable(), dust = list.reduce((a, c) => a + DUST[ce(c).r], 0), by = {}; list.forEach(c => { const r = ce(c).r; by[r] = (by[r] || 0) + 1; });
  const cap = S.autoSmeltCap || "E";
  openSheet(sheetHd("熔爐") + `
    <div class="panel" style="margin-bottom:10px">
      <div class="setrow" style="padding:2px 0 8px;border-bottom:1px solid var(--line)">
        <div><b>開包自動熔煉重複卡</b><small>抽完自動把多餘重複卡轉成流星碎片，免手動清理</small></div>
        <button type="button" class="sw${S.autoSmelt ? " on" : ""}" id="fz-auto" aria-label="自動熔煉"></button>
      </div>
      <div style="margin-top:8px">
        <small class="muted" style="display:block;margin-bottom:6px">自動熔煉範圍（預設保留 L / UR / M 重複卡方便送好友或交易）</small>
        <div class="seg" id="fz-cap">${AUTO_SMELT_CAPS.map(([k, n]) => `<button type="button" data-v="${k}" class="${cap === k ? "on" : ""}">${n}</button>`).join("")}</div>
      </div>
    </div>
    <p class="muted" style="margin:6px 0 12px">每個圖鑑格一律保留戰力最高的一張，已收藏與出戰隊伍卡絕不會被熔煉。碎片可在市場兌換卡包。</p>
    <div class="panel"><div class="goal">目前可手動熔煉<span>${list.length} 張</span></div><p class="muted" style="margin:6px 0">${ORDER.filter(r => by[r]).map(r => r + " ×" + by[r]).join(" · ") || "沒有重複的卡"}</p>
    <div class="goal" style="margin-top:8px">可獲得碎片<span style="color:var(--gold);font-size:16px">+${dust}</span></div></div>
    <div class="acts"><button class="pbtn gold" type="button" id="fz" ${list.length ? "" : "disabled"}>一鍵熔煉</button></div>`);
  $("fz-auto").addEventListener("click", () => {
    S.autoSmelt = !S.autoSmelt; save(); SFX.tap();
    if(S.autoSmelt){
      const r = autoSmeltNow();
      refresh();
      toast(r.n ? `已開啟自動熔煉，並立刻熔煉 ${r.n} 張（+${r.dust} 碎片）` : "已開啟開包自動熔煉");
    } else {
      refresh();
      toast("已關閉自動熔煉");
    }
    showFurnace();
  });
  $("fz-cap").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    S.autoSmeltCap = b.dataset.v; save(); SFX.tap();
    if(S.autoSmelt){
      const r = autoSmeltNow();
      if(r.n){ refresh(); toast(`範圍已更新，自動熔煉 ${r.n} 張（+${r.dust} 碎片）`); }
    }
    refresh(); showFurnace();
  }));
  $("fz").addEventListener("click", () => { const r = smeltCards(list); closeSheet(); if(!r.n){ toast("沒有可以熔煉的卡"); return; } SFX.melt(); refresh(); toast(`熔煉 ${r.n} 張，+${r.dust} 碎片`); });
}

$("d-more").addEventListener("click", () => { dLimit += 40; renderDex(); });
$("d-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { dView = b.dataset.v; dLimit = 40; $("d-seg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); renderDex(); }));
$("d-sort").addEventListener("change", e => { dSort = e.target.value; renderDex(); });
$("d-sbtn").addEventListener("click", () => { const on = !$("d-search").classList.contains("on"); $("d-search").classList.toggle("on", on); $("d-sbtn").classList.toggle("on", on); if(on) $("d-q").focus(); else { dQ = ""; $("d-q").value = ""; renderDex(); } });
$("d-q").addEventListener("input", e => { dQ = e.target.value.trim(); dLimit = 40; renderDex(); });
$("d-furn").addEventListener("click", showFurnace);
$("d-prog").addEventListener("click", () => go("col"));
