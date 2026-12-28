/* =========================================================
   一鍵開包：把所有卡包（包括升級送的）一次開完，直接看總結
   ========================================================= */
const BULK_SHOW = 60;   // 總結頁最多顯示幾張重點卡
let bulkBusy = false;

async function bulkOpen(){
  if(bulkBusy) return;
  if(!totalPacks()){ toast("沒有卡包了，去市場領取吧"); go("mkt"); return; }
  bulkBusy = true; SFX.init();

  /* 1. 全部開完；升級送的新卡包也會繼續開（最多 30 輪，避免無限循環） */
  const before = ownedEntries(), lv0 = S.lv, used = {}, all = [];
  for(let round = 0; round < 30 && totalPacks() > 0; round++){
    for(const k of ownedKeys()){
      const n = S.packs[k]; used[k] = (used[k] || 0) + n;
      openPacks(k, n).forEach(p => p.cards.forEach(x => all.push(x.c)));
    }
  }
  const lvRw = {}; pendingLv.splice(0).forEach(x => { for(const k in x.rw) lvRw[k] = (lvRw[k] || 0) + x.rw[k]; });
  const packN = Object.values(used).reduce((a, b) => a + b, 0);

  /* 2. 統計 */
  const byR = { N:0, R:0, SR:0, SSR:0, UR:0 }, newKeys = new Set(), forms = {};
  all.forEach(c => { const e = ce(c); byR[e.r]++; if(!before.has(e.key)) newKeys.add(e.key); if(e.v.id !== "base") forms[e.v.label] = (forms[e.v.label] || 0) + 1; });
  const best = all.reduce((a, c) => !a || rIdx(ce(c).r) > rIdx(ce(a).r) || (ce(c).r === ce(a).r && info(c).pw > info(a).pw) ? c : a, null);
  const seen = new Set();
  const highlight = all.filter(c => { const e = ce(c); if(rIdx(e.r) >= 3) return true; if(newKeys.has(e.key) && !seen.has(e.key)){ seen.add(e.key); return true; } return false; })
    .sort((a, b) => rIdx(ce(b).r) - rIdx(ce(a).r) || info(b).pw - info(a).pw);

  /* 3. 快速演出 */
  const bk = $("bulk"); bk.classList.add("on"); $("bk-res").style.display = "none"; $("bk-anim").style.display = "";
  const stack = $("bk-stack"); stack.innerHTML = "";
  Object.keys(used).slice(0, 6).forEach((k, i) => { const p = packEl(k, 110, "×" + used[k]); p.style.setProperty("--i", i); p.classList.add("bk-p"); stack.appendChild(p); });
  $("bk-count").textContent = `正在開啟 ${packN} 包……`;
  SFX.charge(rIdx(ce(best).r));
  for(let i = 0; i < Math.min(6, Object.keys(used).length); i++){ await sleep(110); SFX.tear(); }
  await sleep(350);
  bk.classList.remove("on");

  /* 4. 開出 SSR 以上，先播最好那張的降臨演出 */
  if(rIdx(ce(best).r) >= 3){ SFX.reveal(ce(best).r); await legend(best); } else SFX.reveal(ce(best).r);

  /* 5. 總結 */
  bk.classList.add("on"); $("bk-anim").style.display = "none"; $("bk-res").style.display = "";
  $("bk-title").textContent = `開了 ${packN} 包 · ${all.length} 張卡`;
  $("bk-r").innerHTML = ORDER.map(r => `<div><span class="rbadge ${r}">${r}</span><b>${byR[r]}</b></div>`).join("");
  const fl = Object.keys(forms);
  $("bk-meta").innerHTML = [
    `<div><small>圖鑑新增</small><b>${newKeys.size}</b></div>`,
    `<div><small>等級</small><b>${lv0 === S.lv ? "Lv " + S.lv : `Lv ${lv0} → ${S.lv}`}</b></div>`,
    `<div><small>特殊形態</small><b>${fl.reduce((a, k) => a + forms[k], 0)}</b></div>`
  ].join("");
  $("bk-lv").innerHTML = Object.keys(lvRw).length ? `升級獎勵（已自動開啟）：${rwText(lvRw)}` : "";
  const g = $("bk-grid"); g.innerHTML = "";
  $("bk-hl").textContent = highlight.length ? `重點卡片（SSR 以上與新收錄）· ${highlight.length} 張` : "這次沒有新收錄或 SSR 以上的卡";
  highlight.slice(0, BULK_SHOW).forEach(c => { const el = cardEl(c, { mini:1 }); if(newKeys.has(ce(c).key)) el.insertAdjacentHTML("afterbegin", '<span class="newtag">NEW</span>'); g.appendChild(el); });
  if(highlight.length > BULK_SHOW) g.insertAdjacentHTML("beforeend", `<div class="empty" style="padding:10px 0">還有 ${highlight.length - BULK_SHOW} 張，到圖鑑查看</div>`);
  const sm = smeltable().length; $("bk-smelt").textContent = sm ? `一鍵熔煉重複（${sm}）` : "沒有重複的卡"; $("bk-smelt").disabled = !sm;
  $("bk-res").scrollTop = 0;
  bulkBusy = false; refresh();
}

function closeBulk(){ $("bulk").classList.remove("on"); refresh(); }

$("bulk-btn").addEventListener("click", bulkOpen);
$("bk-done").addEventListener("click", closeBulk);
$("bk-dex").addEventListener("click", () => { closeBulk(); go("dex"); });
$("bk-smelt").addEventListener("click", () => { closeBulk(); showFurnace(); });
