import { THEMES } from "../core/gacha.js";
import { S, save } from "../core/state.js";
import { dAdd } from "./daily.js";
import { SFX, vib } from "../core/audio.js";
import { $, fmt, hms, rng, toast } from "../core/util.js";
import { PACKS } from "../data/registry.js";
import { refresh } from "../main.js";
import { packEl, packRangeText, showPackInfo } from "./components.js";
import { fateSheet } from "./fate.js";

/* =========================================================
   市場：等級禮包、免費基礎包、每 5 分鐘刷新的貨架、碎片兌換
   ========================================================= */
export const MK_INT = 60 * 1000, MK_CAP = 30, SHELF_INT = 5 * 60 * 1000;   // 貨架每 5 分鐘重新上架
export const EXCH = [["lucky",800],["variant",1200],["gamble",1500],["super",2000],["gold",6000],["legend",25000]];   // v34 漲價：熔煉 1 個基礎包約得 12~18 碎片
export const EXCH_QTY = [1, 10, 50, 100];
export const SHELF_POOL = () => ["basic","basic","basic", ...THEMES, ...THEMES, "critter","critter","slime","mini","africa"];
export const SHELF_RARE = ["lucky","variant","super"];   // 每次貨架有 15% 機率出現 1 格稀有包（黃金包、傳說包不會上架）

/* 等級禮包：Lv30 起，每升 10 級可以領 1 個黃金包（可以囤著，按住按鈕領取） */
export const LVG_START = 30, LVG_STEP = 10, LVG_PACK = "gold", HOLD_MS = 650;
export function lvGiftTotal(){ return S.lv >= LVG_START ? Math.floor((S.lv - LVG_START) / LVG_STEP) + 1 : 0; }
export function lvGiftAvail(){ return Math.max(0, lvGiftTotal() - (S.lvGift || 0)); }
/* 長按按鈕：按住 ms 毫秒才觸發 onHold，中途放開就取消；按鈕上的進度條會跟著填滿。
   觸發後 b._held 會記下時間，讓同一次按壓之後的 click 可以略過（避免「長按領全部」又多領一次）。 */
export function holdButton(b, onHold, ms = HOLD_MS){
  let timer = null, t0 = 0, raf = 0;
  const stop = () => { clearTimeout(timer); cancelAnimationFrame(raf); b.style.setProperty("--p", "0%"); b.classList.remove("holding"); };
  const tick = () => { const p = Math.min(1, (Date.now() - t0) / ms); b.style.setProperty("--p", p * 100 + "%"); if(p < 1) raf = requestAnimationFrame(tick); };
  b.addEventListener("pointerdown", ev => { if(b.disabled || ev.button > 0) return; ev.preventDefault(); b.classList.add("holding"); t0 = Date.now(); tick(); timer = setTimeout(() => { stop(); b._held = Date.now(); onHold(); }, ms); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(n => b.addEventListener(n, stop));
  b.addEventListener("contextmenu", ev => ev.preventDefault());
}
export const justHeld = b => b._held && Date.now() - b._held < 900;

/* 領取等級禮包：預設一次領光所有待領的（長按按鈕） */
export function claimLvGift(){
  const n = lvGiftAvail(); if(n <= 0) return;
  S.lvGift = (S.lvGift || 0) + n; S.packs[LVG_PACK] = (S.packs[LVG_PACK] || 0) + n; dAdd("market", n);
  save(); SFX.coin(); vib(n > 1 ? [30, 40, 60] : 40); toast(`獲得 ${PACKS[LVG_PACK].n} ×${n}`); refresh();
}
export function renderLvGift(){
  const box = $("m-lvgift"); if(!box) return;
  if(!box.dataset.built){
    box.dataset.built = 1;
    box.innerHTML = `<div id="lg-p"></div><div class="grow"><h3>${PACKS[LVG_PACK].n}<small id="lg-n"></small></h3><p id="lg-t"></p><button class="pbtn gold hold" type="button" id="lg-b"><i></i><span>長按領取</span></button></div>`;
    $("lg-p").appendChild(packEl(LVG_PACK, 84));
    const b = $("lg-b"); holdButton(b, claimLvGift);
    b.addEventListener("keydown", ev => { if((ev.key === "Enter" || ev.key === " ") && !b.disabled){ ev.preventDefault(); claimLvGift(); } });
  }
  const av = lvGiftAvail(), next = S.lv < LVG_START ? LVG_START : LVG_START + lvGiftTotal() * LVG_STEP;
  $("lg-n").textContent = av ? "待領 " + av : "";
  $("lg-t").textContent = av ? `Lv${LVG_START} 起，每升 ${LVG_STEP} 級可免費領 1 個` : `再升到 Lv${next} 可免費領取（現在 Lv${S.lv}）`;
  const b = $("lg-b"); b.disabled = !av; b.querySelector("span").textContent = av > 1 ? `長按領取全部（${av}）` : av ? "長按領取" : "尚未解鎖";
}
export const DARK_SHELF = ["gold","super","boss","legend","space","variant","night","gamble","ancient"];

export function mkTick(){ const now = Date.now(), m = S.mk; if(m.stock >= MK_CAP){ m.t = now; return; } const n = Math.floor((now - m.t) / MK_INT); if(n > 0){ m.stock = Math.min(MK_CAP, m.stock + n); m.t = m.stock >= MK_CAP ? now : m.t + n * MK_INT; } }
export function shelf(){
  const slot = Math.floor(Date.now() / SHELF_INT);
  if(S.shelf) S.shelf.items = S.shelf.items.filter(x => PACKS[x.k]);
  if(!S.shelf || S.shelf.slot !== slot){
    const r = rng(slot ^ +S.uid), pool = SHELF_POOL(), items = [];
    while(items.length < 6){ const k = pool[Math.floor(r() * pool.length)]; if(!items.includes(k) || r() < .15) items.push(k); }
    if(r() < .15) items[Math.floor(r() * 6)] = SHELF_RARE[Math.floor(r() * SHELF_RARE.length)];
    S.shelf = { slot, items:items.map(k => ({ k, got:0 })) };
  }
  return S.shelf;
}

export function renderMkt(){
  mkTick(); renderLvGift(); const fr = $("m-free");
  if(!fr.dataset.built){
    fr.innerHTML = `<div id="mf-p"></div><div class="grow"><h3>基礎包<small id="mf-s"></small></h3><p>每 1 分鐘補充 1 包 · <span id="mf-t"></span></p><button class="pbtn dark hold" type="button" id="mf-b"><i></i><span>免費領取</span></button></div>`;
    $("mf-p").appendChild(packEl("basic", 84));
    const fb = $("mf-b"); holdButton(fb, claimAllFree);                                   // 長按：領取全部
    fb.addEventListener("click", () => { if(justHeld(fb)) return; claimFree(); });         // 輕點：領 1 包
    fb.addEventListener("keydown", ev => { if(ev.key === "Enter" && ev.shiftKey){ ev.preventDefault(); claimAllFree(); } });
    fr.dataset.built = 1;
  }
  $("mf-s").textContent = "×" + S.mk.stock; $("mf-b").disabled = S.mk.stock <= 0; $("mf-b").querySelector("span").innerHTML = S.mk.stock > 1 ? `免費領取<em>長按領取全部（${S.mk.stock}）</em>` : S.mk.stock > 0 ? "免費領取" : "已領取";
  $("mf-t").innerHTML = S.mk.stock >= MK_CAP ? "已滿" : `下一包 <b>${hms(MK_INT - (Date.now() - S.mk.t))}</b>`;
  const sf = shelf(); $("m-reset").textContent = hms((sf.slot + 1) * SHELF_INT - Date.now());
  const box = $("m-shelf"), sig = sf.slot + ":" + sf.items.map(x => x.got).join("");
  if(box.dataset.sig !== sig){
    box.dataset.sig = sig; box.innerHTML = "";
    sf.items.forEach(it => {
      const P = PACKS[it.k], d = document.createElement("div");
      d.className = "sh" + (DARK_SHELF.includes(it.k) ? " dk" : "") + (it.got ? " done" : ""); d.style.cssText = `--c1:${P.c[0]};--c2:${P.c[1]}`;
      const pk = packEl(it.k, 70); pk.style.cursor = "pointer"; pk.title = "點擊查看機率"; pk.addEventListener("click", () => showPackInfo(it.k));
      d.appendChild(pk);
      d.insertAdjacentHTML("beforeend", `<b>${P.n}</b><small class="muted" style="font-size:10px;line-height:1.25">${packRangeText(it.k).replace(" · ", "<br>")}</small><button class="pbtn ${it.got ? "" : "gold"}" type="button" ${it.got ? "disabled" : ""}>${it.got ? "已領取" : "領取"}</button>`);
      d.querySelector("button").addEventListener("click", () => { if(it.got) return; it.got = 1; S.packs[it.k] = (S.packs[it.k] || 0) + 1; dAdd("market", 1); save(); SFX.coin(); toast(`獲得 ${P.n} ×1`); refresh(); });
      box.appendChild(d);
    });
  }
  const fate = $("m-fate");
  if(!fate.dataset.built){
    fate.dataset.built = 1;
    ["rebirth","past"].forEach(k => {
      const d = document.createElement("div"); d.className = "panel exch"; d.appendChild(packEl(k, 44, "∞"));
      d.insertAdjacentHTML("beforeend", `<div class="grow"><b>${PACKS[k].n}</b><p>${PACKS[k].d}</p></div><button class="pbtn dark" type="button">輸入名字</button>`);
      d.querySelector("button").addEventListener("click", () => fateSheet(k)); fate.appendChild(d);
    });
  }
  $("m-dust").textContent = S.dust;
  const ex = $("m-exch");
  if(ex.dataset.d !== String(S.dust)){
    ex.dataset.d = S.dust; ex.innerHTML = "";
    EXCH.forEach(([k, cost]) => {
      const d = document.createElement("div"); d.className = "panel exch exq";
      const pk = packEl(k, 44); pk.style.cursor = "pointer"; pk.title = "點擊查看機率"; pk.addEventListener("click", () => showPackInfo(k));
      d.appendChild(pk);
      d.insertAdjacentHTML("beforeend", `<div class="grow"><b>${PACKS[k].n}</b><p>${PACKS[k].d}<br><small style="color:var(--sub)">${packRangeText(k)}</small></p><small class="exq-p">每個 ${fmt(cost)} 碎片</small>
        <div class="exq-b">${EXCH_QTY.map(n => `<button class="${n === 1 ? "pbtn gold" : "obtn"}" type="button" data-n="${n}" ${S.dust < cost * n ? "disabled" : ""}>×${n}<small>${fmt(cost * n)}</small></button>`).join("")}</div></div>`);
      d.querySelectorAll("button[data-n]").forEach(bt => bt.addEventListener("click", () => {
        const n = +bt.dataset.n, total = cost * n; if(S.dust < total) return;
        if(n >= 10 && !confirm(`用 ${fmt(total)} 碎片兌換 ${PACKS[k].n} ×${n}？`)) return;
        if(S.dust < total) return;
        S.dust -= total; S.packs[k] = (S.packs[k] || 0) + n; save(); SFX.coin(); toast(`兌換 ${PACKS[k].n} ×${n}`); refresh();
      }));
      ex.appendChild(d);
    });
  }
}
export function claimAllFree(){
  mkTick(); const n = S.mk.stock; if(n <= 0) return;
  if(n >= MK_CAP) S.mk.t = Date.now(); S.mk.stock = 0; S.packs.basic = (S.packs.basic || 0) + n; dAdd("market", n);
  save(); SFX.coin(); vib(n > 1 ? [30, 40, 60] : 40); toast(`領取基礎包 ×${n}`); refresh();
}
export function claimFree(){ mkTick(); if(S.mk.stock <= 0) return; if(S.mk.stock >= MK_CAP) S.mk.t = Date.now(); S.mk.stock--; S.packs.basic = (S.packs.basic || 0) + 1; dAdd("market", 1); save(); SFX.coin(); toast("領取基礎包 ×1"); refresh(); }
