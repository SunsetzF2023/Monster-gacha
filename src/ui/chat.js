import { $, esc, toast } from "../core/util.js";
import { Cloud } from "../core/cloud.js";
import { refreshLite } from "../main.js";
import { applyNote, defaultName, editNote, fillFriendList, friendAva, presence, unsnap } from "./social.js";
import { entryCanvas } from "../core/pixel.js";
import { SFX, vib } from "../core/audio.js";
import { dAdd } from "./daily.js";
import { closeSheet } from "./components.js";
import { btOpen } from "./battle.js";

/* =========================================================
   好友聊天
   ・只能和「雲端好友」聊天（需要登入雲端帳號）
   ・對方不在線也能留言，留言保存 30 天，他上線後打開遊戲就會看到
   ・在線狀態：開著遊戲時每 45 秒回報一次；100 秒內有回報就算在線
   ・沒有伺服器推播，所以用輪詢：開著聊天室每 3 秒檢查一次，沒開時每 25 秒檢查未讀
   ========================================================= */
export const CH_QUICK = ["👋 嗨！", "來對戰！", "GG", "謝謝！", "哈哈", "等我一下", "借我看看你的卡", "今天抽到好東西了"];
export const CH_POLL = 3000, CH_BG_EVERY = 8, CH_FRIENDS_EVERY = 7;   // 3 秒 × 8 ≈ 25 秒；3 秒 × 7 ≈ 21 秒
export let CH = null, chTick = 0, chBusy = false;

/* ---------- 工具 ---------- */
export const chTime = iso => { const d = new Date(iso); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
export function chDay(iso){
  const d = new Date(iso), t = new Date(), y = new Date(Date.now() - 864e5), same = (a, b) => a.toDateString() === b.toDateString();
  return same(d, t) ? "今天" : same(d, y) ? "昨天" : `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
export const chOpen = () => !!CH && $("chat").classList.contains("on");
export function chNearBottom(){ const l = $("ch-list"); return l.scrollHeight - l.scrollTop - l.clientHeight < 90; }
export function chToBottom(force){ const l = $("ch-list"); if(force || chNearBottom()) l.scrollTop = l.scrollHeight; }
export function chFriend(id){ return (Cloud.friends || []).find(f => f.id === id); }

/* ---------- 打開／關閉 ---------- */
export async function openChat(f){
  if(!Cloud.loggedIn){ toast("登入雲端帳號後才能聊天"); return; }
  if(!f.id){ toast("本機好友不能聊天，請對方也註冊雲端帳號"); return; }
  CH = { f, msgs:[], oldest:false };
  $("chat").classList.add("on"); document.body.classList.add("noscroll"); chFit();
  chHeader(); $("ch-list").innerHTML = `<p class="muted" style="text-align:center;padding:30px 0">載入中…</p>`; $("ch-in").value = ""; chAutosize();
  try{ CH.msgs = await Cloud.conversation(f.id); CH.oldest = CH.msgs.length < 40; }
  catch(e){ Cloud.noChat(e); if(chOpen()) $("ch-list").innerHTML = `<p class="muted" style="text-align:center;padding:30px 12px">${esc(Cloud.chatOk ? e.message : "聊天功能還沒啟用，請管理員執行 supabase/chat.sql")}</p>`; return; }
  if(!chOpen() || CH.f.id !== f.id) return;
  chRender(true); chMarkRead();
}
const chHeaderHooks = [], closeChatHooks = [];
export function onChHeader(fn){ chHeaderHooks.push(fn); }
export function onCloseChat(fn){ closeChatHooks.push(fn); }
export function closeChat(){
  $("chat").classList.remove("on"); document.body.classList.remove("noscroll"); CH = null; $("ch-in").blur();
  closeChatHooks.forEach(fn => { try{ fn(); }catch(e){} });
  Cloud.loadUnread().then(() => { refreshLite(); const L = $("fr-list"); if(L && L.isConnected) fillFriendList(L); });
}

/* ---------- 畫面 ---------- */
export function chHeader(){
  const f = applyNote(CH.f), p = presence(f), av = $("ch-av"); av.innerHTML = ""; av.appendChild(entryCanvas(friendAva(f)));
  $("ch-name").textContent = f.name || defaultName(f.uid);
  $("ch-st").innerHTML = `<i class="pdot inl ${p.on ? "on" : ""}"></i>${esc(p.text || "—")}`;
  $("ch-off").style.display = p.on ? "none" : "";
  chHeaderHooks.forEach(fn => { try{ fn(CH); }catch(e){} });
}
export const chPresenceHint = () => presence(CH.f).on ? "" : `<br><small>對方現在不在線，留言會保存 30 天，他上線後就看得到。</small>`;
export function chRender(toBottom){
  const box = $("ch-list"), me = Cloud.user, keep = box.scrollHeight - box.scrollTop;
  let html = "", lastDay = "", lastMine = null;
  if(!CH.msgs.length) html = `<div class="ch-empty"><b>還沒有留言</b>打個招呼吧！${chPresenceHint()}</div>`;
  else {
    if(!CH.oldest) html += `<button class="obtn ch-more" type="button" id="ch-more">載入更早的留言</button>`;
    CH.msgs.forEach(m => {
      const day = chDay(m.created_at); if(day !== lastDay){ html += `<div class="ch-day">${day}</div>`; lastDay = day; }
      const mine = m.from_id === me; if(mine) lastMine = m;
      html += `<div class="ch-row ${mine ? "me" : "they"}"><div class="ch-b">${esc(m.body)}<span class="t">${chTime(m.created_at)}</span></div></div>`;
    });
    if(lastMine) html += `<div class="ch-read">${lastMine.read_at ? "已讀" : "已送出"}</div>`;
  }
  box.innerHTML = html;
  const mb = $("ch-more"); if(mb) mb.addEventListener("click", chOlder);
  box.scrollTop = toBottom ? box.scrollHeight : box.scrollHeight - keep;
}
export async function chOlder(){
  if(!CH || !CH.msgs.length) return; const b = $("ch-more"); if(b) b.disabled = true;
  try{ const rows = await Cloud.conversation(CH.f.id, { beforeId:CH.msgs[0].id }); if(rows.length < 40) CH.oldest = true; CH.msgs = rows.concat(CH.msgs); chRender(false); }
  catch(e){ toast(e.message); }
}

/* ---------- 傳送 ---------- */
export async function chSend(text){
  if(!CH || chBusy) return; text = (text ?? $("ch-in").value).trim(); if(!text) return;
  chBusy = true; $("ch-send").disabled = true;
  try{
    const r = await Cloud.sendMessage(CH.f.uid, text);
    if(r.ok){
      if(chOpen()){
        CH.msgs.push({ id:r.id, from_id:Cloud.user, to_id:CH.f.id, body:text, created_at:r.created_at || new Date().toISOString(), read_at:null });
        $("ch-in").value = ""; chAutosize(); chRender(false); chToBottom(true); SFX.tap(); dAdd("chat", 1);
      }
    } else toast({ slow_down:"傳太快了，稍等一下", not_friend:"你們已經不是好友了，無法留言", empty:"請輸入內容", not_logged_in:"登入已過期，請重新登入" }[r.error] || "傳送失敗，請再試一次");
  }catch(e){ Cloud.noChat(e); toast(Cloud.chatOk ? e.message : "聊天功能還沒啟用，請管理員執行 supabase/chat.sql"); }
  chBusy = false; if($("ch-send")) $("ch-send").disabled = false;
}
/* 輸入框是 <textarea>，i18n 轉換器為了不改到玩家輸入的內容會整個跳過它，連 placeholder 也不轉，所以自己處理 */
export function chPlaceholder(){ const t = $("ch-in"); if(t) t.placeholder = (window.I18N && I18N.lang && I18N.lang() === "zh-Hans") ? I18N.toSimp("輸入留言…") : "輸入留言…"; }
export function chAutosize(){ const t = $("ch-in"); t.style.height = "auto"; t.style.height = Math.min(110, t.scrollHeight) + "px"; }

/* ---------- 標已讀、收新訊息 ---------- */
export async function chMarkRead(){
  if(!CH) return; const id = CH.f.id;
  if(!(Cloud.unread[id] > 0) && !CH.msgs.some(m => m.from_id === id && !m.read_at)) return;
  await Cloud.markRead(CH.f.uid); delete Cloud.unread[id]; refreshLite();
}
export async function chPoll(){
  if(!CH || document.visibilityState !== "visible") return;
  const f = CH.f, last = CH.msgs.length ? CH.msgs[CH.msgs.length - 1].id : 0;
  try{
    const rows = (await Cloud.conversation(f.id, { afterId:last })).filter(m => !CH.msgs.some(x => x.id === m.id));
    if(!CH || CH.f.id !== f.id) return;
    if(rows.length){ const stick = chNearBottom(); CH.msgs.push(...rows); chRender(false); if(stick) chToBottom(true); if(rows.some(m => m.from_id === f.id)){ SFX.msg(); chMarkRead(); } }
    const pend = CH.msgs.filter(m => m.from_id === Cloud.user && !m.read_at).map(m => m.id).slice(-20);   // 我傳出的訊息，對方讀了沒
    if(pend.length){ const st = await Cloud.readState(f.id, pend); let ch = false; st.forEach(x => { if(x.read_at){ const m = CH && CH.msgs.find(y => y.id === x.id); if(m && !m.read_at){ m.read_at = x.read_at; ch = true; } } }); if(ch && CH) chRender(false); }
  }catch(e){ /* 暫時連不上，下次再試 */ }
}

/* ---------- 對戰捷徑 ---------- */
export function chVs(){
  if(!CH) return; const f = CH.f, cards = (f.showcase || []).map(unsnap).filter(Boolean).slice(0, 3);
  if(!cards.length){ toast("對方還沒有設定防守隊"); return; }
  const name = f.name || defaultName(f.uid); closeChat(); closeSheet(); btOpen("pre", { kind:"friend", name, cards, scale:1, label:"好友", fid:f.id || null, returnTo:() => openChat(f) });
}

/* ---------- 手機鍵盤：讓聊天室高度跟著可視範圍 ---------- */
export function chFit(){ const c = $("chat"), vv = window.visualViewport; if(!vv) return; c.style.height = vv.height + "px"; c.style.top = vv.offsetTop + "px"; }
if(window.visualViewport){ ["resize", "scroll"].forEach(ev => window.visualViewport.addEventListener(ev, () => { if(chOpen()){ chFit(); chToBottom(true); } })); }

/* ---------- 背景輪詢：在線回報、未讀提醒、好友狀態 ---------- */
export async function chBackground(){
  if(!Cloud.loggedIn || !Cloud.ready || !Cloud.chatOk) return;
  const prev = Cloud.totalUnread, prevMax = Math.max(0, ...(Cloud.unreadRows || []).map(r => r.id));
  await Cloud.loadUnread();
  const rows = (Cloud.unreadRows || []).filter(r => r.id > prevMax);
  if(rows.length && !chOpen()){
    const r = rows[0], f = chFriend(r.from_id);
    SFX.msg(); vib(40); toast(`${f ? (f.name || defaultName(f.uid)) : "好友"}：${r.body.length > 18 ? r.body.slice(0, 18) + "…" : r.body}`);
  }
  if(chOpen()) await chMarkRead();
  refreshLite(); const L = $("fr-list"); if(L && L.isConnected && Cloud.totalUnread !== prev) fillFriendList(L);
}
export async function chFriendsRefresh(){
  if(!Cloud.loggedIn || !Cloud.ready) return;
  try{ await Cloud.loadFriends(); }catch(e){ return; }
  if(chOpen()){ const nf = chFriend(CH.f.id); if(nf){ CH.f = nf; chHeader(); } }
  const L = $("fr-list"); if(L && L.isConnected) fillFriendList(L);
}
setInterval(() => {
  if(!Cloud.loggedIn || document.visibilityState !== "visible") return;
  chTick++;
  if(chOpen()) chPoll(); else if(chTick % CH_BG_EVERY === 0) chBackground();
  if(chTick % CH_FRIENDS_EVERY === 0 && (chOpen() || ($("fr-list") && $("fr-list").isConnected))) chFriendsRefresh();
}, CH_POLL);
setInterval(() => { if(Cloud.loggedIn && Cloud.ready && document.visibilityState === "visible") Cloud.ping(); }, 45000);
document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && Cloud.loggedIn && Cloud.ready){ Cloud.ping(); chBackground(); if(chOpen()) chPoll(); } });

/* ---------- 事件 ---------- */
chPlaceholder();
if(window.I18N && I18N.setLang){ const _sl = I18N.setLang; I18N.setLang = function(){ const r = _sl.apply(this, arguments); chPlaceholder(); return r; }; }   // 切換語言時同步更新
$("ch-back").addEventListener("click", closeChat);
$("ch-name").addEventListener("click", () => { if(CH) editNote(CH.f, chHeader); });   // 點聊天室上方的名字也能改備註
$("ch-vs").addEventListener("click", chVs);
$("ch-form").addEventListener("submit", ev => { ev.preventDefault(); chSend(); });
$("ch-in").addEventListener("input", chAutosize);
$("ch-in").addEventListener("keydown", ev => { if(ev.key === "Enter" && !ev.shiftKey && !ev.isComposing){ ev.preventDefault(); chSend(); } });
$("ch-quick").innerHTML = CH_QUICK.map(t => `<button type="button">${esc(t)}</button>`).join("");
$("ch-quick").querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => chSend(CH_QUICK[i])));
