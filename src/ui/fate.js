import { $, esc, hnum, rng, toast } from "../core/util.js";
import { I18N } from "../core/i18n.js";
import { PACKS } from "../data/registry.js";
import { cardFrom, pickForm, rateTable } from "../core/gacha.js";
import { M, ORDER, ce, entryName, place, rIdx } from "../core/catalog.js";
import { fmtAge, info } from "../core/stats.js";
import { cardEl, closeSheet, openSheet, sheetHd } from "./components.js";
import { SFX } from "../core/audio.js";
import { S, save } from "../core/state.js";
import { showDetail } from "./detail.js";
import { dAdd } from "./daily.js";
import { OP, setOP, setupOpen } from "./opening.js";
import { BASE, shareText } from "./social.js";

/* =========================================================
   命運之輪：轉世包 / 前世包
   輸入任何名字 → 依名字算出一張固定的怪物卡（同一個名字，結果永遠一樣）
   免費、不限次數；結果不會放進圖鑑（否則換名字就能刷滿圖鑑）
   ========================================================= */
export const FATE_MAX = 30;   // 保留幾筆紀錄
export const FATE_TXT = {
  rebirth:{ who:"的來世", verb:"轉世成了", title:"轉世", btn:"開始轉世" },
  past:   { who:"的前世", verb:"的前世是", title:"前世", btn:"揭開前世" }
};
export const SOUL = { N:"平凡但快樂的靈魂", R:"還算不錯的靈魂", SR:"不凡的靈魂", SSR:"天選之魂", E:"史詩級的靈魂", L:"傳說中的靈魂", UR:"億中無一的靈魂", M:"神話般的靈魂" };

/* 依名字算命（固定結果） */
export function fateCard(mode, name){
  const key = mode + "|" + I18N.norm(name.trim()), r = rng(hnum(key)), def = PACKS[mode];
  const rar = (() => { const t = rateTable(def); let x = r() * ORDER.reduce((a, k) => a + t[k], 0); for(const k of ORDER){ if((x -= t[k]) < 0) return k; } return "N"; })();
  let pool = M.filter(m => m.r === rar); if(!pool.length) pool = M;
  const m = pool[Math.floor(r() * pool.length)], e = pickForm(def, m, r);
  return Object.assign(cardFrom(e.m.id, e.v.id, hnum(key + "|sd")), { u:0, f:0, t:0, fate:{ mode, name:name.trim() } });
}
export function fateLine(card){
  const e = ce(card), m = e.m, T = FATE_TXT[card.fate.mode], I = info(card);
  return card.fate.mode === "rebirth"
    ? `「${esc(card.fate.name)}」將轉世到《${esc(m.g)}》的${esc(place(m))}，成為一隻 <b>${esc(entryName(e))}</b>。`
    : `「${esc(card.fate.name)}」的前世，是《${esc(m.g)}》${esc(place(m))}的一隻 <b>${esc(entryName(e))}</b>，活了 ${fmtAge(I.life)}。`;
}
export function fateBanner(card){
  const e = ce(card), T = FATE_TXT[card.fate.mode];
  return `<div class="fatebox ${e.r}"><small>${T.title}鑑定書</small><p>${fateLine(card)}</p><div class="soul"><span class="rbadge ${e.r}">${e.r}</span>${SOUL[e.r]}</div></div>`;
}

/* 輸入名字的彈窗 */
export function fateSheet(mode = "rebirth", preset = ""){
  const T = FATE_TXT[mode];
  openSheet(sheetHd("命運之輪") + `
    <div class="seg" id="ft-seg" style="margin:6px 0 12px">${Object.keys(FATE_TXT).map(k => `<button type="button" data-v="${k}" class="${k === mode ? "on" : ""}">${PACKS[k].n}</button>`).join("")}</div>
    <p class="muted">${PACKS[mode].d}。同一個名字，命運永遠一樣；可以測自己、朋友、偶像，不限次數。<br>結果不會放進圖鑑，但可以分享給朋友。</p>
    <input class="io" id="ft-in" maxlength="20" placeholder="輸入名字" value="${esc(preset)}" autocomplete="off">
    <div class="acts" style="margin-top:0"><button class="pbtn gold" type="button" id="ft-go">${T.btn}</button></div>
    <div class="hd" style="margin-top:18px"><h2 style="font-size:18px">紀錄</h2></div><div class="grid g3" id="ft-list"></div>`);
  $("ft-seg").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { SFX.tap(); fateSheet(b.dataset.v, $("ft-in").value); }));
  const go = () => { const n = $("ft-in").value.trim(); if(!n){ toast("請先輸入名字"); $("ft-in").focus(); return; } closeSheet(); startFate(mode, n); };
  $("ft-go").addEventListener("click", go);
  $("ft-in").addEventListener("keydown", ev => { if(ev.key === "Enter"){ ev.preventDefault(); go(); } });
  const L = $("ft-list"), rec = (S.fate || []);
  if(!rec.length) L.innerHTML = `<div class="empty" style="padding:16px 0">還沒有紀錄</div>`;
  rec.forEach(x => {
    const c = fateCard(x.mode, x.name), w = document.createElement("div");
    w.appendChild(cardEl(c, { tiny:1, onClick:() => { closeSheet(); showDetail(c, fateOpts(c)); } }));
    w.insertAdjacentHTML("beforeend", `<div class="fl" style="font-size:11px;font-weight:800;text-align:center;margin-top:4px;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}${FATE_TXT[x.mode].who}</div>`);
    L.appendChild(w);
  });
}
export function fateOpts(c){ return { ro:1, fate:1, owner:`「${c.fate.name}」${FATE_TXT[c.fate.mode].who}` }; }
export function recordFate(mode, name){
  S.fate = (S.fate || []).filter(x => !(x.mode === mode && x.name === name));
  S.fate.unshift({ mode, name }); S.fate = S.fate.slice(0, FATE_MAX); dAdd("fate", 1); save();
}

/* 開包演出（沿用開包畫面） */
export function startFate(mode, name){
  SFX.init(); recordFate(mode, name);
  const c = fateCard(mode, name), e = ce(c);
  setOP({ key:mode, res:[], all:[{ c, isNew:false }], best:rIdx(e.r), stage:0, fate:c });
  setupOpen(mode, `${PACKS[mode].n} · ${name}`, "∞", OP.best);
  $("o-hint").textContent = mode === "rebirth" ? `點擊撕開，看看「${name}」的來世` : `點擊撕開，看看「${name}」的前世`;
}
export function shareFate(c){
  const e = ce(c), T = FATE_TXT[c.fate.mode];
  shareText("萬怪之一", `「${c.fate.name}」${T.verb}《${e.m.g}》的 ${e.r}「${entryName(e)}」！你呢？`, BASE() + "#t=" + (c.fate.mode === "past" ? "P" : "R") + "." + encodeURIComponent(c.fate.name));
}

$("sd-fate").addEventListener("click", () => fateSheet("rebirth"));
