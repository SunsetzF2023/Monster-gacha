import { ownedKeys, totalPacks } from "./home.js";
import { $, fmt, sleep, toast } from "../core/util.js";
import { go, refresh } from "../main.js";
import { SFX } from "../core/audio.js";
import { ORDER, ce, ownedEntries, rBlank, rIdx } from "../core/catalog.js";
import { S, SAVE_SOFT, saveSize, saveWarn } from "../core/state.js";
import { OPEN_MAX, openPacks, pendingLv, rwText } from "../core/gacha.js";
import { info } from "../core/stats.js";
import { cardEl, packEl } from "./components.js";
import { legend } from "./opening.js";
import { autoSmeltNow, showFurnace, smeltable } from "./dex.js";
import { playLevelUps } from "./lvup.js";

/* =========================================================
   一鍵開包：把所有卡包（包括升級送的）一次開完，直接看總結
   ========================================================= */
export const BULK_SHOW = 60;   // 總結頁最多顯示幾張重點卡
export let bulkBusy = false; export const BK_LV = [];

export async function bulkOpen(){
  if(bulkBusy) return;
  if(!totalPacks()){ toast("沒有卡包了，去市場領取吧"); go("mkt"); return; }
  bulkBusy = true; SFX.init();
  try{
    /* 1. 把現在手上的卡包全部開完 */
    const before = ownedEntries(), lv0 = S.lv, used = {}, all = [];
    const bk0 = $("bulk"); bk0.classList.add("on"); $("bk-res").style.display = "none"; $("bk-anim").style.display = "";
    let budget = Math.min(OPEN_MAX, totalPacks()), done = 0; const total0 = budget;
    $("bk-count").textContent = `正在開啟 0 / ${total0} 包……`; $("bk-stack").innerHTML = "";
    for(const k of ownedKeys()){
      let left = Math.min(S.packs[k], budget);
      while(left > 0){
        const n = Math.min(40, left), res = openPacks(k, n);
        res.forEach(p => p.cards.forEach(x => all.push(x.c)));
        used[k] = (used[k] || 0) + res.length; left -= n; budget -= res.length; done += res.length;
        if(!res.length) break;
        $("bk-count").textContent = `正在開啟 ${done} / ${total0} 包……`;
        await new Promise(r => setTimeout(r, 0));
      }
      if(budget <= 0) break;
    }
    if(!all.length){ $("bulk").classList.remove("on"); toast("沒有可開啟的卡包"); return; }
    BK_LV.length = 0; const bkList = pendingLv.splice(0); BK_LV.push(...bkList);
    const lvRw = {}; bkList.forEach(x => { for(const k in x.rw) lvRw[k] = (lvRw[k] || 0) + x.rw[k]; });
    const packN = Object.values(used).reduce((a, b) => a + b, 0), leftover = totalPacks();

    /* 2. 統計 + 自動熔煉多餘重複卡 */
    const byR = rBlank(), newKeys = new Set(), forms = {};
    all.forEach(c => { const e = ce(c); byR[e.r]++; if(!before.has(e.key)) newKeys.add(e.key); if(e.v.id !== "base") forms[e.v.label] = (forms[e.v.label] || 0) + 1; });
    const best = all.reduce((a, c) => !a || rIdx(ce(c).r) > rIdx(ce(a).r) || (ce(c).r === ce(a).r && info(c).pw > info(a).pw) ? c : a, null);
    const seen = new Set();
    const highlight = all.filter(c => { const e = ce(c); if(rIdx(e.r) >= 3) return true; if(newKeys.has(e.key) && !seen.has(e.key)){ seen.add(e.key); return true; } return false; })
      .sort((a, b) => rIdx(ce(b).r) - rIdx(ce(a).r) || info(b).pw - info(a).pw);
    const autoMelt = autoSmeltNow();

    /* 3. 快速演出 */
    const bk = $("bulk");
    const stack = $("bk-stack"); stack.innerHTML = "";
    Object.keys(used).slice(0, 6).forEach((k, i) => { const p = packEl(k, 110, "×" + used[k]); p.style.setProperty("--i", i); p.classList.add("bk-p"); stack.appendChild(p); });
    $("bk-count").textContent = `開完了！整理結果中……`;
    if(best) SFX.charge(rIdx(ce(best).r));
    for(let i = 0; i < Math.min(6, Object.keys(used).length); i++){ await sleep(110); SFX.tear(); }
    await sleep(350);
    bk.classList.remove("on");

    /* 4. 開出 SSR 以上，先播最好那張的降臨演出 */
    if(best && rIdx(ce(best).r) >= 3){ SFX.reveal(ce(best).r); await legend(best); } else if(best) SFX.reveal(ce(best).r);

    /* 5. 總結：先展示前 3 張最高戰力/稀有度焦點卡，再列出全部重點卡 */
    bk.classList.add("on"); $("bk-anim").style.display = "none"; $("bk-res").style.display = "";
    $("bk-title").textContent = `開了 ${packN} 包 · ${all.length} 張卡`;
    if(leftover > 0){ const oldCap = $("bk-cap"); if(oldCap) oldCap.remove(); $("bk-title").insertAdjacentHTML("afterend", `<p class="bk-cap" id="bk-cap">一次最多開 ${OPEN_MAX} 包，背包還有 <b>${leftover}</b> 包，再按一次繼續開</p>`); } else { const o = $("bk-cap"); if(o) o.remove(); }
    $("bk-r").innerHTML = ORDER.map(r => `<div><span class="rbadge ${r}">${r}</span><b>${byR[r]}</b></div>`).join("");
    const fl = Object.keys(forms);
    $("bk-meta").innerHTML = [
      `<div><small>圖鑑新增</small><b>${newKeys.size}</b></div>`,
      `<div><small>等級</small><b>${lv0 === S.lv ? "Lv " + S.lv : `Lv ${lv0} → ${S.lv}`}</b></div>`,
      `<div><small>特殊形態</small><b>${fl.reduce((a, k) => a + forms[k], 0)}</b></div>`
    ].join("");
    const lvParts = [];
    if(Object.keys(lvRw).length) lvParts.push(`升級獎勵（已放進卡包托盤）：${rwText(lvRw)}`);
    if(autoMelt.n) lvParts.push(`🔥 自動熔煉 ${fmt(autoMelt.n)} 張重複卡，獲得 +${fmt(autoMelt.dust)} 碎片`);
    $("bk-lv").innerHTML = lvParts.join("<br>");
    const g = $("bk-grid"); g.innerHTML = "";
    const topSpot = highlight.length > 1 ? highlight.slice(0, 3) : [];
    const oldSpot = document.getElementById("bk-spot"); if(oldSpot) oldSpot.remove();
    if(topSpot.length){
      const spot = document.createElement("div"); spot.id = "bk-spot";
      spot.style.cssText = "display:grid;grid-template-columns:repeat(" + topSpot.length + ",minmax(0,1fr));gap:10px;margin:10px 0 14px";
      topSpot.forEach(c => { const el = cardEl(c, { mini:1 }); if(newKeys.has(ce(c).key)) el.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>'); spot.appendChild(el); });
      g.parentNode.insertBefore(spot, g);
    }
    $("bk-hl").textContent = highlight.length ? `重點卡片（SSR 以上與新收錄）· ${highlight.length} 張` : "這次沒有新收錄或 SSR 以上的卡";
    const restStart = topSpot.length;
    highlight.slice(restStart, BULK_SHOW).forEach(c => { const el = cardEl(c, { mini:1 }); if(newKeys.has(ce(c).key)) el.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>'); g.appendChild(el); });
    if(highlight.length > BULK_SHOW) g.insertAdjacentHTML("beforeend", `<div class="empty" style="padding:10px 0">還有 ${highlight.length - BULK_SHOW} 張，到圖鑑查看</div>`);
    const sm = smeltable().length; $("bk-smelt").textContent = sm ? `熔爐（剩 ${sm} 張可熔）` : (autoMelt.n ? "已自動熔煉 · 熔爐設定" : "熔爐設定"); $("bk-smelt").disabled = false;
    $("bk-res").scrollTop = 0;
    if(saveSize() > SAVE_SOFT) setTimeout(() => saveWarn(saveSize(), null), 400);
  } finally {
    bulkBusy = false; refresh();
  }
}

export function closeBulk(){ $("bulk").classList.remove("on"); refresh(); if(typeof BK_LV !== "undefined" && BK_LV.length){ pendingLv.push(...BK_LV.splice(0)); setTimeout(playLevelUps, 200); } }

$("bulk-btn").addEventListener("click", bulkOpen);
$("bk-done").addEventListener("click", closeBulk);
$("bk-dex").addEventListener("click", () => { closeBulk(); go("dex"); });
$("bk-smelt").addEventListener("click", () => { closeBulk(); showFurnace(); });
