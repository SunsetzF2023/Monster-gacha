/* =========================================================
   進入點：頁面切換、畫面刷新、啟動
   ========================================================= */
let curPg = "home";

/* 只更新角標、數字（很快） */
function refreshLite(){
  const tp = totalPacks(); $("nav-n").textContent = tp;
  const ck = (S.packs[S.sel] || 0) > 0 ? S.sel : (ownedKeys()[0] || "basic"), pk = $("nav-pk");
  if(pk.dataset.k !== ck){ pk.dataset.k = ck; pk.innerHTML = ""; pk.appendChild(packEl(ck, 36)); }
  $("nav-open").classList.toggle("nopack", !tp); $("s-opened").textContent = S.opened;
  mkTick(); const bm = $("b-mkt"), n = S.mk.stock + shelf().items.filter(x => !x.got).length; bm.textContent = n; bm.classList.toggle("on", n > 0);
  const rd = daily().list.filter(taskReady).length; $("b-daily").textContent = rd; $("b-daily").classList.toggle("on", rd > 0);
  const own = ownedSpecies(), ownE = ownedEntries(), gr = GROUPS.filter(g => !S.claimedG.includes(g.id) && groupDone(g, own, ownE)).length;
  $("b-col").textContent = gr; $("b-col").classList.toggle("on", gr > 0);
  paintTo($("ava"), avatarEntry());
  const gi = Cloud.inbox.length + (Cloud.mailUnread || 0); $("b-gift").textContent = gi > 99 ? "99+" : gi; $("b-gift").classList.toggle("on", gi > 0);
  $("b-prof").classList.toggle("on", Cloud.on && !Cloud.loggedIn);
  const un = Cloud.totalUnread; $("b-fr").textContent = un > 99 ? "99+" : un; $("b-fr").classList.toggle("on", un > 0);
}
/* 重新繪製目前的頁面 */
function refresh(){
  refreshLite();
  ({ home:renderHome, dex:renderDex, col:renderCol, tro:renderTro, mkt:renderMkt })[curPg]();
  save();
}
function go(pg){
  curPg = pg;
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("on", p.id === "pg-" + pg));
  const navPg = pg === "col" ? "dex" : pg;
  document.querySelectorAll(".nav [data-pg]").forEach(b => b.classList.toggle("on", b.dataset.pg === navPg));
  $("side").style.display = pg === "home" ? "" : "none";
  window.scrollTo(0, 0); SFX.tap(); refresh();
  if(pg === "home" && typeof pendingLv !== "undefined" && pendingLv.length) setTimeout(playLevelUps, 450);   // 在別的頁面升級的，回主頁時補播動畫
}

document.querySelectorAll(".nav [data-pg]").forEach(b => b.addEventListener("click", () => go(b.dataset.pg)));
$("nav-open").addEventListener("click", () => { const k = (S.packs[S.sel] || 0) > 0 ? S.sel : ownedKeys()[0]; if(!k){ toast("沒有卡包了，去市場領取吧"); go("mkt"); return; } startOpen(k, 1); });

/* 啟動 */
applyTheme();
I18N.init(S.lang);
paintTo($("chestc"), { m:{ id:"chest", t:"chest", c:["#7a4b2a","#c58b4b","#ffd54f"] }, v:VI.base });
setInterval(() => { if(curPg === "mkt" && !$("mask").classList.contains("on")) renderMkt(); else refreshLite(); }, 1000);
refresh();
loadArt();   // 讀取立繪清單（assets/art/art.json）：有立繪的怪物自動換成高細節版本
handleHash();
Cloud.start();
setInterval(() => { if(Cloud.loggedIn && Cloud.ready && document.visibilityState === "visible") Cloud.loadInbox().catch(() => {}); }, 90000);
document.addEventListener("visibilitychange", () => {
  if(!Cloud.loggedIn || !Cloud.ready) return;
  if(document.visibilityState === "hidden") Cloud.flush();
  else { Cloud.reconcile().catch(() => {}); Cloud.loadInbox().catch(() => {}); }
});
window.addEventListener("pagehide", () => { if(Cloud.loggedIn) Cloud.flush(); });
