import "../assets/css/base.css";
import "../assets/css/cards.css";
import "../assets/css/pages.css";
import "../assets/css/overlays.css";
import "./data/monsters/angry-birds.js";
import "./data/monsters/classic-mobile.js";
import "./data/monsters/terraria.js";
import "./data/monsters/genshin.js";
import "./data/monsters/pokemon-go.js";
import "./data/monsters/battle-cats.js";
import "./data/monsters/kungfu-panda.js";
import "./data/monsters/terraria-more.js";
import "./data/monsters/minecraft-more.js";
import "./data/monsters/pokemon-more.js";
import "./data/monsters/genshin-more.js";
import "./data/monsters/others-more.js";
import "./data/groups.js";
import "./data/packs.js";
import { ownedKeys, renderHome, totalPacks } from "./ui/home.js";
import { $, toast } from "./core/util.js";
import { I18N } from "./core/i18n.js";
import { S, save } from "./core/state.js";
import { packEl } from "./ui/components.js";
import { mkTick, renderMkt, shelf } from "./ui/market.js";
import { daily, taskReady } from "./ui/daily.js";
import { VI, groupDone, ownedEntries, ownedSpecies } from "./core/catalog.js";
import { GROUPS } from "./data/registry.js";
import { loadArt, paintTo } from "./core/pixel.js";
import { avatarEntry, handleHash } from "./ui/social.js";
import { Cloud } from "./core/cloud.js";
import { renderDex } from "./ui/dex.js";
import { renderCol } from "./ui/collection.js";
import { renderTro } from "./ui/trophies.js";
import { SFX } from "./core/audio.js";
import { pendingLv } from "./core/gacha.js";
import { playLevelUps } from "./ui/lvup.js";
import { startOpen } from "./ui/opening.js";
import { applyTheme } from "./ui/settings.js";
import "./ui/lvup.js";
import "./ui/arena.js";
import "./ui/codes.js";
import "./ui/artdev.js";
import "./ui/scroll.js";
import "./ui/titles.js";
import "./ui/battlefx.js";
import "./ui/duel.js";
import "./ui/events.js";
import "./ui/hallnpc.js";
import "./ui/balance.js";
import "./ui/cover.js";
import "./ui/bulk.js";
import "./ui/mailbox.js";
import { maybeAutoNotice } from "./ui/notice.js";

/* =========================================================
   進入點：頁面切換、畫面刷新、啟動
   ========================================================= */
export let curPg = "home";

/* 只更新角標、數字（很快） */
let _lastColSig = "", _lastGr = 0, _lastAvKey = "";
export function refreshLite(){
  const tp = totalPacks(); $("nav-n").textContent = tp;
  const ck = (S.packs[S.sel] || 0) > 0 ? S.sel : (ownedKeys()[0] || "basic"), pk = $("nav-pk");
  if(pk.dataset.k !== ck){ pk.dataset.k = ck; pk.innerHTML = ""; pk.appendChild(packEl(ck, 36)); }
  $("nav-open").classList.toggle("nopack", !tp); $("s-opened").textContent = S.opened;
  mkTick(); const bm = $("b-mkt"), n = S.mk.stock + shelf().items.filter(x => !x.got).length; bm.textContent = n; bm.classList.toggle("on", n > 0);
  const rd = daily().list.filter(taskReady).length; $("b-daily").textContent = rd; $("b-daily").classList.toggle("on", rd > 0);
  const colSig = `${S.cards.length}:${S.claimedG.length}`;
  if(colSig !== _lastColSig){
    _lastColSig = colSig;
    const own = ownedSpecies(), ownE = ownedEntries();
    _lastGr = GROUPS.filter(g => !S.claimedG.includes(g.id) && groupDone(g, own, ownE)).length;
  }
  $("b-col").textContent = _lastGr; $("b-col").classList.toggle("on", _lastGr > 0);
  const av = avatarEntry();
  if(av.key !== _lastAvKey){ _lastAvKey = av.key; paintTo($("ava"), av); }
  const gi = Cloud.inbox.length + (Cloud.mailUnread || 0); $("b-gift").textContent = gi > 99 ? "99+" : gi; $("b-gift").classList.toggle("on", gi > 0);
  $("b-prof").classList.toggle("on", Cloud.on && !Cloud.loggedIn);
  const un = Cloud.totalUnread; $("b-fr").textContent = un > 99 ? "99+" : un; $("b-fr").classList.toggle("on", un > 0);
}
/* 重新繪製目前的頁面 */
export function refresh(){
  refreshLite();
  ({ home:renderHome, dex:renderDex, col:renderCol, tro:renderTro, mkt:renderMkt })[curPg]();
  save();
}
export function go(pg){
  curPg = pg;
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("on", p.id === "pg-" + pg));
  const navPg = pg === "col" ? "dex" : pg;
  document.querySelectorAll(".nav [data-pg]").forEach(b => b.classList.toggle("on", b.dataset.pg === navPg));
  $("side").style.display = pg === "home" ? "" : "none";
  window.scrollTo(0, 0); SFX.tap(); refresh();
  if(pg === "home" && typeof pendingLv !== "undefined" && pendingLv.length) setTimeout(playLevelUps, 450);   // 在別的頁面升級的，回主頁時補播動畫
}

document.querySelectorAll(".nav [data-pg]").forEach(b => b.addEventListener("click", () => go(b.dataset.pg)));
$("nav-open").addEventListener("click", () => { const k = (S.packs[S.sel] || 0) ? S.sel : ownedKeys()[0]; if(!k){ toast("沒有卡包了，去市場領取吧"); go("mkt"); return; } startOpen(k, 1); });

/* 啟動 */
if(!import.meta.env.VITEST) setTimeout(() => {
  applyTheme();
  I18N.init(S.lang);
  paintTo($("chestc"), { m:{ id:"chest", t:"chest", c:["#7a4b2a","#c58b4b","#ffd54f"] }, v:VI.base });
  setInterval(() => { if(document.visibilityState !== "visible") return; if(curPg === "mkt" && !$("mask").classList.contains("on")) renderMkt(); else refreshLite(); }, 1000);
  refresh();
  loadArt();
  handleHash();
  Cloud.start();
  setTimeout(maybeAutoNotice, 700);
  setInterval(() => { if(Cloud.loggedIn && Cloud.ready && document.visibilityState === "visible") Cloud.loadInbox().catch(() => {}); }, 90000);
  document.addEventListener("visibilitychange", () => {
    if(!Cloud.loggedIn || !Cloud.ready) return;
    if(document.visibilityState === "hidden") Cloud.flush();
    else { Cloud.reconcile().catch(() => {}); Cloud.loadInbox().catch(() => {}); }
  });
  window.addEventListener("pagehide", () => { if(Cloud.loggedIn) Cloud.flush(); });
}, 0);
