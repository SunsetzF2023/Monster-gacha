import { $, toast } from "../core/util.js";
import { PACKS } from "../data/registry.js";
import { baseRates, pendingLv } from "../core/gacha.js";
import { refresh } from "../main.js";
import { showLevelUps } from "./opening.js";
import { SFX, vib } from "../core/audio.js";
import { packEl } from "./components.js";
import { S } from "../core/state.js";

/* =========================================================
   升級動畫：寶箱打開，卡包一個接一個彈出，劃過弧線落進主頁的卡包托盤
   ・卡包早就在存檔裡了（升級當下就加進去了），這裡只是「演出」，不會多給也不會少給
   ・一次升很多級時，同種類的卡包合併成一個（標 ×N），最多彈 8 種，不會滿版
   ・在主頁以外的畫面升級（例如一鍵開包），會先留著，回到主頁再播
   ・「減少動態效果」或沒有可落點時，直接用原本的彈窗顯示結果
   ========================================================= */
export const LU_MAX_FLY = 8;                    // 最多同時飛出幾種卡包
export const LU_HIGH = new Set(["gold", "legend", "super", "boss", "lucky", "variant"]);   // 高級卡包：金色光尾與特別的音效
export let LU_BUSY = false, LU_QUEUE = [];

export const luReduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export const luOnHome = () => { const h = $("pg-home"); return !!h && h.classList.contains("on") && !$("open").classList.contains("on") && !$("bulk").classList.contains("on"); };

/* 把一批升級合併成「卡包種類 → 數量」，並整理成要彈出的列表（高級的排後面，最後登場） */
export function luPlan(list){
  const tot = {}; list.forEach(x => { for(const k in x.rw) tot[k] = (tot[k] || 0) + x.rw[k]; });
  const keys = Object.keys(tot).filter(k => PACKS[k]).sort((a, b) => (LU_HIGH.has(a) ? 1 : 0) - (LU_HIGH.has(b) ? 1 : 0) || tot[b] - tot[a]);
  return { tot, keys, total:keys.reduce((a, k) => a + tot[k], 0) };
}

/* 入口：開包結束 / 一鍵開包結束後呼叫 */
export function playLevelUps(){
  if(!pendingLv.length) return;
  if(!luOnHome()){                                 // 不在主頁：先用提示告知，回到主頁時再播動畫（見 main.js 的 go()）
    if(!playLevelUps.told){ const p = luPlan(pendingLv), L = pendingLv[pendingLv.length - 1]; toast(`升到 Lv ${L.lv}！獲得 ${p.total} 個卡包，回主頁看看`); playLevelUps.told = true; }
    return;
  }
  playLevelUps.told = false;
  if(LU_BUSY){ return; }
  const list = pendingLv.splice(0); LU_BUSY = true;
  const plan = luPlan(list), last = list[list.length - 1];
  const chest = $("chest"), tray = $("tray");
  if(luReduced() || !chest || !tray || !plan.keys.length){ LU_BUSY = false; luFallback(list); return; }
  luRun(list, plan, last, chest, tray).catch(() => luFallback(list)).finally(() => { LU_BUSY = false; refresh(); if(pendingLv.length) setTimeout(playLevelUps, 300); });
}

/* 沒辦法演出時：用原本的彈窗 */
export function luFallback(list){ pendingLv.unshift(...list); showLevelUps(); }

export async function luRun(list, plan, last, chest, tray){
  SFX.init();
  const layer = document.createElement("div"); layer.className = "lu-layer"; document.body.appendChild(layer);
  let skipped = false; layer.addEventListener("click", () => { skipped = true; });
  const wait = ms => new Promise(r => setTimeout(r, skipped ? 0 : ms));
  const cb = chest.getBoundingClientRect(), cx = cb.left + cb.width / 2, cy = cb.top + cb.height / 2;

  /* 1. 寶箱砰地打開：光柱 + 光環 + 等級文字 */
  chest.classList.add("lu-open");
  layer.insertAdjacentHTML("beforeend", `<div class="lu-beam" style="left:${cx}px;top:${cy}px"></div><div class="lu-ring" style="left:${cx}px;top:${cy}px"></div><div class="lu-ring r2" style="left:${cx}px;top:${cy}px"></div>`);
  const levels = list.length > 1 ? `Lv ${last.lv - list.length} → <b>${last.lv}</b>` : `Lv ${last.lv - 1} → <b>${last.lv}</b>`;
  const r0 = baseRates(last.lv - list.length), r1 = baseRates(last.lv);
  layer.insertAdjacentHTML("beforeend", `<div class="lu-title" style="left:50%;top:${Math.max(64, cy - 22)}px"><span>LEVEL UP</span><em>${levels}</em><small>SSR 以上 ${(r0.SSR + r0.E + r0.L + r0.UR + r0.M).toFixed(2)}% → <b>${(r1.SSR + r1.E + r1.L + r1.UR + r1.M).toFixed(2)}%</b></small></div>`);
  SFX.level(); vib([30, 40, 60]); await wait(520);

  /* 2. 卡包一個接一個彈出，劃弧線，落到托盤 */
  tray.style.display = ""; const have = new Set(Array.from(tray.querySelectorAll(".ti")).map(el => el.dataset.k));
  const slots = {};
  plan.keys.slice(0, LU_MAX_FLY).forEach(k => {
    let t = tray.querySelector(`.ti[data-k="${k}"]`);
    if(!t){ t = document.createElement("button"); t.type = "button"; t.className = "ti lu-new"; t.dataset.k = k; t.appendChild(packEl(k, 56)); t.insertAdjacentHTML("beforeend", `<span class="x">×0</span><small>${PACKS[k].n}</small>`); tray.appendChild(t); }
    slots[k] = t;
  });
  const shown = plan.keys.slice(0, LU_MAX_FLY), rest = plan.keys.slice(LU_MAX_FLY);
  let i = 0;
  for(const k of shown){
    const high = LU_HIGH.has(k), t = slots[k];
    luReveal(tray, t);                                                   // 格子在看不到的地方時，托盤先捲過去
    const tb = t.getBoundingClientRect(), trb = tray.getBoundingClientRect();
    const tx = Math.min(Math.max(tb.left + tb.width / 2, trb.left + 30), trb.right - 30), ty = tb.top + tb.height / 2;   // 落點限制在托盤可視範圍內
    const fly = document.createElement("div"); fly.className = "lu-pack" + (high ? " high" : ""); fly.style.cssText = `left:${cx}px;top:${cy}px`;
    fly.appendChild(packEl(k, 64, plan.tot[k] > 1 ? "×" + plan.tot[k] : null)); layer.appendChild(fly);
    const dx = tx - cx, dy = ty - cy, up = 80 + Math.random() * 60;
    const inward = cx > innerWidth / 2 ? -1 : 1;                                  // 寶箱靠哪一邊，就往另一邊彈（不會飛出畫面）
    const side = inward * (30 + Math.random() * 90);
    const anim = fly.animate([
      { transform:"translate(-50%,-50%) scale(.2) rotate(-20deg)", opacity:0, offset:0 },
      { transform:`translate(calc(-50% + ${side}px), calc(-50% - ${up}px)) scale(1.15) rotate(${side / 8}deg)`, opacity:1, offset:.32 },
      { transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.62) rotate(0deg)`, opacity:1, offset:1 }
    ], { duration:skipped ? 1 : 780, easing:"cubic-bezier(.3,.7,.35,1)", fill:"forwards" });
    high ? SFX.coin() : SFX.tap();
    if(high) fly.insertAdjacentHTML("beforeend", `<i class="lu-trail"></i>`);
    anim.finished.then(() => {
      fly.remove(); luLand(t, k, plan.tot[k], high);
    }).catch(() => {});
    i++; await wait(Math.max(70, 190 - i * 8));
  }
  await wait(640);
  // 超過上限的種類：直接補上數字，不彈
  rest.forEach(k => { const t = tray.querySelector(`.ti[data-k="${k}"]`); if(t) luLand(t, k, plan.tot[k], false, true); });
  chest.classList.remove("lu-open");

  /* 3. 收尾：總數提示，幾秒後自動消失 */
  layer.insertAdjacentHTML("beforeend", `<div class="lu-total">獲得 <b>${plan.total}</b> 個卡包</div>`);
  await wait(1700);
  layer.classList.add("out"); await new Promise(r => setTimeout(r, 360)); layer.remove();
  tray.querySelectorAll(".lu-new").forEach(e => e.classList.remove("lu-new"));
}

/* 讓托盤裡的某一格捲進可視範圍（托盤可以橫向捲動，新種類的卡包會排在最右邊） */
export function luReveal(tray, t){
  const tr = tray.getBoundingClientRect(), b = t.getBoundingClientRect();
  if(b.left < tr.left + 4 || b.right > tr.right - 4) tray.scrollTo({ left:tray.scrollLeft + (b.left + b.width / 2) - (tr.left + tr.width / 2), behavior:"smooth" });
}

/* 卡包落進托盤：托盤那一格彈一下、數字跳動、閃光 */
export function luLand(t, k, n, high, quiet){
  const x = t.querySelector(".x"); if(!x) return;
  x.textContent = "×" + (S.packs[k] || 0); x.classList.remove("pop"); void x.offsetWidth; x.classList.add("pop");
  t.classList.remove("lu-hit"); void t.offsetWidth; t.classList.add("lu-hit"); if(high) t.classList.add("hi");
  setTimeout(() => t.classList.remove("lu-hit", "hi"), 700);
  if(!quiet){ const b = t.getBoundingClientRect(); const s = document.createElement("i"); s.className = "lu-spark"; s.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px`; document.body.appendChild(s); setTimeout(() => s.remove(), 600); }
}
