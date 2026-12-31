import { S, fresh, migrate, save, setState } from "../core/state.js";
import { I18N } from "../core/i18n.js";
import { $, b64d, b64e, esc, toast } from "../core/util.js";
import { IC, closeSheet, openSheet, sheetHd } from "./components.js";
import { Cloud } from "../core/cloud.js";
import { ENTRIES, ORDER, entryName, ownedEntries } from "../core/catalog.js";
import { SFX, vib } from "../core/audio.js";
import { showCodes } from "./codes.js";
import { adOpen } from "./artdev.js";
import { refresh, refreshLite } from "../main.js";
import { diagnoseSheet, showAccount } from "./account.js";
import { entryCanvas } from "../core/pixel.js";
import { avatarEntry, copyText, showFriends } from "./social.js";
import { INFO } from "../core/stats.js";
import { showFeedback, showFeedbackAdmin } from "./feedback.js";
import { showNotice } from "./notice.js";
import { showStoryList } from "./story.js";
import { autoSmeltNow, showFurnace } from "./dex.js";

/* =========================================================
   我的 / 設定（夜間模式、音效、震動）/ 存檔管理
   ========================================================= */
export const THEME_TXT = { auto:"跟隨系統", light:"淺色", dark:"深色" };
export const darkMQ = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
export function isDark(){ return S.theme === "dark" || (S.theme === "auto" && darkMQ && darkMQ.matches); }
export function applyTheme(){
  document.documentElement.dataset.theme = S.theme;
  const meta = document.querySelector('meta[name="theme-color"]'); if(meta) meta.content = isDark() ? "#15121b" : "#f3efe6";
  const b = $("s-theme"); if(b) b.innerHTML = isDark() ? IC.moon : IC.sun;
}
if(darkMQ && darkMQ.addEventListener) darkMQ.addEventListener("change", applyTheme);

export function showSettings(){
  openSheet(sheetHd("設定") + `
    <div class="setrow"><div><b>語言</b><small>介面顯示文字</small></div><div class="seg" id="st-lang" translate="no">${I18N.langs.map(l => `<button type="button" data-v="${l.id}" class="${S.lang === l.id ? "on" : ""}">${l.name}</button>`).join("")}</div></div>
    <div class="setrow"><div><b>外觀</b><small>夜間模式</small></div><div class="seg" id="st-th">${Object.keys(THEME_TXT).map(k => `<button type="button" data-v="${k}" class="${S.theme === k ? "on" : ""}">${THEME_TXT[k]}</button>`).join("")}</div></div>
    <div class="setrow"><div><b>音效</b><small>開包、翻牌與稀有度音效</small></div><button type="button" class="sw${S.sound ? " on" : ""}" id="st-snd" aria-label="音效"></button></div>
    <div class="setrow"><div><b>震動</b><small>開出 SSR / UR 時震動（Android）</small></div><button type="button" class="sw${S.vib ? " on" : ""}" id="st-vib" aria-label="震動"></button></div>
    <div class="setrow"><div><b>開包自動熔煉</b><small>自動熔掉重複卡換碎片（目前：${S.autoSmeltCap === "M" ? "全部稀有度" : (S.autoSmeltCap || "E") + " 及以下"}）· <button type="button" class="ev-link" id="st-fz" style="padding:0">調整範圍</button></small></div><button type="button" class="sw${S.autoSmelt ? " on" : ""}" id="st-melt" aria-label="自動熔煉"></button></div>
    <div class="setrow"><div><b>雲端帳號</b><small>${!Cloud.on ? "尚未設定" : Cloud.loggedIn ? "已登入：" + esc(Cloud.sess.username || "") : "未登入（只存在這台裝置）"}</small></div><button type="button" class="obtn" id="st-acc">${Cloud.loggedIn ? "管理" : "登入"}</button></div>
    ${Cloud.isAdmin ? `<div class="setrow"><div><b>立繪工具</b><small>開發者專用</small></div><button type="button" class="obtn" id="st-dev">開啟</button></div>` : ""}
    ${Cloud.isAdmin ? `<div class="setrow"><div><b>玩家反饋管理</b><small>開發者專用 · 查看並回覆玩家</small></div><button type="button" class="obtn" id="st-fba">管理</button></div>` : ""}
    <div class="setrow"><div><b>意見反饋</b><small>回報 Bug、建議或查看回覆</small></div><button type="button" class="obtn" id="st-fb">反饋</button></div>
    <div class="setrow"><div><b>活動與更新公告</b><small>查看熱門活動與版本更新日誌</small></div><button type="button" class="obtn" id="st-nt">查看</button></div>
    <div class="setrow"><div><b>異界編年史（劇情）</b><small>閱讀 5 章主線劇情領卡包</small></div><button type="button" class="obtn" id="st-story">閱讀</button></div>
    <div class="setrow"><div><b>兌換碼</b><small>輸入兌換碼領取卡包</small></div><button type="button" class="obtn" id="st-cd">兌換</button></div>
    <div class="setrow"><div><b>雲端連線檢查</b><small>檢查伺服器設定是否正確</small></div><button type="button" class="obtn" id="st-dg">檢查</button></div>
    <div class="setrow"><div><b>本機存檔</b><small>匯出、匯入或清除</small></div><button type="button" class="obtn" id="st-save">管理</button></div>
    <p class="muted" style="margin-top:12px;text-align:center">萬怪之一 · v6 · 圖鑑 ${ENTRIES.length} 格</p>`);
  $("st-lang").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { S.lang = b.dataset.v; save(); I18N.setLang(S.lang); SFX.tap(); showSettings(); }));
  $("st-th").querySelectorAll("button").forEach(b => b.addEventListener("click", () => { S.theme = b.dataset.v; save(); applyTheme(); SFX.tap(); showSettings(); }));
  $("st-fb").addEventListener("click", showFeedback);
  $("st-nt").addEventListener("click", () => showNotice(false));
  $("st-story").addEventListener("click", showStoryList);
  if($("st-fba")) $("st-fba").addEventListener("click", showFeedbackAdmin);
  $("st-cd").addEventListener("click", showCodes);
  if($("st-dev")) $("st-dev").addEventListener("click", adOpen);
  $("st-snd").addEventListener("click", () => { S.sound = !S.sound; save(); refreshLite(); if(S.sound){ SFX.init(); SFX.coin(); } showSettings(); });
  $("st-vib").addEventListener("click", () => { S.vib = !S.vib; save(); vib(40); showSettings(); });
  $("st-fz").addEventListener("click", showFurnace);
  $("st-melt").addEventListener("click", () => {
    S.autoSmelt = !S.autoSmelt; save(); SFX.tap();
    if(S.autoSmelt){ const r = autoSmeltNow(); if(r.n) toast(`已開啟自動熔煉，立刻熔煉 ${r.n} 張（+${r.dust} 碎片）`); }
    refresh(); showSettings();
  });
  $("st-save").addEventListener("click", showSave);
  $("st-acc").addEventListener("click", () => showAccount());
  $("st-dg").addEventListener("click", diagnoseSheet);
}
export function cycleTheme(){ S.theme = isDark() ? "light" : "dark"; save(); applyTheme(); SFX.tap(); toast(isDark() ? "已切換深色" : "已切換淺色"); }

export function showProfile(){
  openSheet(sheetHd("我的") + `<div style="display:flex;align-items:center;gap:14px"><div class="frow" style="padding:0;margin:0"><div class="av" id="pf-av" style="width:64px;height:64px"></div></div>
      <div style="flex:1;min-width:0"><input class="io" id="pf-n" maxlength="16" value="${esc(S.name)}" style="margin:0 0 6px;font-weight:900;font-size:16px"><div class="muted">UID <b class="uid" style="font-size:16px">${S.uid}</b></div></div></div>
    <div class="lvbox"><div><b>${S.lv}</b><small>等級</small></div><div><b>${ownedEntries().size}</b><small>圖鑑</small></div><div><b>${S.opened}</b><small>開包</small></div><div><b>${(Cloud.friends ? Cloud.friends.length : 0) + S.friends.length}</b><small>好友</small></div></div>
    ${Cloud.on ? (Cloud.loggedIn
      ? `<button class="panel" type="button" id="pf-acc" style="width:100%;display:flex;align-items:center;gap:10px;padding:12px 14px;text-align:left;margin-bottom:10px"><span style="font-size:22px">☁</span><span style="flex:1"><b>${esc(Cloud.sess.username || "")}</b><small class="muted" style="display:block">雲端存檔 · ${esc(Cloud.status || "已同步")}</small></span><span class="muted">管理 ›</span></button>`
      : `<button class="pbtn gold" type="button" id="pf-acc" style="width:100%;margin-bottom:10px">☁ 登入 / 註冊雲端帳號</button><p class="muted" style="margin-bottom:10px">註冊後可以換手機繼續玩，好友也會自動互加。</p>`) : ""}
    <p class="muted">點擊頭像或下方按鈕，自由選擇內置頭像。<button type="button" class="obtn" id="pf-avatar">更換頭像</button></p>
    <div class="acts"><button class="obtn" type="button" id="pf-set">設定</button><button class="obtn" type="button" id="pf-fb">意見反饋</button><button class="pbtn dark" type="button" id="pf-fr">好友</button></div>`);
  const av = entryCanvas(avatarEntry()); av.style.width = "40px"; $("pf-av").appendChild(av); $("pf-av").style.cursor="pointer"; $("pf-av").onclick=showAvatarLibrary; $("pf-avatar").onclick=showAvatarLibrary;
  $("pf-n").addEventListener("change", e => { const v = e.target.value.trim().slice(0, 16); if(v){ S.name = v; save(); toast("已更新暱稱"); } });
  $("pf-set").addEventListener("click", showSettings);
  $("pf-fb").addEventListener("click", showFeedback);
  const acc = $("pf-acc"); if(acc) acc.addEventListener("click", () => showAccount(Cloud.loggedIn ? "login" : "register")); $("pf-fr").addEventListener("click", showFriends);
  profileHooks.forEach(fn => { try{ fn(); }catch(e){} });
}
const profileHooks = [];
export function onProfile(fn){ profileHooks.push(fn); }

export function showSave(){
  openSheet(sheetHd("存檔") + `<p class="muted">存檔保存在這個瀏覽器裡。換手機時，複製下面的文字，到新裝置貼上並按匯入。</p>
    <textarea class="io" id="io">${b64e(S)}</textarea>
    <div class="acts"><button class="obtn" type="button" id="ic">複製</button><button class="pbtn gold" type="button" id="ii">匯入</button></div>
    <div class="acts"><button class="obtn" type="button" id="ir" style="color:#c0392b">清除全部存檔</button></div>`);
  $("ic").addEventListener("click", () => copyText($("io").value));
  $("ii").addEventListener("click", () => { try{ const s = b64d($("io").value); if(!Array.isArray(s.cards)) throw 0; setState(migrate(Object.assign(fresh(), s))); INFO.clear(); if(s.lang === undefined) S.lang = "zh-Hant"; if(Cloud.loggedIn && Cloud.sess){ /* 帳號的 UID 不變 */ } save(); closeSheet(); applyTheme(); I18N.setLang(S.lang); refresh(); toast("匯入成功"); }catch(e){ toast("存檔格式不正確"); } });
  $("ir").addEventListener("click", () => { if(confirm("確定清除全部存檔？") && confirm("真的確定？無法復原")){ setState(fresh()); save(); closeSheet(); applyTheme(); I18N.setLang(S.lang); refresh(); toast("已重新開始"); } });
}

$("sd-prof").addEventListener("click", showProfile);
$("s-set").addEventListener("click", showSettings);
$("s-theme").addEventListener("click", cycleTheme);

export function showAvatarLibrary(){
  const owned=ownedEntries(), free=new Set(["dq-slime|base","ter-bunny|base"]);
  const unlocked=e=>owned.has(e.key)||free.has(e.key)||S.avatarChoice===e.key;
  openSheet(sheetHd("頭像收藏")+`<p class="muted">收藏對應生靈或形態即可解鎖，不消耗資源。</p><input class="io" id="av-q" placeholder="搜尋生靈"><select id="av-r" class="io"><option value="">全部稀有度</option>${ORDER.map(r=>`<option>${r}</option>`).join("")}</select><label><input type="checkbox" id="av-own" checked>只顯示已解鎖</label><div class="grid g3" id="av-grid"></div><div class="acts"><button class="obtn" id="av-prev">上一頁</button><span id="av-page"></span><button class="obtn" id="av-next">下一頁</button></div><button class="obtn" id="av-back">返回</button>`);
  let page=0;
  function draw(){const q=$("av-q").value.trim(),r=$("av-r").value, rows=ENTRIES.filter(e=>(!r||e.r===r)&&(!q||entryName(e).includes(q))&&(!$("av-own").checked||unlocked(e))); const max=Math.max(0,Math.ceil(rows.length/36)-1);page=Math.min(max,Math.max(0,page));const box=$("av-grid");box.innerHTML="";rows.slice(page*36,page*36+36).forEach(e=>{const b=document.createElement("button");b.type="button";b.className="obtn";b.style.cssText="min-width:0;padding:6px;display:flex;flex-direction:column;align-items:center;gap:4px";const ok=unlocked(e),c=entryCanvas(e,!ok);c.style.width="48px";b.appendChild(c);const label=document.createElement("small");label.textContent=entryName(e)+ (ok?(avatarEntry().key===e.key?" · 使用中":""):" · 未解鎖");b.appendChild(label);b.disabled=!ok;b.onclick=()=>{if(!unlocked(e))return;S.avatarChoice=e.key;save();refreshLite();showProfile();toast("已更換頭像");};box.appendChild(b);});$("av-page").textContent=`${page+1}/${max+1}`;$("av-prev").disabled=page===0;$("av-next").disabled=page===max;}
  ["av-q","av-r","av-own"].forEach(id=>$(id).addEventListener(id==="av-q"?"input":"change",()=>{page=0;draw();}));$("av-prev").onclick=()=>{page--;draw();};$("av-next").onclick=()=>{page++;draw();};$("av-back").onclick=showProfile;draw();
}
